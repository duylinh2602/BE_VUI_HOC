import { motion } from 'framer-motion';
import { Star } from 'lucide-react';
import { audioEngine } from '../../core/audioEngine';
import type { Level } from '../../core/types';

export interface LevelSelectorProps {
  value: Level;
  onChange: (level: Level) => void;
  compact?: boolean;
}

const LEVELS: ReadonlyArray<{ level: Level; label: string; ageHint: string }> = [
  { level: 1, label: '1 Sao', ageHint: 'Dễ (3 tuổi)' },
  { level: 2, label: '2 Sao', ageHint: 'Vừa (4 tuổi)' },
  { level: 3, label: '3 Sao', ageHint: 'Thử thách (5 tuổi)' },
];

/**
 * Clear 1-star / 2-star / 3-star level selector for preschool modules.
 */
export function LevelSelector({ value, onChange, compact = false }: LevelSelectorProps) {
  return (
    <div
      role="group"
      aria-label="Chọn cấp độ"
      className="flex flex-wrap items-center justify-center gap-2 sm:gap-3"
    >
      {LEVELS.map((item) => {
        const active = value === item.level;
        return (
          <motion.button
            key={item.level}
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={() => {
              audioEngine.playSfx('sfx/click');
              onChange(item.level);
            }}
            className={`flex items-center gap-2 rounded-2xl border-2 transition-colors ${
              compact ? 'px-3 py-1.5 text-sm' : 'px-4 py-2.5 text-base'
            } font-bold shadow-sm ${
              active
                ? 'border-amber-500 bg-amber-400 text-amber-950'
                : 'border-white/80 bg-white/90 text-slate-700 hover:bg-amber-50'
            }`}
          >
            <span className="flex items-center gap-0.5">
              {Array.from({ length: item.level }).map((_, idx) => (
                <Star
                  key={idx}
                  className={`h-4 w-4 sm:h-5 sm:w-5 ${
                    active ? 'fill-white text-white' : 'fill-amber-400 text-amber-500'
                  }`}
                />
              ))}
            </span>
            <span>{item.label}</span>
            {!compact && (
              <span className="hidden text-xs font-semibold opacity-80 md:inline">
                • {item.ageHint}
              </span>
            )}
          </motion.button>
        );
      })}
    </div>
  );
}
