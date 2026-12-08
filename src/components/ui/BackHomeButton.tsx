import { motion } from 'framer-motion';
import { Home } from 'lucide-react';
import { audioEngine } from '../../core/audioEngine';

export interface BackHomeButtonProps {
  onClick: () => void;
  label?: string;
}

/**
 * Large toddler-friendly Home button anchored in the top-left of every game screen.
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
      className="flex items-center gap-2 rounded-3xl border-4 border-white bg-amber-400 px-4 py-2.5 text-base font-extrabold text-amber-950 shadow-lg active:shadow-md sm:px-5 sm:py-3 sm:text-lg"
    >
      <Home className="h-6 w-6 stroke-[2.6] sm:h-7 sm:w-7" />
      <span>{label}</span>
    </motion.button>
  );
}
