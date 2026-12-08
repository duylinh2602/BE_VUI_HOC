import { Howl, Howler } from 'howler';
import { AUDIO_MANIFEST } from '../data/audioManifest';
import type { AudioKey, SfxKey, VoiceKey } from './types';

const DEFAULT_SEQUENCE_GAP_MS = 150;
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
 * - `voice` channel: strictly single-active (stops previous voice immediately on new playback)
 * - `sfx` channel: concurrent UI sound effects without interrupting voiceover
 */
export class AudioEngine {
  private static instance: AudioEngine | null = null;

  private readonly howlCache = new Map<string, Howl>();
  private activeVoiceHowl: Howl | null = null;
  private activeVoiceId: number | null = null;
  private sequenceToken = 0;
  private muted = false;
  private voiceVolume = 1;
  private sfxVolume = 0.85;
  private unlocked = false;
  private autoUnlockAttached = false;

  private constructor() {}

  public static getInstance(): AudioEngine {
    if (!AudioEngine.instance) {
      AudioEngine.instance = new AudioEngine();
    }
    return AudioEngine.instance;
  }

  /**
   * Resumes Howler AudioContext cleanly (used on first gesture and app foreground resume).
   */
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

  /**
   * Unlocks Web Audio / Howler context on the first user gesture
   * to prevent autoplay blocking in Android WebView.
   */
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

  /**
   * Registers global gesture listeners and foreground-resume lifecycle handlers
   * to keep audio responsive after minimizing/restoring the tablet app.
   */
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

  /**
   * Preloads a list of audio keys into the Howl cache for zero-latency playback.
   */
  public preload(keys: ReadonlyArray<AudioKey>): void {
    for (const key of keys) {
      this.getOrCreateHowl(key);
    }
  }

  /**
   * Stops any active voiceover and cancels any running voice sequence.
   */
  public stopVoice(): void {
    this.sequenceToken += 1;
    if (this.activeVoiceHowl) {
      if (this.activeVoiceId !== null) {
        this.activeVoiceHowl.stop(this.activeVoiceId);
      } else {
        this.activeVoiceHowl.stop();
      }
      this.activeVoiceHowl = null;
      this.activeVoiceId = null;
    }
  }

  /**
   * Plays a Vietnamese voice clip on the exclusive `voice` channel.
   * Immediately interrupts any previous voiceover to avoid overlapping audio.
   */
  public playVoice(key: VoiceKey | string, volume = this.voiceVolume): Promise<void> {
    this.stopVoice();
    const token = this.sequenceToken;
    return this.playVoiceInternal(key, volume, token);
  }

  /**
   * Plays a sequence of voice clips with a natural pause between clips (default 150ms).
   * Automatically aborts if `stopVoice()` or a new voice request occurs mid-sequence.
   */
  public async playSequence(
    keys: ReadonlyArray<VoiceKey | string>,
    gapMs = DEFAULT_SEQUENCE_GAP_MS,
    volume = this.voiceVolume,
  ): Promise<void> {
    this.stopVoice();
    const token = this.sequenceToken;

    for (let i = 0; i < keys.length; i += 1) {
      if (token !== this.sequenceToken) {
        return;
      }

      await this.playVoiceInternal(keys[i], volume, token);

      if (token !== this.sequenceToken) {
        return;
      }

      if (i < keys.length - 1 && gapMs > 0) {
        await this.delay(gapMs, token);
      }
    }
  }

  /**
   * Plays a random praise voice clip when the child succeeds.
   */
  public playRandomPraise(volume = this.voiceVolume): Promise<void> {
    const idx = Math.floor(Math.random() * PRAISE_KEYS.length);
    return this.playVoice(PRAISE_KEYS[idx], volume);
  }

  /**
   * Plays a UI sound effect on the concurrent `sfx` channel without interrupting voice.
   */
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

  /**
   * Backward-compatible convenience dispatcher routing SFX vs Voice automatically.
   */
  public play(key: AudioKey | string, volume = 1): void {
    if (key.startsWith('sfx/')) {
      this.playSfx(key, volume);
      return;
    }
    void this.playVoice(key, volume);
  }

  public stopAll(): void {
    this.sequenceToken += 1;
    this.activeVoiceHowl = null;
    this.activeVoiceId = null;
    Howler.stop();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    Howler.mute(muted);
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
    expectedToken: number,
  ): Promise<void> {
    this.unlockAudio();

    if (this.muted || expectedToken !== this.sequenceToken) {
      return Promise.resolve();
    }

    const howl = this.getOrCreateHowl(key);
    if (!howl) {
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) {
          return;
        }
        settled = true;
        howl.off('end', onEnd, id);
        howl.off('stop', onStop, id);
        howl.off('loaderror', onError, id);
        howl.off('playerror', onError, id);
        if (this.activeVoiceId === id) {
          this.activeVoiceHowl = null;
          this.activeVoiceId = null;
        }
        resolve();
      };

      const onEnd = () => finish();
      const onStop = () => finish();
      const onError = (_soundId: number, err: unknown) => {
        console.warn(`[AudioEngine] Voice playback warning for "${key}":`, err);
        finish();
      };

      howl.volume(volume);
      const id = howl.play();

      if (expectedToken !== this.sequenceToken) {
        howl.stop(id);
        resolve();
        return;
      }

      this.activeVoiceHowl = howl;
      this.activeVoiceId = id;

      howl.on('end', onEnd, id);
      howl.on('stop', onStop, id);
      howl.on('loaderror', onError, id);
      howl.on('playerror', onError, id);
    });
  }

  private getOrCreateHowl(key: string): Howl | null {
    const existing = this.howlCache.get(key);
    if (existing) {
      return existing;
    }

    const src = resolveAudioPath(key);
    if (!AUDIO_MANIFEST[key]) {
      console.warn(`[AudioEngine] Audio key "${key}" not found in manifest, trying "${src}"`);
    }

    const howl = new Howl({
      src: [src],
      preload: true,
      onloaderror: (_id, err) => {
        console.warn(`[AudioEngine] Could not load "${src}" (key: "${key}"):`, err);
      },
      onplayerror: (_id, err) => {
        console.warn(`[AudioEngine] Could not play "${src}" (key: "${key}"):`, err);
      },
    });

    this.howlCache.set(key, howl);
    return howl;
  }

  private delay(ms: number, expectedToken: number): Promise<void> {
    return new Promise((resolve) => {
      window.setTimeout(() => {
        if (expectedToken === this.sequenceToken) {
          resolve();
        } else {
          resolve();
        }
      }, ms);
    });
  }
}

export const audioEngine = AudioEngine.getInstance();
