import { motion } from 'framer-motion';
import { Gift, Settings, Star } from 'lucide-react';
import { useEffect } from 'react';
import { MascotGuide } from '../components/MascotGuide';
import { audioEngine } from '../core/audioEngine';
import type { ModuleId, ProgressState } from '../core/types';
import { LEARNING_MODULES } from '../data/modules';

export interface HomeScreenProps {
  progress: ProgressState;
  availableGiftBoxes?: number;
  onSelectModule: (moduleId: ModuleId) => void;
  onOpenStickerBox: () => void;
  onOpenParentGate: () => void;
}

/**
 * Single-viewport landscape home hub for "Bé Vui Học" (4x2 grid for 8 learning corners).
 */
export function HomeScreen({
  progress,
  availableGiftBoxes = 0,
  onSelectModule,
  onOpenStickerBox,
  onOpenParentGate,
}: HomeScreenProps) {
  useEffect(() => {
    return audioEngine.scheduleAutoNarrate('instructions/home_welcome', 200);
  }, []);

  return (
    <motion.main
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="relative flex h-[100dvh] w-full flex-col justify-between overflow-hidden bg-cover bg-center p-2.5 pl-[max(0.625rem,env(safe-area-inset-left))] pr-[max(0.625rem,env(safe-area-inset-right))] pt-[max(0.625rem,env(safe-area-inset-top))] pb-[max(0.625rem,env(safe-area-inset-bottom))] md:p-5"
      style={{ backgroundImage: "url('/assets/bg-home.png')" }}
    >
      <div className="pointer-events-none absolute inset-0 bg-amber-50/35" />

      {/* Top Navigation Bar */}
      <header className="relative z-10 flex h-12 shrink-0 items-center justify-between gap-2 md:h-16 short:h-12">
        <MascotGuide
          message="Bé Vui Học"
          voiceKey="instructions/home_welcome"
          size="sm"
        />

        <div className="flex items-center gap-2">
          <motion.button
            type="button"
            whileTap={{ scale: 0.93 }}
            animate={
              availableGiftBoxes > 0
                ? { scale: [1, 1.06, 1], rotate: [0, -3, 3, 0] }
                : undefined
            }
            transition={
              availableGiftBoxes > 0
                ? { duration: 1.4, repeat: Infinity, ease: 'easeInOut' }
                : undefined
            }
            onClick={() => {
              audioEngine.playSfx('sfx/pop');
              onOpenStickerBox();
            }}
            aria-label="Mở Hộp Quà & Bảng Sticker"
            className="relative flex h-10 items-center gap-1.5 rounded-2xl border-2 border-white bg-gradient-to-r from-amber-400 to-orange-400 px-3 text-amber-950 shadow-md md:h-12 md:rounded-3xl md:px-4 short:h-10"
          >
            <Gift className="h-5 w-5 text-white md:h-6 md:w-6" />
            <span className="hidden text-xs font-extrabold text-white sm:inline md:text-sm short:hidden">
              Sticker
            </span>
            <span className="flex items-center gap-0.5 rounded-xl bg-white/90 px-2 py-0.5 text-sm font-extrabold text-amber-800 md:text-base">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500 md:h-4 md:w-4" />
              {progress.totalStars}
            </span>
            {availableGiftBoxes > 0 && (
              <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-rose-500 px-1 text-[10px] font-extrabold text-white shadow-sm">
                +{availableGiftBoxes}
              </span>
            )}
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.93 }}
            onClick={() => {
              audioEngine.playSfx('sfx/click');
              onOpenParentGate();
            }}
            aria-label="Cài đặt Phụ huynh"
            className="flex h-10 items-center gap-1.5 rounded-2xl border-2 border-white/90 bg-white/90 px-3 text-slate-700 shadow-md backdrop-blur-xs hover:bg-white md:h-12 md:rounded-3xl md:px-4 short:h-10"
          >
            <Settings className="h-5 w-5 md:h-6 md:w-6" />
            <span className="hidden text-sm font-extrabold md:inline short:hidden">
              Phụ huynh
            </span>
          </motion.button>
        </div>
      </header>

      {/* Center: 8 Large Pastel Learning Cards (4x2 grid strictly fitting remaining height) */}
      <section
        aria-label="Danh sách trò chơi học tập"
        className="relative z-10 mt-2 grid min-h-0 flex-1 grid-cols-4 grid-rows-2 gap-2 md:mt-3 md:gap-4"
      >
        {LEARNING_MODULES.map((mod, index) => {
          const modStats = progress.modules[mod.id];

          return (
            <motion.button
              key={mod.id}
              type="button"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.03, duration: 0.2 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => {
                audioEngine.playSfx('sfx/pop');
                onSelectModule(mod.id);
              }}
              className={`group relative flex min-h-0 flex-col items-center justify-center rounded-3xl border-4 ${mod.borderClass} ${mod.cardBgClass} p-1.5 text-center shadow-md transition-shadow hover:shadow-xl md:rounded-[2rem] md:p-4`}
            >
              <div className="absolute top-1.5 right-1.5 flex items-center gap-0.5 rounded-full bg-white/90 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-700 shadow-2xs md:top-3 md:right-3 md:px-2 md:text-sm">
                <Star className="h-3 w-3 fill-amber-400 text-amber-500 md:h-4 md:w-4" />
                <span>{modStats.starsEarned}</span>
              </div>

              <div className="flex min-h-0 flex-1 items-center justify-center">
                <img
                  src={mod.previewImage}
                  alt={mod.title}
                  className="h-[min(16dvh,80px)] w-auto object-contain drop-shadow-sm transition-transform group-hover:scale-105"
                />
              </div>

              <h2
                className={`mt-1 line-clamp-2 w-full shrink-0 px-0.5 text-[11px] leading-tight font-extrabold sm:text-[13px] md:text-lg ${mod.textColorClass}`}
              >
                {mod.title}
              </h2>
            </motion.button>
          );
        })}
      </section>
    </motion.main>
  );
}
