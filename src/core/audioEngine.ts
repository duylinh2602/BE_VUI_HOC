import { Howl, Howler } from 'howler';
import { AUDIO_MANIFEST } from '../data/audioManifest';
import type { AudioKey, SfxKey, VoiceKey } from './types';

const DEFAULT_SEQUENCE_GAP_MS = 200;
const FALLBACK_END_BUFFER_MS = 800;
const LOADING_SAFETY_TIMEOUT_MS = 15000;

const PRAISE_KEYS: ReadonlyArray<VoiceKey> = [
  'praises/praise-01',
  'praises/praise-02',
  'praises/praise-03',
  'praises/praise-04',
  'praises/praise-05',
  'praises/praise-06',
  'praises/praise-07',
  'praises/praise-08',
  'praises/praise-09',
  'praises/praise-10',
];

type SpeakingListener = (speaking: boolean) => void;

/**
 * Resolves an AudioKey into an offline /assets/audio/ path,
 * preferring the verified generated manifest when available.
 */
export function resolveAudioPath(key: AudioKey | string): string {
  const entry = AUDIO_MANIFEST[key];
  if (entry) {
    return entry.src;
  }

  if (key.startsWith('sfx/')) {
    return `/assets/audio/${key}.mp3`;
  }

  return `/assets/audio/vi/${key}.mp3`;
}

/**
 * Dual-channel offline AudioEngine singleton powered by Howler.js:
 * - `voice` channel: strictly single-active with `playbackSessionId` cancellation
 * - `sfx` channel: concurrent UI sound effects without interrupting voiceover
 * - `playVoiceAsync` / `playSequenceAsync`: reliably resolve on `onend`,
 *   duration fallback timeout (for Android WebView quirks), or immediately on `stopVoice()`
 */
export class AudioEngine {
  private static instance: AudioEngine | null = null;

  private readonly howlCache = new Map<string, Howl>();
  private readonly speakingListeners = new Set<SpeakingListener>();
  private readonly pendingAbortCallbacks = new Set<() => void>();

  private activeVoiceHowl: Howl | null = null;
  private activeVoiceId: number | null = null;
  private playbackSessionId = 0;
  private autoNarrateTimer: number | null = null;
  private muted = false;
  private voiceVolume = 1;
  private sfxVolume = 0.85;
  private unlocked = false;
  private autoUnlockAttached = false;
  private speaking = false;

  private constructor() {}

  public static getInstance(): AudioEngine {
    if (!AudioEngine.instance) {
      AudioEngine.instance = new AudioEngine();
    }
    return AudioEngine.instance;
  }

  /**
   * Monotonically increasing session ID bumped on every new voice or `stopVoice()`/`stopAll()`.
   * Callers compare captured ID vs `getPlaybackSessionId()` before acting after an `await`.
   */
  public getPlaybackSessionId(): number {
    return this.playbackSessionId;
  }

  public isSpeaking(): boolean {
    return this.speaking;
  }

  public subscribeSpeaking(listener: SpeakingListener): () => void {
    this.speakingListeners.add(listener);
    listener(this.speaking);
    return () => {
      this.speakingListeners.delete(listener);
    };
  }

  private setSpeaking(next: boolean): void {
    if (this.speaking === next) {
      return;
    }
    this.speaking = next;
    for (const listener of this.speakingListeners) {
      listener(next);
    }
  }

  public resumeAudioContext(): void {
    try {
      const ctx = Howler.ctx;
      if (ctx && ctx.state === 'suspended') {
        void ctx.resume().catch((err: unknown) => {
          console.warn('[AudioEngine] Failed to resume AudioContext:', err);
        });
      }
    } catch (err: unknown) {
      console.warn('[AudioEngine] resumeAudioContext warning:', err);
    }
  }

