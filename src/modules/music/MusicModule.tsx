import { AnimatePresence, motion } from 'framer-motion';
import { Music, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { GameShell } from '../../components/ui/GameShell';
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
  { id: 'con-meo', label: 'Mèo con', voiceKey: 'animals/sound_cat', bg: 'bg-rose-100 border-rose-300' },
  { id: 'con-cho', label: 'Cún con', voiceKey: 'animals/sound_dog', bg: 'bg-amber-100 border-amber-300' },
  { id: 'con-vit', label: 'Vịt con', voiceKey: 'animals/sound_duck', bg: 'bg-yellow-100 border-yellow-300' },
  { id: 'con-ga', label: 'Gà trống', voiceKey: 'animals/sound_rooster', bg: 'bg-orange-100 border-orange-300' },
  { id: 'con-ech', label: 'Ếch xanh', voiceKey: 'animals/sound_frog', bg: 'bg-emerald-100 border-emerald-300' },
  { id: 'con-bo-sua', label: 'Bò sữa', voiceKey: 'animals/sound_cow', bg: 'bg-sky-100 border-sky-300' },
  { id: 'con-lon', label: 'Heo con', voiceKey: 'animals/sound_pig', bg: 'bg-pink-100 border-pink-300' },
  { id: 'con-voi', label: 'Voi con', voiceKey: 'animals/sound_elephant', bg: 'bg-indigo-100 border-indigo-300' },
] as const;

/**
 * Module 6: Music & Rhythm ("Đàn Nhạc Vui Nhộn"), single-viewport responsive.
 * Mode tabs live inside the single-row GameShell Header so nothing overlaps.
 */
