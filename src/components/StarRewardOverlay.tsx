import { AnimatePresence, motion } from 'framer-motion';
import { Sparkles, Star, Trophy } from 'lucide-react';
import { useEffect } from 'react';
import { audioEngine } from '../core/audioEngine';

export interface StarRewardOverlayProps {
  visible: boolean;
  starsEarned?: number;
  title?: string;
  onDismiss: () => void;
}

const FIREWORK_BURSTS = [
  { x: -160, y: -110, color: 'bg-rose-400', delay: 0.05 },
  { x: 165, y: -105, color: 'bg-sky-400', delay: 0.1 },
  { x: -195, y: 25, color: 'bg-emerald-400', delay: 0.15 },
  { x: 195, y: 30, color: 'bg-amber-400', delay: 0.12 },
  { x: -110, y: -155, color: 'bg-violet-400', delay: 0.18 },
  { x: 110, y: -150, color: 'bg-orange-400', delay: 0.2 },
  { x: -140, y: 120, color: 'bg-pink-400', delay: 0.22 },
  { x: 145, y: 120, color: 'bg-teal-400', delay: 0.24 },
];

/**
 * Full-screen celebratory overlay with fireworks, flying stars into treasure chest,
 * cheering Bear Mascot, and Northern Vietnamese praise voiceover.
 */
export function StarRewardOverlay({
  visible,
  starsEarned = 1,
  title = 'Hoan hô bé yêu!',
  onDismiss,
}: StarRewardOverlayProps) {
  useEffect(() => {
    if (!visible) {
      return;
    }

    audioEngine.playSfx('sfx/celebrate');
    const timer = window.setTimeout(() => {
      void audioEngine.playRandomPraise();
    }, 350);

    return () => {
      window.clearTimeout(timer);
    };
  }, [visible]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Phần thưởng ngôi sao"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-amber-950/45 p-4 backdrop-blur-xs"
        >
          <div className="relative flex w-full max-w-lg flex-col items-center rounded-[2.5rem] border-4 border-amber-300 bg-gradient-to-b from-amber-50 to-white px-8 py-7 text-center shadow-2xl">
            {/* Radial firework particles */}
            {FIREWORK_BURSTS.map((burst, idx) => (
              <motion.span
                key={idx}
                initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
                animate={{
                  x: burst.x,
                  y: burst.y,
                  scale: [0, 1.4, 0.7],
                  opacity: [0, 1, 0],
                }}
                transition={{
                  duration: 1.2,
                  delay: burst.delay,
                  repeat: Infinity,
                  repeatDelay: 0.6,
                }}
                className={`pointer-events-none absolute top-1/2 left-1/2 h-4 w-4 rounded-full ${burst.color}`}
              />
            ))}

            {/* Cheering Bear Mascot */}
            <motion.div
              animate={{ y: [0, -14, 0], rotate: [-4, 4, -4] }}
              transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
              className="relative mb-2 h-28 w-28 rounded-3xl bg-amber-100 p-2 shadow-md"
            >
              <img
                src="/assets/mascot.png"
                alt="Gấu Con khen ngợi"
                className="h-full w-full object-contain"
              />
              <Sparkles className="absolute -top-2 -right-2 h-7 w-7 text-amber-400" />
            </motion.div>

            <h2 className="text-3xl font-extrabold text-amber-800">{title}</h2>
            <p className="mt-1 text-base font-bold text-amber-600">
              Bé vừa nhận được +{starsEarned} ngôi sao lấp lánh!
            </p>

            {/* Flying stars into chest row */}
            <div className="my-5 flex items-center justify-center gap-4">
              {Array.from({ length: Math.min(3, Math.max(1, starsEarned)) }).map((_, i) => (
                <motion.div
                  key={i}
                  initial={{ y: -70, scale: 0.3, opacity: 0, rotate: -45 }}
                  animate={{ y: [0, -10, 0], scale: [1.3, 1], opacity: 1, rotate: 0 }}
                  transition={{ delay: 0.15 + i * 0.18, duration: 0.6 }}
                  className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 shadow-inner"
                >
                  <Star className="h-9 w-9 fill-amber-400 text-amber-500" />
                </motion.div>
              ))}

              <motion.div
                initial={{ scale: 0.85 }}
                animate={{ scale: [1, 1.12, 1] }}
                transition={{ delay: 0.45, duration: 0.5 }}
                className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-400 text-amber-950 shadow-md"
              >
                <Trophy className="h-9 w-9" />
              </motion.div>
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={() => {
                audioEngine.playSfx('sfx/click');
                onDismiss();
              }}
              className="w-full max-w-xs rounded-3xl border-4 border-white bg-emerald-500 py-3.5 text-xl font-extrabold text-white shadow-lg hover:bg-emerald-600"
            >
              Tiếp tục
            </motion.button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
