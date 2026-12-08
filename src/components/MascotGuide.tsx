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
  sm: 'h-14 w-14 sm:h-16 sm:w-16',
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
      className="group flex items-center gap-3 rounded-3xl border-2 border-white/90 bg-white/85 px-3 py-1.5 shadow-lg backdrop-blur-xs"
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
        <div className="pr-2 text-left">
          <p className="text-sm font-extrabold text-amber-900 sm:text-base">{message}</p>
          {interactive && (
            <p className="text-xs font-semibold text-amber-700/85">
              Chạm Gấu Con nhé!
            </p>
          )}
        </div>
      )}
    </motion.button>
  );
}
