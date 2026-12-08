import { motion } from 'framer-motion';
import { Home } from 'lucide-react';
import { audioEngine } from '../../core/audioEngine';

export interface BackHomeButtonProps {
  onClick: () => void;
  label?: string;
}

/**
 * Compact, high-contrast Home button anchored at top-left in all modules.
 */
export function BackHomeButton({ onClick, label = 'Về Nhà' }: BackHomeButtonProps) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.92 }}
      whileHover={{ scale: 1.03 }}
      onClick={() => {
        audioEngine.playSfx('sfx/click');
        audioEngine.stopVoice();
        onClick();
      }}
      aria-label={label}
      className="flex h-9 shrink-0 items-center gap-1.5 rounded-2xl border-2 border-white bg-amber-400 px-3 text-xs font-extrabold whitespace-nowrap text-amber-950 shadow-md active:shadow-sm md:h-11 md:gap-2 md:rounded-3xl md:px-4 md:text-base short:h-9 short:px-2.5 short:text-xs"
    >
      <Home className="h-4 w-4 stroke-[2.6] md:h-5 md:w-5 short:h-4 short:w-4" />
      <span>{label}</span>
    </motion.button>
  );
}
