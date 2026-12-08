import { motion } from 'framer-motion';
import { Star, Volume2 } from 'lucide-react';
import { audioEngine } from '../../core/audioEngine';
import type { Level } from '../../core/types';
import { BackHomeButton } from './BackHomeButton';
import { LevelSelector } from './LevelSelector';

export interface GameHeaderProps {
  title: string;
  titleColorClass?: string;
  level: Level;
  totalStars: number;
  onChangeLevel: (level: Level) => void;
  onRepeatPrompt?: () => void;
  onBackHome: () => void;
}

/**
 * Shared top bar for every learning module:
 * - Top-left: Big "Về Nhà" button
 * - Center: Module title + Level 1/2/3 selector
 * - Top-right: Large Speaker button (repeat question) + total stars badge
 */
export function GameHeader({
  title,
  titleColorClass = 'text-amber-900',
  level,
  totalStars,
  onChangeLevel,
  onRepeatPrompt,
  onBackHome,
}: GameHeaderProps) {
  return (
    <header className="relative z-10 flex shrink-0 flex-wrap items-center justify-between gap-2 px-3 pt-2.5 pb-1.5 sm:px-5 sm:pt-3">
      <BackHomeButton onClick={onBackHome} />

      <div className="flex flex-col items-center gap-1">
        <h1 className={`text-lg leading-none font-extrabold sm:text-2xl ${titleColorClass}`}>
          {title}
        </h1>
        <LevelSelector value={level} onChange={onChangeLevel} compact />
      </div>

      <div className="flex items-center gap-2">
        {onRepeatPrompt && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            whileHover={{ scale: 1.05 }}
            onClick={() => {
              audioEngine.playSfx('sfx/click');
              onRepeatPrompt();
            }}
            aria-label="Nghe lại câu hỏi"
            title="Nghe lại"
            className="flex h-12 w-12 items-center justify-center rounded-3xl border-4 border-white bg-sky-400 text-white shadow-lg hover:bg-sky-500 sm:h-14 sm:w-14"
          >
            <Volume2 className="h-7 w-7 stroke-[2.5] sm:h-8 sm:w-8" />
          </motion.button>
        )}

        <div className="flex items-center gap-1.5 rounded-3xl border-2 border-white bg-white/90 px-3 py-2 shadow-md sm:px-4">
          <Star className="h-5 w-5 fill-amber-400 text-amber-500" />
          <span className="text-base font-extrabold text-amber-900 sm:text-lg">
            {totalStars}
          </span>
        </div>
      </div>
    </header>
  );
}
