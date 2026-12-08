import { motion } from 'framer-motion';
import { Star } from 'lucide-react';
import { audioEngine } from '../../core/audioEngine';
import type { Level } from '../../core/types';

export interface LevelSelectorProps {
  value: Level;
  onChange: (level: Level) => void;
  compact?: boolean;
}

const LEVELS: ReadonlyArray<{ level: Level; label: string }> = [
  { level: 1, label: '1' },
  { level: 2, label: '2' },
  { level: 3, label: '3' },
];

/**
 * Single-row 1★ / 2★ / 3★ level selector engineered to stay compact on 20:9 phones.
 */
export function LevelSelector({ value, onChange, compact = false }: LevelSelectorProps) {
  return (
    <div
      role="group"
      aria-label="Chọn cấp độ"
      className="flex shrink-0 items-center gap-1 rounded-2xl bg-white/80 p-1 shadow-xs md:gap-1.5"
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
            aria-label={`Cấp độ ${item.level} sao`}
            className={`flex items-center gap-0.5 rounded-xl font-extrabold whitespace-nowrap transition-colors ${
              compact
                ? 'h-7 px-2 text-xs md:h-9 md:px-3 md:text-sm short:h-7 short:px-2 short:text-xs'
                : 'h-9 px-3 text-sm md:h-10 md:px-4 md:text-base'
            } ${
              active
                ? 'bg-amber-400 text-amber-950 shadow-xs'
                : 'text-slate-700 hover:bg-amber-50'
            }`}
          >
            <span>{item.label}</span>
            <Star
              className={`h-3.5 w-3.5 md:h-4 md:w-4 ${
                active ? 'fill-white text-white' : 'fill-amber-400 text-amber-500'
              }`}
            />
          </motion.button>
        );
      })}
    </div>
  );
}
