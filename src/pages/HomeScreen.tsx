import { motion } from 'framer-motion';
import { Settings, Star } from 'lucide-react';
import { MascotGuide } from '../components/MascotGuide';
import { audioEngine } from '../core/audioEngine';
import type { ModuleId, ProgressState } from '../core/types';
import { LEARNING_MODULES } from '../data/modules';

export interface HomeScreenProps {
  progress: ProgressState;
  onSelectModule: (moduleId: ModuleId) => void;
  onOpenStickerBox: () => void;
  onOpenParentGate: () => void;
}

/**
 * Landscape tablet home hub for "Bé Vui Học" (800x480 to 2560x1600, zero scrollbars).
 */
export function HomeScreen({
  progress,
  onSelectModule,
  onOpenStickerBox,
  onOpenParentGate,
}: HomeScreenProps) {
  return (
    <motion.main
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-cover bg-center p-3 sm:p-5 lg:p-6"
      style={{ backgroundImage: "url('/assets/bg-home.png')" }}
    >
      {/* Subtle contrast overlay over background artwork */}
      <div className="pointer-events-none absolute inset-0 bg-amber-50/35" />

      {/* Top Navigation Bar */}
      <header className="relative z-10 flex shrink-0 items-center justify-between gap-3">
        {/* Top-left: Interactive Bear Mascot */}
        <MascotGuide message="Bé Vui Học" voiceKey="prompts/chao_be" size="sm" />

        {/* Top-right: Star Counter (opens Sticker Box) + Parent Settings */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          <motion.button
            type="button"
            whileTap={{ scale: 0.93 }}
            whileHover={{ scale: 1.03 }}
            onClick={() => {
              audioEngine.playSfx('sfx/pop');
              onOpenStickerBox();
            }}
            aria-label="Mở Hộp Quà Nhãn Dán"
            className="flex items-center gap-2 rounded-3xl border-2 border-white bg-amber-400 px-3.5 py-2 text-amber-950 shadow-lg sm:px-5 sm:py-2.5"
          >
            <Star className="h-6 w-6 fill-white text-white sm:h-7 sm:w-7" />
            <span className="text-lg font-extrabold sm:text-2xl">
              {progress.totalStars}
            </span>
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.93 }}
            onClick={() => {
              audioEngine.playSfx('sfx/click');
              onOpenParentGate();
            }}
            aria-label="Cài đặt Phụ huynh"
            className="flex items-center gap-2 rounded-3xl border-2 border-white/90 bg-white/90 px-3.5 py-2 text-slate-700 shadow-lg backdrop-blur-xs hover:bg-white sm:px-4 sm:py-2.5"
          >
            <Settings className="h-6 w-6 sm:h-7 sm:w-7" />
            <span className="hidden text-sm font-extrabold md:inline">
              Phụ huynh
            </span>
          </motion.button>
        </div>
      </header>

      {/* Center: 6 Large Pastel Learning Cards (3x2 landscape grid) */}
      <section
        aria-label="Danh sách trò chơi học tập"
        className="relative z-10 mt-2.5 grid min-h-0 flex-1 grid-cols-3 grid-rows-2 gap-2.5 sm:mt-4 sm:gap-4 lg:gap-6"
      >
        {LEARNING_MODULES.map((mod, index) => {
          const modStats = progress.modules[mod.id];

          return (
            <motion.button
              key={mod.id}
              type="button"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.04, duration: 0.25 }}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => {
                audioEngine.playSfx('sfx/pop');
                onSelectModule(mod.id);
              }}
              className={`group relative flex min-h-0 flex-col items-center justify-center rounded-3xl border-4 ${mod.borderClass} ${mod.cardBgClass} p-2 text-center shadow-lg transition-shadow hover:shadow-xl sm:rounded-[2rem] sm:p-4`}
            >
              {/* Module star count badge */}
              <div className="absolute top-2 right-2 flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-xs font-extrabold text-amber-700 shadow-2xs sm:top-3 sm:right-3 sm:px-2.5 sm:py-1 sm:text-sm">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500 sm:h-4 sm:w-4" />
                <span>{modStats.starsEarned}</span>
              </div>

              {/* 3D Illustration */}
              <div className="flex min-h-0 flex-1 items-center justify-center">
                <img
                  src={mod.previewImage}
                  alt={mod.title}
                  className="h-12 w-12 object-contain drop-shadow-sm transition-transform group-hover:scale-105 sm:h-20 sm:w-20 lg:h-24 lg:w-24"
                />
              </div>

              {/* Vietnamese Title */}
              <h2
                className={`mt-1 w-full truncate px-1 text-sm leading-tight font-extrabold sm:mt-2 sm:text-xl lg:text-2xl ${mod.textColorClass}`}
              >
                {mod.title}
              </h2>
              <p className="hidden truncate px-2 text-xs font-bold opacity-75 lg:mt-0.5 lg:block">
                Cấp {modStats.currentLevel} ★
              </p>
            </motion.button>
          );
        })}
      </section>
    </motion.main>
  );
}
