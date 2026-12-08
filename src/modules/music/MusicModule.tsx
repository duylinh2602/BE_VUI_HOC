import { motion } from 'framer-motion';
import { Music, Sparkles, Star } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { BackHomeButton } from '../../components/ui/BackHomeButton';
import { audioEngine } from '../../core/audioEngine';
import { ASSET_MANIFEST } from '../../data/assetManifest';
import { SONGS } from '../../data/songs';
import { XYLOPHONE_KEYS, xylophoneSynth } from './xylophoneSynth';

export interface MusicModuleProps {
  totalStars: number;
  onEarnStar: (stars?: number) => void;
  onBackHome: () => void;
}

type MusicMode = 'xylophone' | 'animals' | 'guided';

const ANIMAL_KEYS = [
  { id: 'con-meo', label: 'Mèo con', bg: 'bg-rose-100 border-rose-300' },
  { id: 'con-cho', label: 'Cún con', bg: 'bg-amber-100 border-amber-300' },
  { id: 'con-vit', label: 'Vịt con', bg: 'bg-yellow-100 border-yellow-300' },
  { id: 'con-ga', label: 'Gà trống', bg: 'bg-orange-100 border-orange-300' },
  { id: 'con-ech', label: 'Ếch xanh', bg: 'bg-emerald-100 border-emerald-300' },
  { id: 'con-bo-sua', label: 'Bò sữa', bg: 'bg-sky-100 border-sky-300' },
] as const;

/**
 * Module 6: Music & Rhythm ("Đàn Nhạc Vui Nhộn"):
 * - Mode 1: 8-note Xylophone (Đồ-Rê-Mi-Fa-Son-La-Si-Đố) with multi-touch & click-free ADSR
 * - Mode 2: 6 Animal musical keys with bounce animation
 * - Mode 3: Guided light-up play across 6 children's songs (patiently waits for child's tap)
 */
