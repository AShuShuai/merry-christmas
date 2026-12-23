import { MemoryPhoto } from '../types';

/**
 * In-memory Blob URL & decoded Image cache for all memory photos.
 *
 * Preloads all 31 photos (~8.4 MB total) gently in the background during the
 * 24.8s 3D cinematic intro (2 concurrent requests with idle-time decode), so:
 *  - Zero frame drops during the 60fps 3D intro
 *  - Zero black flash or progressive top-to-bottom loading when opening packets
 *  - Works seamlessly even if the user's Wi-Fi / hotspot slows down or drops later!
 */

const blobUrlMap = new Map<string, string>();
const decodedImgMap = new Map<string, HTMLImageElement>();
const inFlightMap = new Map<string, Promise<string | null>>();

const CONCURRENCY = 2;
const BREATHER_MS = 75;
const MAX_RETRIES = 2;

function scheduleIdleDecode(blobUrl: string, key: string): Promise<void> {
  return new Promise((resolve) => {
    const runDecode = () => {
      const img = new window.Image();
      img.decoding = 'async';
      img.src = blobUrl;
      const done = () => {
        decodedImgMap.set(key, img);
        resolve();
      };
      if (typeof img.decode === 'function') {
        img.decode().then(done).catch(done);
      } else {
        img.onload = done;
        img.onerror = done;
      }
    };

    const ric = (window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    }).requestIdleCallback;

    if (typeof ric === 'function') {
      ric(runDecode, { timeout: 900 });
    } else {
      window.setTimeout(runDecode, 32);
    }
  });
}

async function fetchAndCachePhoto(url: string, highPriority: boolean): Promise<string | null> {
  if (!url || url.startsWith('data:')) return url;
  const existing = blobUrlMap.get(url);
  if (existing) return existing;

  const existingPromise = inFlightMap.get(url);
  if (existingPromise) return existingPromise;

  const task = (async (): Promise<string | null> => {
    try {
      const fetchOpts: RequestInit & { priority?: 'high' | 'low' | 'auto' } = {
        cache: 'force-cache',
        priority: highPriority ? 'high' : 'low',
      };
      const res = await fetch(url, fetchOpts);
      if (!res.ok) return null;
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      blobUrlMap.set(url, blobUrl);
      // Warm decoded bitmap in idle time so opening a packet renders in 0ms
      void scheduleIdleDecode(blobUrl, url);
      return blobUrl;
    } catch {
      return null;
    } finally {
      inFlightMap.delete(url);
    }
  })();

  inFlightMap.set(url, task);
  return task;
}

/**
 * Returns the instant in-memory Blob URL if preloaded, otherwise the original URL.
 */
export function getPreloadedPhotoSrc(url: string): string {
  if (!url || url.startsWith('data:')) return url;
  return blobUrlMap.get(url) ?? url;
}

/**
 * True when the photo is already stored in RAM (zero network latency).
 */
export function isPhotoPreloaded(url: string): boolean {
  if (!url) return true;
  return url.startsWith('data:') || blobUrlMap.has(url);
}

/**
 * Prioritizes loading specific slide URLs immediately (e.g., if a user opens a packet
 * on a very slow connection before the background queue finishes all slides).
 */
export function preloadPhotosImmediately(urls: string[]): void {
  if (typeof window === 'undefined') return;
  for (const url of urls) {
    if (!url || url.startsWith('data:') || blobUrlMap.has(url)) continue;
    void fetchAndCachePhoto(url, true);
  }
}

/**
 * Gently preloads every packet cover photo first, then every additional slide,
 * using small concurrent batches with breathers & automatic retry on transient Wi-Fi drops.
 */
export function startGentlePhotoPreload(
  photos: MemoryPhoto[],
  options?: { initialDelayMs?: number },
): () => void {
  if (typeof window === 'undefined' || photos.length === 0) {
    return () => {};
  }

  let cancelled = false;
  const delayMs = options?.initialDelayMs ?? 900;

  // Priority 1: All packet cover images first; Priority 2: nested multi-photo slides
  const orderedUrls: string[] = [];
  const seen = new Set<string>();
  const pushUrl = (u?: string) => {
    if (!u || u.startsWith('data:') || seen.has(u) || blobUrlMap.has(u)) return;
    seen.add(u);
    orderedUrls.push(u);
  };

  photos.forEach((p) => pushUrl(p.url));
  photos.forEach((p) => {
    p.slides?.forEach((s) => pushUrl(s.url));
  });

  if (orderedUrls.length === 0) {
    return () => {};
  }

  const queue: Array<{ url: string; attempt: number }> = orderedUrls.map((url) => ({
    url,
    attempt: 0,
  }));

  const sleep = (ms: number) =>
    new Promise<void>((resolve) => {
      window.setTimeout(resolve, ms);
    });

  const runWorker = async () => {
    while (!cancelled && queue.length > 0) {
      const item = queue.shift();
      if (!item) break;
      if (blobUrlMap.has(item.url)) continue;

      const result = await fetchAndCachePhoto(item.url, false);
      if (cancelled) break;

      if (!result && item.attempt < MAX_RETRIES) {
        // Transient Wi-Fi/hotspot hiccup: push to the back of the queue to retry gently
        queue.push({ url: item.url, attempt: item.attempt + 1 });
        await sleep(600 * (item.attempt + 1));
      } else if (queue.length > 0) {
        await sleep(BREATHER_MS);
      }
    }
  };

  const startTimer = window.setTimeout(() => {
    if (cancelled) return;
    const workerCount = Math.min(CONCURRENCY, queue.length);
    for (let i = 0; i < workerCount; i++) {
      void runWorker();
    }
  }, delayMs);

  return () => {
    cancelled = true;
    window.clearTimeout(startTimer);
  };
}
