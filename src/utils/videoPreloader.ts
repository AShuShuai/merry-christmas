import Hls from 'hls.js';
import type {
  LoaderCallbacks,
  LoaderConfiguration,
  LoaderContext,
  LoaderStats,
} from 'hls.js';

export const HLS_BASE_URL = '/video-chiara';
export const HLS_PLAYLIST_URL = `${HLS_BASE_URL}/playlist.m3u8`;
export const TOTAL_VIDEO_SEGMENTS = 30;

const VIDEO_CACHE_NAME = 'chiara-video-hls-v1';

export function videoSegmentUrl(index: number): string {
  return `${HLS_BASE_URL}/seg_${String(index).padStart(3, '0')}.ts`;
}

function normalizeCacheKey(rawUrl: string): string {
  try {
    return new URL(rawUrl, window.location.origin).pathname;
  } catch {
    return rawUrl;
  }
}

let cachePromise: Promise<Cache | null> | null = null;

function openVideoCache(): Promise<Cache | null> {
  if (typeof window === 'undefined' || !('caches' in window)) {
    return Promise.resolve(null);
  }
  if (!cachePromise) {
    cachePromise = window.caches
      .open(VIDEO_CACHE_NAME)
      .catch(() => null);
  }
  return cachePromise;
}

/** Tracks in-flight segment fetches so hls.js joins an active download instead of fetching twice! */
const inFlightFetches = new Map<string, Promise<boolean>>();
const cachedKeys = new Set<string>();

async function isKeyCached(key: string): Promise<boolean> {
  if (cachedKeys.has(key)) return true;
  const cache = await openVideoCache();
  if (!cache) return false;
  try {
    const match = await cache.match(key);
    if (match) {
      cachedKeys.add(key);
      return true;
    }
  } catch {
    // ignore storage read errors
  }
  return false;
}

async function fetchAndStoreSegment(url: string, signal?: AbortSignal): Promise<boolean> {
  const key = normalizeCacheKey(url);
  if (await isKeyCached(key)) return true;

  const existing = inFlightFetches.get(key);
  if (existing) return existing;

  const task = (async (): Promise<boolean> => {
    try {
      const res = await fetch(key, {
        cache: 'force-cache',
        signal,
      });
      if (!res.ok) return false;

      const cache = await openVideoCache();
      if (cache) {
        try {
          await cache.put(key, res.clone());
          cachedKeys.add(key);
        } catch {
          // QuotaExceeded or private browsing — fall through and still drain body into HTTP cache
        }
      }

      // Ensure body is fully received into disk cache even when Cache Storage isn't available
      const reader = res.body?.getReader();
      if (reader) {
        while (true) {
          const { done } = await reader.read();
          if (done) break;
        }
      } else {
        await res.arrayBuffer();
      }
      return true;
    } catch {
      return false;
    } finally {
      inFlightFetches.delete(key);
    }
  })();

  inFlightFetches.set(key, task);
  return task;
}

/**
 * Starts a continuous, sequential background downloader (playlist + seg_000..seg_029)
 * right from when the website opens!
 *
 * - Waits `initialDelayMs` (default 1600ms) so the opening wax-sealed letter &
 *   `my-secret.m4a` grab bandwidth first at full speed.
 * - Downloads strictly in order (0 -> 29) into persistent SSD Cache Storage (zero RAM bloat).
 * - Automatically skips segments already saved on disk from earlier visits/reloads.
 * - Retries transient Wi-Fi drops smoothly before moving on.
 * - Cleanly aborts when the returned cleanup function runs (e.g., once Chiara enters the 3D tree).
 */
export function startContinuousVideoPreload(options?: {
  initialDelayMs?: number;
  onSegmentReady?: (cachedCount: number, totalSegments: number, firstSegmentReady: boolean) => void;
}): () => void {
  if (typeof window === 'undefined') return () => {};

  let cancelled = false;
  let activeController: AbortController | null = null;
  const delayMs = options?.initialDelayMs ?? 1600;

  const sleep = (ms: number) =>
    new Promise<void>((resolve) => {
      window.setTimeout(resolve, ms);
    });

  const run = async () => {
    if (cancelled) return;

    // 1. Warm the HLS playlist first
    activeController = new AbortController();
    await fetchAndStoreSegment(HLS_PLAYLIST_URL, activeController.signal);
    if (cancelled) return;

    // 2. Download all 30 lossless segments sequentially into persistent SSD Cache Storage
    let cachedCount = 0;
    let firstReady = false;

    for (let i = 0; i < TOTAL_VIDEO_SEGMENTS; i++) {
      if (cancelled) break;
      const segUrl = videoSegmentUrl(i);

      let ok = false;
      for (let attempt = 0; attempt < 3 && !ok && !cancelled; attempt++) {
        activeController = new AbortController();
        ok = await fetchAndStoreSegment(segUrl, activeController.signal);
        if (!ok && !cancelled) {
          await sleep(1100 * (attempt + 1));
        }
      }

      if (cancelled) break;
      if (ok) {
        cachedCount += 1;
        if (i === 0) firstReady = true;
        options?.onSegmentReady?.(cachedCount, TOTAL_VIDEO_SEGMENTS, firstReady);
      }

      // Brief breather so main thread & audio stay silky smooth on slow Wi-Fi
      await sleep(55);
    }
  };

  const timerId = window.setTimeout(() => {
    void run();
  }, delayMs);

  return () => {
    cancelled = true;
    window.clearTimeout(timerId);
    activeController?.abort();
  };
}

