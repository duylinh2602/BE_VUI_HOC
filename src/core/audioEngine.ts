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
 * - `voice` channel: strictly single-active (stops previous voice immediately on new playback)
 * - `sfx` channel: concurrent UI sound effects without interrupting voiceover
 * - Publishes speaking state so UI Speaker buttons animate while Gấu Con is talking
 */
export class AudioEngine {
  private static instance: AudioEngine | null = null;

  private readonly howlCache = new Map<string, Howl>();
  private readonly speakingListeners = new Set<SpeakingListener>();
  private activeVoiceHowl: Howl | null = null;
  private activeVoiceId: number | null = null;
  private sequenceToken = 0;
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

  /**
   * Stops any scheduled or currently playing voiceover and cancels active sequences.
   */
  public stopVoice(): void {
    if (this.autoNarrateTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.autoNarrateTimer);
      this.autoNarrateTimer = null;
    }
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
        void this.playVoice(list[0]);
      } else if (list.length > 1) {
        void this.playSequence(list);
      }
    }, delayMs);

    return () => {
      if (this.autoNarrateTimer !== null) {
        window.clearTimeout(this.autoNarrateTimer);
        this.autoNarrateTimer = null;
      }
    };
  }

  public playVoice(key: VoiceKey | string, volume = this.voiceVolume): Promise<void> {
    this.stopVoice();
    const token = this.sequenceToken;
    return this.playVoiceInternal(key, volume, token);
  }

  public async playSequence(
    keys: ReadonlyArray<VoiceKey | string>,
    gapMs = DEFAULT_SEQUENCE_GAP_MS,
    volume = this.voiceVolume,
  ): Promise<void> {
    this.stopVoice();
    const token = this.sequenceToken;
    this.setSpeaking(true);

    try {
      for (let i = 0; i < keys.length; i += 1) {
        if (token !== this.sequenceToken) {
          return;
        }

        await this.playVoiceInternal(keys[i], volume, token, true);

        if (token !== this.sequenceToken) {
          return;
        }

        if (i < keys.length - 1 && gapMs > 0) {
          await this.delay(gapMs);
        }
      }
    } finally {
      if (token === this.sequenceToken) {
        this.setSpeaking(false);
      }
    }
  }

  public playRandomPraise(volume = this.voiceVolume): Promise<void> {
    const idx = Math.floor(Math.random() * PRAISE_KEYS.length);
    return this.playVoice(PRAISE_KEYS[idx], volume);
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
    void this.playVoice(key, volume);
  }

  public stopAll(): void {
    if (this.autoNarrateTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.autoNarrateTimer);
      this.autoNarrateTimer = null;
    }
    this.sequenceToken += 1;
    this.activeVoiceHowl = null;
    this.activeVoiceId = null;
    this.setSpeaking(false);
    Howler.stop();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    Howler.mute(muted);
    if (muted) {
      this.setSpeaking(false);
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
    expectedToken: number,
    keepSpeakingFlag = false,
  ): Promise<void> {
    this.unlockAudio();

    if (this.muted || expectedToken !== this.sequenceToken) {
      return Promise.resolve();
    }

    const howl = this.getOrCreateHowl(key);
    if (!howl) {
      if (!keepSpeakingFlag) {
        this.setSpeaking(false);
      }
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
        if (!keepSpeakingFlag && expectedToken === this.sequenceToken) {
          this.setSpeaking(false);
        }
        resolve();
      };

      const onEnd = () => finish();
      const onStop = () => finish();
      const onError = (_soundId: number, err: unknown) => {
        console.warn(`[AudioEngine] Voice playback warning for key "${key}":`, err);
        finish();
      };

      this.setSpeaking(true);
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

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => {
      window.setTimeout(resolve, ms);
    });
  }
}

export const audioEngine = AudioEngine.getInstance();