export function MusicModule({
  totalStars,
  onEarnStar,
  onBackHome,
}: MusicModuleProps) {
  const [mode, setMode] = useState<MusicMode>('xylophone');
  const [pressedBars, setPressedBars] = useState<Record<number, boolean>>({});
  const [bouncingAnimal, setBouncingAnimal] = useState<string | null>(null);

  // Guided play state
  const [songId, setSongId] = useState(SONGS[0].id);
  const [noteStep, setNoteStep] = useState(0);
  const songDoneLockRef = useRef(false);

  const currentSong = SONGS.find((s) => s.id === songId) ?? SONGS[0];
  const expectedNoteIndex =
    mode === 'guided' ? currentSong.notes[noteStep] ?? null : null;

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        xylophoneSynth.resume();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const flashBar = (index: number) => {
    setPressedBars((prev) => ({ ...prev, [index]: true }));
    window.setTimeout(() => {
      setPressedBars((prev) => ({ ...prev, [index]: false }));
    }, 170);
  };

  const handlePressXylophone = (index: number) => {
    xylophoneSynth.playNote(index, audioEngine.getSfxVolume());
    flashBar(index);

    if (mode !== 'guided' || songDoneLockRef.current) {
      return;
    }

    if (index === expectedNoteIndex) {
      const nextStep = noteStep + 1;
      if (nextStep >= currentSong.notes.length) {
        songDoneLockRef.current = true;
        setNoteStep(0);
        audioEngine.playSfx('sfx/correct');
        onEarnStar(1);
        window.setTimeout(() => {
          songDoneLockRef.current = false;
        }, 1200);
      } else {
        setNoteStep(nextStep);
      }
    }
  };

  const handlePressAnimal = (animalId: string) => {
    xylophoneSynth.playAnimalMotif(animalId, audioEngine.getSfxVolume());
    void audioEngine.playVoice(`items/${animalId}`);
    setBouncingAnimal(animalId);
    window.setTimeout(() => {
      setBouncingAnimal((curr) => (curr === animalId ? null : curr));
    }, 450);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="relative flex h-full w-full flex-col overflow-hidden bg-gradient-to-br from-orange-50 via-amber-50 to-rose-50"
    >
      {/* Top Bar */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 px-3 pt-2.5 pb-1.5 sm:px-5 sm:pt-3">
        <BackHomeButton onClick={onBackHome} />

        {/* 3 Music Modes */}
        <div className="flex items-center gap-1.5 rounded-3xl bg-white/90 p-1.5 shadow-sm">
          {(
            [
              { id: 'xylophone', label: 'Đàn 8 nốt' },
              { id: 'animals', label: 'Đàn Động Vật' },
              { id: 'guided', label: 'Chơi theo đèn' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                audioEngine.playSfx('sfx/click');
                setMode(tab.id);
                setNoteStep(0);
                songDoneLockRef.current = false;
              }}
              className={`rounded-2xl px-3 py-1.5 text-xs font-extrabold transition sm:px-4 sm:text-sm ${
                mode === tab.id
                  ? 'bg-orange-500 text-white shadow-xs'
                  : 'text-slate-700 hover:bg-orange-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 rounded-3xl border-2 border-white bg-white/90 px-3.5 py-2 shadow-md">
          <Star className="h-5 w-5 fill-amber-400 text-amber-500" />
          <span className="text-base font-extrabold text-amber-900 sm:text-lg">
            {totalStars}
          </span>
        </div>
      </header>

      {/* MODE 1 & MODE 3: 8-NOTE XYLOPHONE (FREE PLAY OR GUIDED LIGHT-UP) */}
      {(mode === 'xylophone' || mode === 'guided') && (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-between gap-3 px-4 pt-1 pb-5 sm:px-8">
          {mode === 'guided' ? (
            <div className="flex w-full max-w-4xl flex-col items-center gap-2">
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {SONGS.map((song) => {
                  const active = song.id === songId;
                  return (
                    <button
                      key={song.id}
                      type="button"
                      onClick={() => {
                        audioEngine.playSfx('sfx/click');
                        setSongId(song.id);
                        setNoteStep(0);
                        songDoneLockRef.current = false;
                      }}
                      className={`flex items-center gap-1.5 rounded-2xl border-2 px-3 py-1.5 text-xs font-extrabold sm:text-sm ${
                        active
                          ? 'border-orange-400 bg-orange-500 text-white shadow-sm'
                          : 'border-white bg-white/90 text-slate-700'
                      }`}
                    >
                      <Music className="h-3.5 w-3.5" />
                      {song.title}
                    </button>
                  );
                })}
              </div>

              {/* Progress indicator along song notes */}
              <div className="flex items-center gap-2 rounded-full bg-white/90 px-4 py-1.5 shadow-xs">
                <span className="text-xs font-extrabold text-orange-800 sm:text-sm">
                  Chạm phím đang sáng nhấp nháy! ({noteStep}/{currentSong.notes.length})
                </span>
                <div className="h-2.5 w-28 overflow-hidden rounded-full bg-orange-100">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all"
                    style={{
                      width: `${Math.round((noteStep / currentSong.notes.length) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          ) : (
            <p className="rounded-full bg-white/90 px-5 py-1.5 text-sm font-extrabold text-orange-900 shadow-xs sm:text-lg">
              Bé chạm từng thanh đàn (hoặc chạm nhiều ngón) để tạo bản nhạc vui nhé!
            </p>
          )}

          {/* 8 Rainbow Xylophone Bars */}
          <div className="flex min-h-0 w-full max-w-5xl flex-1 items-end justify-center gap-2 sm:gap-4">
            {XYLOPHONE_KEYS.map((key) => {
              const isPressed = Boolean(pressedBars[key.index]);
              const isGuidedTarget = expectedNoteIndex === key.index;

              return (
                <motion.button
                  key={key.index}
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    handlePressXylophone(key.index);
                  }}
                  style={{
                    height: `${key.heightPercent}%`,
                    touchAction: 'none',
                  }}
                  animate={
                    isPressed
                      ? { scale: 0.94, y: 6 }
                      : isGuidedTarget
                        ? { scale: [1, 1.05, 1], y: [0, -6, 0] }
                        : { scale: 1, y: 0 }
                  }
                  transition={
                    isGuidedTarget && !isPressed
                      ? { duration: 0.75, repeat: Infinity, ease: 'easeInOut' }
                      : { duration: 0.1 }
                  }
                  className={`relative flex flex-1 flex-col items-center justify-between rounded-[2rem] border-4 py-4 text-white shadow-xl ${key.barClass} ${
                    isGuidedTarget
                      ? 'ring-6 ring-amber-300 brightness-110'
                      : mode === 'guided'
                        ? 'opacity-80'
                        : ''
                  }`}
                >
                  <span className="h-4 w-4 rounded-full bg-white/80 shadow-inner" />
                  {isGuidedTarget && (
                    <Sparkles className="h-7 w-7 animate-pulse text-white" />
                  )}
                  <span className="text-xl font-extrabold drop-shadow-xs sm:text-3xl">
                    {key.label}
                  </span>
                  <span className="h-4 w-4 rounded-full bg-white/80 shadow-inner" />
                </motion.button>
              );
            })}
          </div>
        </div>
      )}

      {/* MODE 2: ANIMAL ORCHESTRA (6 ANIMALS) */}
      {mode === 'animals' && (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 px-4 pb-6">
          <p className="rounded-full bg-white/90 px-5 py-1.5 text-base font-extrabold text-orange-900 shadow-xs sm:text-xl">
            Chạm vào các bạn nhỏ để nghe âm nhạc vui nhộn nhé!
          </p>

          <div className="grid w-full max-w-4xl grid-cols-3 gap-4 sm:gap-6">
            {ANIMAL_KEYS.map((animal) => {
              const asset = ASSET_MANIFEST[animal.id];
              const jumping = bouncingAnimal === animal.id;
              return (
                <motion.button
                  key={animal.id}
                  type="button"
                  whileTap={{ scale: 0.92 }}
                  animate={
                    jumping
                      ? { y: [0, -18, 0], rotate: [0, -8, 8, 0] }
                      : { y: 0, rotate: 0 }
                  }
                  transition={{ duration: 0.4 }}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    handlePressAnimal(animal.id);
                  }}
                  style={{ touchAction: 'none' }}
                  className={`flex h-36 flex-col items-center justify-center rounded-[2rem] border-4 p-3 shadow-lg sm:h-44 ${animal.bg}`}
                >
                  {asset && (
                    <img
                      src={asset.imagePath}
                      alt={animal.label}
                      className="h-20 w-20 object-contain sm:h-24 sm:w-24"
                    />
                  )}
                  <span className="mt-2 text-base font-extrabold text-slate-800 sm:text-lg">
                    {animal.label}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </div>
      )}
    </motion.div>
  );
}