/**
 * Cache-First HLS Loader:
 * Reads preloaded playlist & `.ts` segments straight from local SSD Cache Storage in ~2ms!
 * - If a segment is currently mid-download in our background preloader, joins that exact
 *   request instead of downloading the same 11 MB chunk twice!
 * - If not cached yet, delegates to hls.js's default XHR loader and saves the fetched
 *   response into Cache Storage for instant future rewatches.
 */
const BaseHlsLoader = Hls.DefaultConfig.loader;

export class CacheFirstHlsLoader extends BaseHlsLoader {
  private customAborted = false;

  override abort(): void {
    this.customAborted = true;
    super.abort();
  }

  override destroy(): void {
    this.customAborted = true;
    super.destroy();
  }

  override load(
    context: LoaderContext,
    config: LoaderConfiguration,
    callbacks: LoaderCallbacks<LoaderContext>,
  ): void {
    this.customAborted = false;
    const key = normalizeCacheKey(context.url);
    const t0 = performance.now();

    const readFromCache = async (): Promise<Response | null> => {
      const cache = await openVideoCache();
      if (!cache) return null;
      try {
        const hit = await cache.match(key);
        if (hit) return hit;
      } catch {
        // ignore
      }
      return null;
    };

    const run = async () => {
      // 1. Immediate Cache Storage hit?
      let cached = await readFromCache();
      if (this.customAborted) return;

      // 2. Not cached yet, but background preloader is ALREADY downloading this exact chunk?
      //    Join that in-flight fetch so we never download the same 11 MB segment twice!
      if (!cached && inFlightFetches.has(key)) {
        try {
          await inFlightFetches.get(key);
        } catch {
          // ignore
        }
        if (this.customAborted) return;
        cached = await readFromCache();
        if (this.customAborted) return;
      }

      if (cached) {
        try {
          const data =
            context.responseType === 'arraybuffer'
              ? await cached.arrayBuffer()
              : await cached.text();
          if (this.customAborted) return;

          const t1 = performance.now();
          const byteLen =
            data instanceof ArrayBuffer ? data.byteLength : data.length;

          const stats: LoaderStats = this.stats;
          stats.aborted = false;
          stats.loaded = byteLen;
          stats.total = byteLen;
          stats.chunkCount = 1;
          stats.loading = { start: t0, first: t1, end: t1 };

          callbacks.onSuccess(
            { url: context.url, data, code: 200 },
            stats,
            context,
            null,
          );
          return;
        } catch {
          // Fall back to network loader if cache read fails
        }
      }

      if (this.customAborted) return;

      // 3. Cache miss -> fall back to hls.js default loader & save response into Cache Storage
      const wrappedCallbacks: LoaderCallbacks<LoaderContext> = {
        ...callbacks,
        onSuccess: (response, stats, ctx, networkDetails) => {
          const payload = response.data;
          if (payload instanceof ArrayBuffer || typeof payload === 'string') {
            void openVideoCache().then((cache) => {
              if (!cache) return;
              const contentType = key.endsWith('.m3u8')
                ? 'application/vnd.apple.mpegurl'
                : 'video/mp2t';
              const body =
                payload instanceof ArrayBuffer ? payload.slice(0) : payload;
              void cache
                .put(
                  key,
                  new Response(body, {
                    status: 200,
                    headers: { 'Content-Type': contentType },
                  }),
                )
                .then(() => {
                  cachedKeys.add(key);
                })
                .catch(() => {});
            });
          }
          callbacks.onSuccess(response, stats, ctx, networkDetails);
        },
      };

      super.load(context, config, wrappedCallbacks);
    };

    void run();
  }
}
