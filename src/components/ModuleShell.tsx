import { motion } from 'framer-motion';
import { Sparkles, Star } from 'lucide-react';
import { audioEngine } from '../core/audioEngine';
import type { Level, ModuleMeta } from '../core/types';
import { BackHomeButton } from './ui/BackHomeButton';
import { LevelSelector } from './ui/LevelSelector';

export interface ModuleShellProps {
  module: ModuleMeta;
  level: Level;
  totalStars: number;
  moduleStars: number;
  onChangeLevel: (level: Level) => void;
  onCompleteSampleRound: () => void;
  onBackHome: () => void;
}

/**
 * Shared landscape stage wrapper for all 6 learning modules with a prominent
 * top-left "Về Nhà" button and explicit 1★ / 2★ / 3★ level selector.
 */
export function ModuleShell({
  module,
  level,
  totalStars,
  moduleStars,
  onChangeLevel,
  onCompleteSampleRound,
  onBackHome,
}: ModuleShellProps) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.2 }}
      className="relative flex h-full w-full flex-col overflow-hidden bg-cover bg-center"
      style={{ backgroundImage: "url('/assets/bg-home.png')" }}
    >
      <div className="pointer-events-none absolute inset-0 bg-amber-50/60 backdrop-blur-[2px]" />

      {/* Top Bar: Big Back-Home button at top-left, Title + Stars */}
      <header className="relative z-10 flex shrink-0 items-center justify-between gap-3 px-4 pt-3 pb-2 sm:px-6 sm:pt-4">
        <BackHomeButton onClick={onBackHome} />

        <div className="flex flex-col items-center text-center">
          <h1 className={`text-xl font-extrabold sm:text-3xl ${module.textColorClass}`}>
            {module.title}
          </h1>
          <p className="hidden text-xs font-bold text-slate-600 sm:block">
            {module.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-3xl border-2 border-white bg-white/90 px-4 py-2 shadow-md">
          <Star className="h-5 w-5 fill-amber-400 text-amber-500" />
          <span className="text-lg font-extrabold text-amber-900">{totalStars}</span>
        </div>
      </header>

      {/* Center Stage: Explicit 1★ / 2★ / 3★ selector + Module ready frame */}
      <div className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-center gap-4 px-4 pb-5 sm:gap-6">
        <LevelSelector value={level} onChange={onChangeLevel} />

        <div
          className={`flex w-full max-w-2xl flex-col items-center justify-center rounded-[2rem] border-4 ${module.borderClass} ${module.cardBgClass} p-6 text-center shadow-xl sm:p-8`}
        >
          <motion.img
            src={module.previewImage}
            alt={module.title}
            animate={{ y: [0, -8, 0] }}
            transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut' }}
            className="h-24 w-24 object-contain sm:h-32 sm:w-32"
          />

          <h2 className={`mt-3 text-2xl font-extrabold sm:text-3xl ${module.textColorClass}`}>
            Cấp độ {level} Sao đã sẵn sàng!
          </h2>
          <p className="mt-1 max-w-md text-sm font-semibold text-slate-700 sm:text-base">
            Khung màn hình cho khu vực <strong>{module.title}</strong> (đã đạt {moduleStars} sao tại đây).
          </p>

          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={() => {
              audioEngine.playSfx('sfx/pop');
              onCompleteSampleRound();
            }}
            className="mt-5 flex items-center gap-2 rounded-3xl border-4 border-white bg-emerald-500 px-6 py-3 text-base font-extrabold text-white shadow-lg hover:bg-emerald-600 sm:text-lg"
          >
            <Sparkles className="h-5 w-5" />
            Thử nhận thưởng hoàn thành vòng (+1★)
          </motion.button>
        </div>
      </div>
    </motion.div>
  );
}