  public unlockAudio(): void {
    if (this.unlocked) {
      this.resumeAudioContext();
      return;
    }

    try {
      this.resumeAudioContext();
      const ctx = Howler.ctx;

      if (ctx && ctx.state === 'running') {
        const buffer = ctx.createBuffer(1, 1, 22050);
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(ctx.destination);
        source.start(0);
      }

      this.unlocked = true;
    } catch (err: unknown) {
      console.warn('[AudioEngine] unlockAudio fallback warning:', err);
    }
  }

  public attachAutoUnlock(): () => void {
    if (typeof window === 'undefined' || this.autoUnlockAttached) {
      return () => {};
    }

    this.autoUnlockAttached = true;
    const handleFirstGesture = () => {
      this.unlockAudio();
      window.removeEventListener('pointerdown', handleFirstGesture, true);
      window.removeEventListener('touchstart', handleFirstGesture, true);
      window.removeEventListener('keydown', handleFirstGesture, true);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        this.resumeAudioContext();
      } else {
        this.stopVoice();
      }
    };

    const handlePageShow = () => {
      this.resumeAudioContext();
    };

    window.addEventListener('pointerdown', handleFirstGesture, true);
    window.addEventListener('touchstart', handleFirstGesture, true);
    window.addEventListener('keydown', handleFirstGesture, true);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pageshow', handlePageShow);

    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture, true);
      window.removeEventListener('touchstart', handleFirstGesture, true);
      window.removeEventListener('keydown', handleFirstGesture, true);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pageshow', handlePageShow);
      this.autoUnlockAttached = false;
    };
  }

  public preload(keys: ReadonlyArray<AudioKey>): void {
    for (const key of keys) {
      this.getOrCreateHowl(key);
    }
  }

  private flushPendingAborts(): void {
    const callbacks = Array.from(this.pendingAbortCallbacks);
    this.pendingAbortCallbacks.clear();
    for (const cb of callbacks) {
      cb();
    }
  }

  /**
   * Stops any scheduled or currently playing voiceover, increments `playbackSessionId`,
   * and immediately resolves any awaiting `playVoiceAsync` / `playSequenceAsync` promises.
   */
  public stopVoice(): void {
    if (this.autoNarrateTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.autoNarrateTimer);
      this.autoNarrateTimer = null;
    }
    this.playbackSessionId += 1;

    const howl = this.activeVoiceHowl;
    const voiceId = this.activeVoiceId;
    this.activeVoiceHowl = null;
    this.activeVoiceId = null;

    if (howl) {
      try {
        if (voiceId !== null) {
          howl.stop(voiceId);
        } else {
          howl.stop();
        }
      } catch {
        // ignore Howl stop edge errors
      }
    }

    this.flushPendingAborts();
    this.setSpeaking(false);
  }

  /**
   * Cancels previous voice immediately and schedules new voice/sequence after `delayMs` (default 200ms).
   * Returns a cleanup function suitable for React `useEffect`.
   */
  public scheduleAutoNarrate(
    keys: VoiceKey | ReadonlyArray<VoiceKey | string>,
    delayMs = 200,
  ): () => void {
    this.stopVoice();
    if (typeof window === 'undefined') {
      return () => {};
    }

    const list = Array.isArray(keys) ? keys : [keys];
    this.autoNarrateTimer = window.setTimeout(() => {
      this.autoNarrateTimer = null;
      if (list.length === 1) {
        void this.playVoiceAsync(list[0]);
      } else if (list.length > 1) {
        void this.playSequenceAsync(list);
      }
    }, delayMs);

    return () => {
      if (this.autoNarrateTimer !== null) {
        window.clearTimeout(this.autoNarrateTimer);
        this.autoNarrateTimer = null;
      }
      this.stopVoice();
    };
  }

  /**
   * Plays a single voiceover MP3 and resolves only when `onend` fires,
   * the duration fallback timeout elapses, or `stopVoice()` interrupts playback.
   */
  public playVoiceAsync(
    key: VoiceKey | string,
    volume = this.voiceVolume,
  ): Promise<void> {
    this.stopVoice();
    const expectedSession = this.playbackSessionId;
    return this.playVoiceInternal(key, volume, expectedSession, false);
  }

  public playVoice(
    key: VoiceKey | string,
    volume = this.voiceVolume,
  ): Promise<void> {
    return this.playVoiceAsync(key, volume);
  }

  /**
   * Plays voice keys sequentially with `gapMs` silence between clips.
   * Immediately aborts remaining clips if `playbackSessionId` changes (`stopVoice()`, screen leave, etc.).
   */
  public async playSequenceAsync(
    keys: ReadonlyArray<VoiceKey | string>,
    gapMs = DEFAULT_SEQUENCE_GAP_MS,
    volume = this.voiceVolume,
  ): Promise<void> {
    this.stopVoice();
    const expectedSession = this.playbackSessionId;
    if (keys.length === 0 || this.muted) {
      return;
    }

    this.setSpeaking(true);

    try {
      for (let i = 0; i < keys.length; i += 1) {
        if (expectedSession !== this.playbackSessionId) {
          return;
        }

        await this.playVoiceInternal(keys[i], volume, expectedSession, true);

        if (expectedSession !== this.playbackSessionId) {
          return;
        }

        if (i < keys.length - 1 && gapMs > 0) {
          await this.delayWithSession(gapMs, expectedSession);
        }
      }
    } finally {
      if (expectedSession === this.playbackSessionId) {
        this.setSpeaking(false);
      }
    }
  }

  public playSequence(
    keys: ReadonlyArray<VoiceKey | string>,
    gapMs = DEFAULT_SEQUENCE_GAP_MS,
    volume = this.voiceVolume,
  ): Promise<void> {
    return this.playSequenceAsync(keys, gapMs, volume);
  }

  public playRandomPraise(volume = this.voiceVolume): Promise<void> {
    const idx = Math.floor(Math.random() * PRAISE_KEYS.length);
    return this.playVoiceAsync(PRAISE_KEYS[idx], volume);
  }

  public getRandomPraiseKey(): VoiceKey {
    const idx = Math.floor(Math.random() * PRAISE_KEYS.length);
    return PRAISE_KEYS[idx];
  }

  public playSfx(key: SfxKey | string, volume = this.sfxVolume): number | null {
    this.unlockAudio();

    if (this.muted) {
      return null;
    }

    const howl = this.getOrCreateHowl(key);
    if (!howl) {
      return null;
    }

    try {
      howl.volume(volume);
      return howl.play();
    } catch (err: unknown) {
      console.warn(`[AudioEngine] Failed to play SFX "${key}":`, err);
      return null;
    }
  }

  public play(key: AudioKey | string, volume = 1): void {
    if (key.startsWith('sfx/')) {
      this.playSfx(key, volume);
      return;
    }
    void this.playVoiceAsync(key, volume);
  }

  public stopAll(): void {
    if (this.autoNarrateTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.autoNarrateTimer);
      this.autoNarrateTimer = null;
    }
    this.playbackSessionId += 1;
    this.activeVoiceHowl = null;
    this.activeVoiceId = null;
    this.flushPendingAborts();
    this.setSpeaking(false);
    Howler.stop();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    Howler.mute(muted);
    if (muted) {
      this.stopVoice();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setVoiceVolume(volume: number): void {
    this.voiceVolume = Math.max(0, Math.min(1, volume));
    if (this.activeVoiceHowl && this.activeVoiceId !== null) {
      this.activeVoiceHowl.volume(this.voiceVolume, this.activeVoiceId);
    }
  }

  public getVoiceVolume(): number {
    return this.voiceVolume;
  }

  public setSfxVolume(volume: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, volume));
  }

  public getSfxVolume(): number {
    return this.sfxVolume;
  }

  private playVoiceInternal(
    key: string,
    volume: number,
    expectedSession: number,
    keepSpeakingFlag = false,
  ): Promise<void> {
    this.unlockAudio();

    if (this.muted || expectedSession !== this.playbackSessionId) {
      return Promise.resolve();
    }

    const howl = this.getOrCreateHowl(key);
    if (!howl) {
      if (!keepSpeakingFlag && expectedSession === this.playbackSessionId) {
        this.setSpeaking(false);
      }
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      let settled = false;
      let fallbackTimer: number | null = null;
      let soundId: number | null = null;

      const clearFallback = () => {
        if (fallbackTimer !== null && typeof window !== 'undefined') {
          window.clearTimeout(fallbackTimer);
          fallbackTimer = null;
        }
      };

      const finish = () => {
        if (settled) {
          return;
        }
        settled = true;
        clearFallback();
        this.pendingAbortCallbacks.delete(finish);

        if (soundId !== null) {
          howl.off('end', onEnd, soundId);
          howl.off('stop', onStop, soundId);
          howl.off('play', armDurationFallback, soundId);
          howl.off('loaderror', onError, soundId);
          howl.off('playerror', onError, soundId);
        }
        howl.off('load', armDurationFallback);

        if (soundId !== null && this.activeVoiceId === soundId) {
          this.activeVoiceHowl = null;
          this.activeVoiceId = null;
        }
        if (!keepSpeakingFlag && expectedSession === this.playbackSessionId) {
          this.setSpeaking(false);
        }
        resolve();
      };

      const armDurationFallback = () => {
        if (settled || typeof window === 'undefined') {
          return;
        }
        clearFallback();
        const durSec = howl.duration();
        const timeoutMs =
          durSec > 0
            ? Math.ceil(durSec * 1000) + FALLBACK_END_BUFFER_MS
            : LOADING_SAFETY_TIMEOUT_MS;
        fallbackTimer = window.setTimeout(finish, timeoutMs);
      };

      const onEnd = () => finish();
      const onStop = () => finish();
      const onError = (_id: number, err: unknown) => {
        console.warn(`[AudioEngine] Voice playback warning for key "${key}":`, err);
        finish();
      };

      this.pendingAbortCallbacks.add(finish);
      this.setSpeaking(true);
      howl.volume(volume);
      soundId = howl.play();

      if (expectedSession !== this.playbackSessionId) {
        howl.stop(soundId);
        finish();
        return;
      }

      this.activeVoiceHowl = howl;
      this.activeVoiceId = soundId;

      howl.on('end', onEnd, soundId);
      howl.on('stop', onStop, soundId);
      howl.once('play', armDurationFallback, soundId);
      howl.on('loaderror', onError, soundId);
      howl.on('playerror', onError, soundId);

      if (howl.state() === 'loaded' && howl.duration() > 0) {
        armDurationFallback();
      } else {
        armDurationFallback();
        howl.once('load', armDurationFallback);
      }
    });
  }

  private getOrCreateHowl(key: string): Howl | null {
    const existing = this.howlCache.get(key);
    if (existing) {
      return existing;
    }

    const manifestEntry = AUDIO_MANIFEST[key];
    if (!manifestEntry) {
      console.error(
        `[AudioEngine] Missing audio key "${key}" in AUDIO_MANIFEST! Check public/assets/audio/ and scripts/generate_voices.py.`,
      );
      return null;
    }

    const howl = new Howl({
      src: [manifestEntry.src],
      preload: true,
      onloaderror: (_id, err) => {
        console.warn(`[AudioEngine] Could not load "${manifestEntry.src}" (key: "${key}"):`, err);
      },
      onplayerror: (_id, err) => {
        console.warn(`[AudioEngine] Could not play "${manifestEntry.src}" (key: "${key}"):`, err);
      },
    });

    this.howlCache.set(key, howl);
    return howl;
  }

  private delayWithSession(ms: number, expectedSession: number): Promise<void> {
    return new Promise((resolve) => {
      if (expectedSession !== this.playbackSessionId || typeof window === 'undefined') {
        resolve();
        return;
      }
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        window.clearTimeout(timer);
        this.pendingAbortCallbacks.delete(finish);
        resolve();
      };
      this.pendingAbortCallbacks.add(finish);
      const timer = window.setTimeout(finish, ms);
    });
  }
}

export const audioEngine = AudioEngine.getInstance();
