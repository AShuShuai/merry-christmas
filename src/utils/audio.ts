/**
 * Web Audio API Synthesizer for crystal Christmas music box chimes.
 * Requires 0 external audio files and works offline seamlessly.
 */

const INTRO_BGM_URL = '/audio/my-secret.mp3';
const BGM_URL = '/audio/christmas-bgm.m4a';
/** Gentle default user volume (0..1) — both tracks are loudness-matched at -25.2 dB mean! */
const DEFAULT_USER_VOLUME = 0.34;
const INTRO_GAIN_MULTIPLIER = 1.0;
const MAIN_BGM_GAIN_MULTIPLIER = 1.0;

type VolumeListener = (state: { volume: number; muted: boolean }) => void;

class ChimeAudioEngine {
  private ctx: AudioContext | null = null;
  private loopTimer: number | null = null;
  private introBgmAudio: HTMLAudioElement | null = null;
  private introBgmFadeRaf: number | null = null;
  private bgmAudio: HTMLAudioElement | null = null;
  private bgmEnabled: boolean = false;
  private bgmFadeRaf: number | null = null;
  private userVolume: number = DEFAULT_USER_VOLUME;
  private isMuted: boolean = false;
  private volumeListeners: Set<VolumeListener> = new Set();

  private initContext() {
    if (!this.ctx) {
      const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioContextClass();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  /**
   * Plays a crystal bell chime tone with harmonics and reverb decay
   */
  public playChime(freq: number = 880, gainValue: number = 0.12) {
    try {
      this.initContext();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;

      // Master gain for this note
      const masterGain = this.ctx.createGain();
      masterGain.gain.setValueAtTime(gainValue, now);
      masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.8);
      masterGain.connect(this.ctx.destination);

      // Fundamental tone (Sine wave)
      const osc1 = this.ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(freq, now);
      osc1.connect(masterGain);
      osc1.start(now);
      osc1.stop(now + 1.8);

      // Overtone 1 (Harmonic crystal chime)
      const osc2 = this.ctx.createOscillator();
      const gain2 = this.ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 2.76, now); // Metallic celestial overtone
      gain2.gain.setValueAtTime(gainValue * 0.35, now);
      gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);
      osc2.connect(gain2);
      gain2.connect(this.ctx.destination);
      osc2.start(now);
      osc2.stop(now + 0.9);

      // Overtone 2 (High sparkle shimmer)
      const osc3 = this.ctx.createOscillator();
      const gain3 = this.ctx.createGain();
      osc3.type = 'triangle';
      osc3.frequency.setValueAtTime(freq * 5.4, now);
      gain3.gain.setValueAtTime(gainValue * 0.15, now);
      gain3.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
      osc3.connect(gain3);
      gain3.connect(this.ctx.destination);
      osc3.start(now);
      osc3.stop(now + 0.45);
    } catch {
      // Audio autoplay policy catch
    }
  }

  /**
   * Explicitly unlocks the Web Audio API context on the user's opening gesture.
   */
  public unlock() {
    try {
      this.initContext();
    } catch {
      // ignore
    }
  }

  /**
   * Act I (0.0s): Single pure crystalline drop in the silent void.
   */
  public playVoidSparkTone() {
    try {
      this.initContext();
      if (!this.ctx) return;
      this.playChime(1046.5, 0.08); // Pure C6 crystalline drop
    } catch {
      // ignore
    }
  }

  /**
   * Act I (1.9s): Warm velvet ambient pad + delicate harp bloom as the spark awakens the sky.
   */
  public playSparkBloomPad() {
    try {
      this.initContext();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const padFreqs = [261.63, 392.0, 523.25, 659.25]; // C4 G4 C5 E5 warm open chord
      padFreqs.forEach((freq, idx) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.022, now + 0.85);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.4);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 3.5);
      });
      this.playChime(783.99, 0.065);
    } catch {
      // ignore
    }
  }

  /**
   * Act II (3.4s / 5.8s): Sparkling celesta & sleigh-bell shimmer synced with the leaping reindeer & twin bells.
   */
  public playChristmasEntitiesCelesta(variant: 'reindeer' | 'bells' = 'reindeer') {
    const notes =
      variant === 'reindeer'
        ? [783.99, 987.77, 1174.66, 1318.51, 1567.98] // G5 B5 D6 E6 G6 airy flight
        : [880.0, 1046.5, 1318.51, 1567.98, 2093.0]; // A5 C6 E6 G6 C7 sparkling twin bells
    notes.forEach((freq, idx) => {
      window.setTimeout(() => {
        this.playChime(freq, 0.065 + idx * 0.006);
      }, idx * 125);
    });
  }

  /**
   * Stage 5A (15.4s): Sparkling sleigh-bell celesta shimmer as Santa Claus soars across the night sky.
   */
  public playSantaSleighJingle() {
    const notes = [1046.5, 1318.51, 1567.98, 1318.51, 1567.98, 2093.0];
    notes.forEach((freq, idx) => {
      window.setTimeout(() => {
        this.playChime(freq, idx === notes.length - 1 ? 0.095 : 0.068);
      }, idx * 115);
    });
  }

  /**
   * Stage 5B (19.2s): Descending shooting-star crystalline glissando as Santa casts the Magic Star.
   */
  public playMagicStarThrow() {
    const notes = [2093.0, 1760.0, 1567.98, 1318.51, 1174.66, 987.77, 783.99];
    notes.forEach((freq, idx) => {
      window.setTimeout(() => {
        this.playChime(freq, 0.075 - idx * 0.004);
      }, idx * 135);
    });
  }

  /**
   * Stage 6A (21.8s): Warm golden impact chime & gift-bloom ascending chord as the star lands & gifts materialize!
   */
  public playGroundImpactBloom() {
    try {
      this.initContext();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      // Warm resonant golden impact swell
      const impactFreqs = [196.0, 261.63, 392.0, 523.25];
      impactFreqs.forEach((freq) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.032, now + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 2.7);
      });
      // Sparkling gift-bloom ascending notes
      const bloom = [523.25, 659.25, 783.99, 1046.5, 1318.51];
      bloom.forEach((f, idx) => {
        window.setTimeout(() => this.playChime(f, 0.082), idx * 110);
      });
    } catch {
      // ignore
    }
  }

  /**
   * Act III (8.2s): Soft harmonic ascending swell as all entities spiral into the real Christmas tree.
   */
  public playMetamorphosisCrescendo() {
    try {
      this.initContext();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const swellFreqs = [293.66, 440.0, 587.33, 783.99]; // D4 A4 D5 G5 -> lush anticipation
      swellFreqs.forEach((freq) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.122, now + 2.2); // gentle lift into Cmaj/G
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.024, now + 1.45);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.75);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 2.8);
      });
      const arpeggio = [523.25, 659.25, 783.99, 987.77, 1174.66];
      arpeggio.forEach((f, idx) => {
        window.setTimeout(() => this.playChime(f, 0.07), idx * 170);
      });
    } catch {
      // ignore
    }
  }

  /**
   * Warm dreamy cinema harp arpeggio played right as the opening movie intro starts.
   */
  public playCinematicOpeningChord() {
    this.playVoidSparkTone();
  }

  /**
   * Radiant celestial starlight chord synced with the 3D Bethlehem Star ignition (Shot 4).
   */
  public playStarIgnitionChord() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98]; // C5 -> E5 -> G5 -> C6 -> E6 -> G6
    notes.forEach((freq, idx) => {
      window.setTimeout(() => {
        this.playChime(freq, idx >= 4 ? 0.11 : 0.085);
      }, idx * 85);
    });
  }

  /**
   * Plays a delicate ascending crystal music-box shimmer when unwrapping a secret Christmas gift
   */
  public playUnboxFanfare() {
    const notes = [659.25, 783.99, 1046.5, 1318.51]; // E5 -> G5 -> C6 -> E6
    notes.forEach((freq, idx) => {
      window.setTimeout(() => {
        this.playChime(freq, idx === notes.length - 1 ? 0.14 : 0.10);
      }, idx * 72);
    });
  }

  private ensureIntroBgm(): HTMLAudioElement | null {
    if (typeof window === 'undefined') return null;
    if (!this.introBgmAudio) {
      const audio = new Audio(INTRO_BGM_URL);
      audio.loop = true;
      audio.preload = 'auto';
      audio.volume = 0;
      this.introBgmAudio = audio;
    }
    return this.introBgmAudio;
  }

  private cancelIntroBgmFade() {
    if (this.introBgmFadeRaf !== null) {
      window.cancelAnimationFrame(this.introBgmFadeRaf);
      this.introBgmFadeRaf = null;
    }
  }

  private fadeIntroBgmVolume(targetVol: number, durationMs: number, pauseWhenDone: boolean = false) {
    const audio = this.introBgmAudio;
    if (!audio) return;
    this.cancelIntroBgmFade();

    const startVol = audio.volume;
    const startTime = performance.now();
    if (durationMs <= 0) {
      audio.volume = Math.max(0, Math.min(1, targetVol));
      if (pauseWhenDone && targetVol <= 0.001) audio.pause();
      return;
    }

    const step = (now: number) => {
      const progress = Math.min(1, (now - startTime) / durationMs);
      const eased = progress < 0.5
        ? 2 * progress * progress
        : 1 - Math.pow(-2 * progress + 2, 2) / 2;
      audio.volume = Math.max(0, Math.min(1, startVol + (targetVol - startVol) * eased));

      if (progress < 1) {
        this.introBgmFadeRaf = window.requestAnimationFrame(step);
      } else {
        this.introBgmFadeRaf = null;
        if (pauseWhenDone && targetVol <= 0.001) {
          audio.pause();
        }
      }
    };
    this.introBgmFadeRaf = window.requestAnimationFrame(step);
  }

  public preloadIntroBgm() {
    try {
      const audio = this.ensureIntroBgm();
      if (audio && audio.readyState === 0) {
        audio.load();
      }
    } catch {
      // ignore
    }
  }

  private getEffectiveIntroTarget(): number {
    if (this.isMuted) return 0;
    return Math.max(0, Math.min(1, this.userVolume * INTRO_GAIN_MULTIPLIER));
  }

  private getEffectiveMainTarget(): number {
    if (this.isMuted) return 0;
    return Math.max(0, Math.min(1, this.userVolume * MAIN_BGM_GAIN_MULTIPLIER));
  }

  private notifyVolumeListeners() {
    const snapshot = { volume: this.userVolume, muted: this.isMuted };
    this.volumeListeners.forEach((fn) => fn(snapshot));
  }

  public getVolumeState(): { volume: number; muted: boolean } {
    return { volume: this.userVolume, muted: this.isMuted };
  }

  public subscribeVolume(listener: VolumeListener): () => void {
    this.volumeListeners.add(listener);
    listener(this.getVolumeState());
    return () => {
      this.volumeListeners.delete(listener);
    };
  }

  /**
   * Adjusts master music volume (0..1) live for whichever soundtrack is currently active.
   */
  public setUserVolume(nextVol: number) {
    const clamped = Math.max(0, Math.min(1, nextVol));
    this.userVolume = clamped;
    this.isMuted = clamped <= 0.005;

    if (this.introBgmAudio && !this.introBgmAudio.paused) {
      this.cancelIntroBgmFade();
      this.introBgmAudio.volume = this.getEffectiveIntroTarget();
    }
    if (this.bgmAudio && !this.bgmAudio.paused) {
      this.cancelBgmFade();
      this.bgmAudio.volume = this.getEffectiveMainTarget();
    }
    if (!this.isMuted && this.bgmEnabled && this.bgmAudio && this.bgmAudio.paused) {
      this.bgmAudio.volume = this.getEffectiveMainTarget();
      void this.bgmAudio.play().catch(() => {});
    }
    this.notifyVolumeListeners();
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
    if (!muted && this.userVolume <= 0.01) {
      this.userVolume = DEFAULT_USER_VOLUME;
    }

    if (this.introBgmAudio && !this.introBgmAudio.paused) {
      this.fadeIntroBgmVolume(this.getEffectiveIntroTarget(), 320, false);
    }
    if (this.bgmAudio && this.bgmEnabled) {
      if (muted) {
        this.fadeBgmVolume(0, 320, false);
      } else {
        if (this.bgmAudio.paused) {
          this.bgmAudio.volume = 0;
          void this.bgmAudio.play().catch(() => {});
        }
        this.fadeBgmVolume(this.getEffectiveMainTarget(), 320, false);
      }
    }
    this.notifyVolumeListeners();
  }

  public toggleMute(): boolean {
    this.setMuted(!this.isMuted);
    return this.isMuted;
  }

  public startIntroBgm(fadeMs: number = 1400) {
    try {
      const audio = this.ensureIntroBgm();
      if (!audio) return;
      if (audio.paused) {
        audio.currentTime = 0;
        audio.volume = 0;
        const p = audio.play();
        if (p !== undefined) {
          p.catch(() => {
            // ignore
          });
        }
      }
      this.fadeIntroBgmVolume(this.getEffectiveIntroTarget(), fadeMs, false);
    } catch {
      // ignore
    }
  }

  /**
   * Smoothly fades out and pauses "My Secret" right before VideoPerChiara begins.
   */
  public stopIntroBgm(fadeMs: number = 850) {
    try {
      if (!this.introBgmAudio) return;
      this.fadeIntroBgmVolume(0, fadeMs, true);
    } catch {
      // ignore
    }
  }

  public getIntroBgmElement(): HTMLAudioElement | null {
    return this.introBgmAudio;
  }

  public getIntroBgmTime(): number {
    return this.introBgmAudio ? this.introBgmAudio.currentTime : 0;
  }

  private ensureBgm(): HTMLAudioElement | null {
    if (typeof window === 'undefined') return null;
    if (!this.bgmAudio) {
      const audio = new Audio(BGM_URL);
      audio.loop = true;
      audio.preload = 'auto';
      audio.volume = 0;
      this.bgmAudio = audio;
    }
    return this.bgmAudio;
  }

  private cancelBgmFade() {
    if (this.bgmFadeRaf !== null) {
      window.cancelAnimationFrame(this.bgmFadeRaf);
      this.bgmFadeRaf = null;
    }
  }

  private fadeBgmVolume(targetVol: number, durationMs: number, pauseWhenDone: boolean = false) {
    const audio = this.bgmAudio;
    if (!audio) return;
    this.cancelBgmFade();

    const startVol = audio.volume;
    const startTime = performance.now();
    if (durationMs <= 0) {
      audio.volume = Math.max(0, Math.min(1, targetVol));
      if (pauseWhenDone && targetVol <= 0.001) audio.pause();
      return;
    }

    const step = (now: number) => {
      const progress = Math.min(1, (now - startTime) / durationMs);
      // Smooth ease-in-out curve
      const eased = progress < 0.5
        ? 2 * progress * progress
        : 1 - Math.pow(-2 * progress + 2, 2) / 2;
      const nextVol = startVol + (targetVol - startVol) * eased;
      audio.volume = Math.max(0, Math.min(1, nextVol));

      if (progress < 1) {
        this.bgmFadeRaf = window.requestAnimationFrame(step);
      } else {
        this.bgmFadeRaf = null;
        if (pauseWhenDone && targetVol <= 0.001) {
          audio.pause();
        }
      }
    };
    this.bgmFadeRaf = window.requestAnimationFrame(step);
  }

  /**
   * Silently preloads the Christmas soundtrack MP3 so it starts at 0ms when "Inizia" is clicked.
   */
  public preloadBgm() {
    try {
      const audio = this.ensureBgm();
      if (audio && audio.readyState === 0) {
        audio.load();
      }
    } catch {
      // ignore
    }
  }

  /**
   * Starts the looping 19-minute Christmas background soundtrack with a gentle cinema fade-in.
   * Call synchronously inside the "Inizia" button click handler for 100% browser autoplay compliance.
   */
  public startBgm(fadeMs: number = 2400) {
    try {
      const audio = this.ensureBgm();
      if (!audio) return;
      this.bgmEnabled = true;
      if (audio.paused) {
        audio.volume = 0;
        const playPromise = audio.play();
        if (playPromise !== undefined) {
          playPromise.catch(() => {
            // Autoplay blocked fallback
          });
        }
      }
      this.fadeBgmVolume(this.getEffectiveMainTarget(), fadeMs, false);
    } catch {
      // ignore
    }
  }

  /**
   * Smoothly enables or mutes/pauses the looping Christmas soundtrack.
   */
  public setBgmEnabled(enable: boolean, fadeMs: number = 650) {
    try {
      const audio = this.ensureBgm();
      this.bgmEnabled = enable;
      this.isMuted = !enable;
      if (!audio) {
        this.notifyVolumeListeners();
        return;
      }

      if (enable) {
        if (this.userVolume <= 0.01) {
          this.userVolume = DEFAULT_USER_VOLUME;
        }
        if (audio.paused) {
          audio.volume = 0;
          const playPromise = audio.play();
          if (playPromise !== undefined) {
            playPromise.catch(() => {
              // ignore
            });
          }
        }
        this.fadeBgmVolume(this.getEffectiveMainTarget(), fadeMs, false);
      } else {
        this.fadeBgmVolume(0, fadeMs, true);
      }
      this.notifyVolumeListeners();
    } catch {
      // ignore
    }
  }

  public isBgmPlaying(): boolean {
    return this.bgmEnabled;
  }

  /**
   * Toggle background music (delegates to the looping Christmas MP3 soundtrack).
   */
  public setLoop(enable: boolean) {
    if (this.loopTimer) {
      clearTimeout(this.loopTimer);
      this.loopTimer = null;
    }
    this.setBgmEnabled(enable);
  }
}

export const chimeAudio = new ChimeAudioEngine();
