import { AnimatePresence, motion } from 'framer-motion';
import { LockOpen, Moon, Stars } from 'lucide-react';
import { useEffect } from 'react';
import { audioEngine } from '../core/audioEngine';

export interface SleepLockOverlayProps {
  visible: boolean;
  onRequestUnlock: () => void;
}

/**
 * Soothing night-mode screen shown when the parental eye-protection timer expires.
 */
export function SleepLockOverlay({ visible, onRequestUnlock }: SleepLockOverlayProps) {
  useEffect(() => {
    if (!visible) {
      return;
    }
    void audioEngine.playVoice('prompts/nghi_mat');
  }, [visible]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Gấu Con Đi Ngủ"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-40 flex flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-slate-950 via-indigo-950 to-slate-900 p-4 text-center text-sky-100 md:p-6 short:p-3"
        >
          <motion.div
            animate={{ y: [0, -6, 0] }}
            transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
            className="mb-3 flex items-center gap-3 text-amber-200 md:mb-4 short:mb-1.5"
          >
            <Moon className="h-9 w-9 fill-amber-200/80 md:h-12 md:w-12 short:h-7 short:w-7" />
            <Stars className="h-8 w-8 text-sky-300 md:h-10 md:w-10 short:h-6 short:w-6" />
          </motion.div>

          <motion.div
            animate={{ scale: [1, 1.03, 1] }}
            transition={{ duration: 3.5, repeat: Infinity, ease: 'easeInOut' }}
            className="mb-3 h-28 w-28 rounded-3xl border-2 border-indigo-400/30 bg-indigo-900/40 p-2 shadow-2xl md:mb-5 md:h-36 md:w-36 md:rounded-[2.5rem] md:p-3 short:mb-2 short:h-20 short:w-20 short:p-1.5"
          >
            <img
              src="/assets/mascot.png"
              alt="Gấu Con đi ngủ"
              className="h-full w-full object-contain opacity-90 brightness-90"
            />
          </motion.div>

          <h2 className="text-2xl font-extrabold text-amber-100 md:text-4xl short:text-2xl">
            Gấu Con Đi Ngủ Rồi!
          </h2>
          <p className="mt-1.5 max-w-md text-sm font-semibold text-indigo-200 md:mt-2 md:text-lg short:mt-1 short:text-xs">
            Đã hết thời gian học hôm nay. Bé hãy cho mắt nghỉ ngơi nhé!
          </p>

          <button
            type="button"
            onClick={() => {
              audioEngine.playSfx('sfx/click');
              onRequestUnlock();
            }}
            className="mt-4 flex items-center gap-2 rounded-2xl border border-indigo-400/40 bg-indigo-900/60 px-4 py-2 text-xs font-bold text-indigo-100 hover:bg-indigo-800/70 md:mt-8 md:px-5 md:py-3 md:text-sm short:mt-2.5 short:py-2"
          >
            <LockOpen className="h-4 w-4" />
            Phụ huynh mở khóa
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
