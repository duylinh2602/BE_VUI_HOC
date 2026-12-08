import { motion } from 'framer-motion';
import { useState } from 'react';
import { audioEngine } from '../core/audioEngine';
import type { VoiceKey } from '../core/types';

export interface MascotGuideProps {
  message?: string;
  voiceKey?: VoiceKey;
  size?: 'sm' | 'md' | 'lg';
  interactive?: boolean;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'h-9 w-9 md:h-12 md:w-12 short:h-9 short:w-9',
  md: 'h-20 w-20 sm:h-24 sm:w-24',
  lg: 'h-28 w-28 sm:h-32 sm:w-32',
};

/**
 * Interactive Bear Mascot ("Gấu Con") with gentle idle bounce and tap-to-wave greeting.
 */
export function MascotGuide({
  message,
  voiceKey = 'prompts/chao_be',
  size = 'sm',
  interactive = true,
}: MascotGuideProps) {
  const [waving, setWaving] = useState(false);

  const handleTap = () => {
    if (!interactive) {
      return;
    }
    setWaving(true);
    audioEngine.playSfx('sfx/pop');
    void audioEngine.playVoice(voiceKey);
    window.setTimeout(() => setWaving(false), 900);
  };

  return (
    <motion.button
      type="button"
      onClick={handleTap}
      disabled={!interactive}
      aria-label="Chạm vào Gấu Con để nghe lời chào"
      whileTap={interactive ? { scale: 0.92 } : undefined}
      className="group flex items-center gap-2 rounded-2xl border-2 border-white/90 bg-white/85 px-2.5 py-1 shadow-md backdrop-blur-xs md:gap-3 md:rounded-3xl md:px-3"
    >
      <motion.div
        animate={
          waving
            ? { rotate: [0, -14, 14, -10, 10, 0], y: [0, -10, 0, -6, 0] }
            : { y: [0, -4, 0] }
        }
        transition={
          waving
            ? { duration: 0.85, ease: 'easeInOut' }
            : { duration: 2.6, repeat: Infinity, ease: 'easeInOut' }
        }
        className={`relative shrink-0 overflow-hidden rounded-2xl bg-amber-100/80 p-1 ${SIZE_CLASSES[size]}`}
      >
        <img
          src="/assets/mascot.png"
          alt="Gấu Con"
          className="h-full w-full object-contain"
        />
      </motion.div>

      {message && (
        <div className="pr-1 text-left">
          <p className="text-xs font-extrabold text-amber-900 md:text-base short:text-xs">{message}</p>
          {interactive && (
            <p className="hidden text-[11px] font-semibold text-amber-700/85 md:block short:hidden">
              Chạm Gấu Con nhé!
            </p>
          )}
        </div>
      )}
    </motion.button>
  );
}
