/**
 * Click-free Web Audio API synthesizer for Xylophone bars and musical animal motifs.
 * Uses a DynamicsCompressorNode and smooth ADSR envelopes to prevent audio popping
 * during rapid tapping or multi-finger chords.
 */

export interface XylophoneKeySpec {
  index: number;
  label: string;
  freq: number;
  barClass: string;
  heightPercent: number;
}

export const XYLOPHONE_KEYS: ReadonlyArray<XylophoneKeySpec> = [
  { index: 0, label: 'Đồ', freq: 261.63, barClass: 'bg-rose-400 border-rose-500', heightPercent: 100 },
  { index: 1, label: 'Rê', freq: 293.66, barClass: 'bg-orange-400 border-orange-500', heightPercent: 95 },
  { index: 2, label: 'Mi', freq: 329.63, barClass: 'bg-amber-400 border-amber-500', heightPercent: 90 },
  { index: 3, label: 'Fa', freq: 349.23, barClass: 'bg-emerald-400 border-emerald-500', heightPercent: 85 },
  { index: 4, label: 'Son', freq: 392.0, barClass: 'bg-cyan-400 border-cyan-500', heightPercent: 80 },
  { index: 5, label: 'La', freq: 440.0, barClass: 'bg-sky-400 border-sky-500', heightPercent: 75 },
  { index: 6, label: 'Si', freq: 493.88, barClass: 'bg-violet-400 border-violet-500', heightPercent: 70 },
  { index: 7, label: 'Đố', freq: 523.25, barClass: 'bg-pink-400 border-pink-500', heightPercent: 65 },
];

class XylophoneSynth {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;

  private ensureContext(): { ctx: AudioContext; destination: AudioNode } | null {
    if (typeof window === 'undefined') {
      return null;
    }

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) {
        return null;
      }
      this.ctx = new AudioCtx();
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-16, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(24, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(6, this.ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.005, this.ctx.currentTime);
      this.compressor.release.setValueAtTime(0.15, this.ctx.currentTime);
      this.compressor.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }

    return {
      ctx: this.ctx,
      destination: this.compressor ?? this.ctx.destination,
    };
  }

  public resume(): void {
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }

  /**
   * Plays a warm wooden/bell Xylophone tone with smooth 12ms attack and soft exponential release.
   */
  public playNote(noteIndex: number, volume = 0.85): void {
    const spec = XYLOPHONE_KEYS[noteIndex];
    const audio = this.ensureContext();
    if (!spec || !audio) return;

    const { ctx, destination } = audio;
    const now = ctx.currentTime;
    const safeVol = Math.max(0.05, Math.min(1, volume));

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.45 * safeVol, now + 0.012);
    env.gain.exponentialRampToValueAtTime(0.14 * safeVol, now + 0.16);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
    env.connect(destination);

    // Warm fundamental + bell overtone
    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(spec.freq, now);

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(spec.freq * 2, now);

    const overtoneGain = ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.18, now);
    overtoneGain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);

    osc1.connect(env);
    osc2.connect(overtoneGain);
    overtoneGain.connect(env);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.75);
    osc2.stop(now + 0.75);
  }

  /**
   * Plays a playful, kid-friendly synthesized musical motif for an animal button.
   */
  public playAnimalMotif(animalId: string, volume = 0.85): void {
    const audio = this.ensureContext();
    if (!audio) return;

    const { ctx, destination } = audio;
    const now = ctx.currentTime;
    const safeVol = Math.max(0.05, Math.min(1, volume));

    const playSweep = (
      startOffset: number,
      fStart: number,
      fEnd: number,
      dur: number,
      type: OscillatorType = 'sine',
    ) => {
      const t0 = now + startOffset;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.32 * safeVol, t0 + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      g.connect(destination);

      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(fStart, t0);
      osc.frequency.exponentialRampToValueAtTime(fEnd, t0 + dur * 0.85);
      osc.connect(g);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    };

    switch (animalId) {
      case 'con-meo':
        playSweep(0, 620, 920, 0.22, 'sine');
        playSweep(0.18, 900, 640, 0.24, 'sine');
        break;
      case 'con-cho':
        playSweep(0, 310, 220, 0.14, 'triangle');
        playSweep(0.16, 350, 240, 0.16, 'triangle');
        break;
      case 'con-vit':
        playSweep(0, 440, 390, 0.13, 'triangle');
        playSweep(0.15, 460, 400, 0.14, 'triangle');
        break;
      case 'con-ga':
        playSweep(0, 520, 660, 0.12, 'sine');
        playSweep(0.13, 660, 880, 0.16, 'sine');
        break;
      case 'con-ech':
        playSweep(0, 240, 540, 0.16, 'sine');
        playSweep(0.19, 280, 620, 0.18, 'sine');
        break;
      case 'con-lon':
        playSweep(0, 175, 240, 0.14, 'triangle');
        playSweep(0.16, 185, 255, 0.15, 'triangle');
        break;
      case 'con-voi':
        playSweep(0, 260, 580, 0.24, 'triangle');
        playSweep(0.24, 580, 420, 0.24, 'sine');
        break;
      default: // con-bo-sua
        playSweep(0, 196, 165, 0.42, 'triangle');
        break;
    }
  }

  /**
   * Plays a cheerful two-tone toy train whistle ("Tu... tu...").
   */
  public playTrainWhistle(volume = 0.8): void {
    const audio = this.ensureContext();
    if (!audio) return;

    const { ctx, destination } = audio;
    const now = ctx.currentTime;
    const safeVol = Math.max(0.05, Math.min(1, volume));

    const playChord = (startOffset: number, dur: number) => {
      const t0 = now + startOffset;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.24 * safeVol, t0 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      g.connect(destination);

      [523.25, 659.25].forEach((freq) => {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t0);
        osc.connect(g);
        osc.start(t0);
        osc.stop(t0 + dur + 0.02);
      });
    };

    playChord(0, 0.22);
    playChord(0.26, 0.38);
  }
}

export const xylophoneSynth = new XylophoneSynth();