export function MusicModule({
  totalStars,
  onEarnStar,
  onBackHome,
}: MusicModuleProps) {
  const [mode, setMode] = useState<MusicMode>('xylophone');
  const [pressedBars, setPressedBars] = useState<Record<number, boolean>>({});
  const [bouncingAnimal, setBouncingAnimal] = useState<string | null>(null);

  const [songId, setSongId] = useState(SONGS[0].id);
  const [noteStep, setNoteStep] = useState(0);
  const songDoneLockRef = useRef(false);

  const currentSong = SONGS.find((s) => s.id === songId) ?? SONGS[0];
  const expectedNoteIndex =
    mode === 'guided' ? currentSong.notes[noteStep] ?? null : null;

  const getPromptKey = useCallback(() => {
    if (mode === 'animals') {
      return 'instructions/music_animals' as const;
    }
    if (mode === 'guided') {
      return 'instructions/music_follow' as const;
    }
    return 'instructions/music_xylophone' as const;
  }, [mode]);

  const speakPrompt = useCallback(() => {
    void audioEngine.playVoice(getPromptKey());
  }, [getPromptKey]);

  useEffect(() => {
    return audioEngine.scheduleAutoNarrate(getPromptKey(), 200);
  }, [mode, songId, getPromptKey]);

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

  const handlePressAnimal = (animalId: string, voiceKey: string) => {
    xylophoneSynth.playAnimalMotif(animalId, audioEngine.getSfxVolume());
    void audioEngine.playVoice(voiceKey);
    setBouncingAnimal(animalId);
    window.setTimeout(() => {
      setBouncingAnimal((curr) => (curr === animalId ? null : curr));
    }, 450);
  };

  const modeTabs = (
    <div className="flex items-center gap-1 rounded-2xl bg-white/90 p-1 shadow-xs">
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
          className={`rounded-xl px-2.5 py-1 text-xs font-extrabold whitespace-nowrap transition md:px-3.5 md:py-1.5 md:text-sm ${
            mode === tab.id
              ? 'bg-orange-500 text-white shadow-xs'
              : 'text-slate-700 hover:bg-orange-50'
          }`}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );

  return (
    <GameShell
      title="Đàn Nhạc"
      titleColorClass="text-orange-900"
      bgClassName="bg-gradient-to-br from-orange-50 via-amber-50 to-rose-50"
      totalStars={totalStars}
      centerSlot={modeTabs}
      progressText={
        mode === 'guided' ? `${noteStep}/${currentSong.notes.length}` : undefined
      }
      onRepeatPrompt={speakPrompt}
      onBackHome={onBackHome}
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={mode === 'animals' ? 'animals' : 'xylophone'}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.22 }}
          className="flex min-h-0 w-full flex-1 flex-col items-center justify-between"
        >
      {/* MODE 1 & MODE 3: 8-NOTE XYLOPHONE */}
      {(mode === 'xylophone' || mode === 'guided') && (
        <div className="flex min-h-0 w-full max-w-5xl flex-1 flex-col items-center justify-between gap-2">
          {mode === 'guided' ? (
            <div className="flex w-full shrink-0 items-center justify-start gap-1.5 overflow-x-auto px-1 py-0.5">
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
                    className={`flex shrink-0 items-center gap-1 rounded-xl border-2 px-2.5 py-1 text-xs font-extrabold whitespace-nowrap md:text-sm ${
                      active
                        ? 'border-orange-400 bg-orange-500 text-white shadow-xs'
                        : 'border-white bg-white/90 text-slate-700'
                    }`}
                  >
                    <Music className="h-3.5 w-3.5" />
                    {song.title}
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="shrink-0 rounded-full bg-white/90 px-4 py-1 text-xs font-extrabold text-orange-900 shadow-xs md:text-base">
              Chạm từng thanh đàn (hoặc chạm nhiều ngón) để tạo bản nhạc vui nhé!
            </p>
          )}

          <div className="flex min-h-0 w-full flex-1 items-end justify-center gap-1.5 pb-1 md:gap-3">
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
                      ? { scale: 0.94, y: 4 }
                      : isGuidedTarget
                        ? { scale: [1, 1.04, 1], y: [0, -4, 0] }
                        : { scale: 1, y: 0 }
                  }
                  transition={
                    isGuidedTarget && !isPressed
                      ? { duration: 0.75, repeat: Infinity, ease: 'easeInOut' }
                      : { duration: 0.1 }
                  }
                  className={`relative flex flex-1 flex-col items-center justify-between rounded-3xl border-4 py-2 text-white shadow-lg md:rounded-[2rem] md:py-4 ${key.barClass} ${
                    isGuidedTarget
                      ? 'ring-4 ring-amber-300 brightness-110'
                      : mode === 'guided'
                        ? 'opacity-80'
                        : ''
                  }`}
                >
                  <span className="h-3 w-3 rounded-full bg-white/80 shadow-inner md:h-4 md:w-4" />
                  {isGuidedTarget && (
                    <Sparkles className="h-5 w-5 animate-pulse text-white md:h-7 md:w-7" />
                  )}
                  <span className="text-base font-extrabold drop-shadow-xs md:text-2xl">
                    {key.label}
                  </span>
                  <span className="h-3 w-3 rounded-full bg-white/80 shadow-inner md:h-4 md:w-4" />
                </motion.button>
              );
            })}
          </div>
        </div>
      )}

      {/* MODE 2: ANIMAL ORCHESTRA (4 cols x 2 rows, zero overlap, 100% viewport fit) */}
      {mode === 'animals' && (
        <div className="grid min-h-0 w-full max-w-5xl flex-1 grid-cols-4 grid-rows-2 gap-2 p-2 md:gap-4">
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
                    ? { y: [0, -12, 0], rotate: [0, -6, 6, 0] }
                    : { y: 0, rotate: 0 }
                }
                transition={{ duration: 0.4 }}
                onPointerDown={(e) => {
                  e.preventDefault();
                  handlePressAnimal(animal.id, animal.voiceKey);
                }}
                style={{ touchAction: 'none' }}
                className={`flex min-h-0 h-full w-full flex-col items-center justify-between rounded-3xl border-4 p-2 shadow-md ${animal.bg}`}
              >
                {asset && (
                  <div className="flex aspect-square min-h-0 w-full max-w-[78%] flex-1 items-center justify-center p-1 sm:p-1.5">
                    <img
                      src={asset.imagePath}
                      alt={animal.label}
                      className="h-full w-full object-contain select-none pointer-events-none drop-shadow-sm"
                    />
                  </div>
                )}
                <span className="mt-0.5 w-full shrink-0 truncate text-center text-sm leading-tight font-bold text-slate-700 sm:text-base md:text-lg">
                  {animal.label}
                </span>
              </motion.button>
            );
          })}
        </div>
      )}
        </motion.div>
      </AnimatePresence>
    </GameShell>
  );
}
