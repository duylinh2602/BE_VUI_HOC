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
          className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-gradient-to-b from-slate-950 via-indigo-950 to-slate-900 p-6 text-center text-sky-100"
        >
          <motion.div
            animate={{ y: [0, -6, 0] }}
            transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
            className="mb-4 flex items-center gap-3 text-amber-200"
          >
            <Moon className="h-12 w-12 fill-amber-200/80" />
            <Stars className="h-10 w-10 text-sky-300" />
          </motion.div>

          <motion.div
            animate={{ scale: [1, 1.03, 1] }}
            transition={{ duration: 3.5, repeat: Infinity, ease: 'easeInOut' }}
            className="mb-5 h-36 w-36 rounded-[2.5rem] border-2 border-indigo-400/30 bg-indigo-900/40 p-3 shadow-2xl"
          >
            <img
              src="/assets/mascot.png"
              alt="Gấu Con đi ngủ"
              className="h-full w-full object-contain opacity-90 brightness-90"
            />
          </motion.div>

          <h2 className="text-3xl font-extrabold text-amber-100 sm:text-4xl">
            Gấu Con Đi Ngủ Rồi!
          </h2>
          <p className="mt-2 max-w-md text-base font-semibold text-indigo-200 sm:text-lg">
            Đã hết thời gian học hôm nay. Bé hãy cho mắt nghỉ ngơi nhé!
          </p>

          <button
            type="button"
            onClick={() => {
              audioEngine.playSfx('sfx/click');
              onRequestUnlock();
            }}
            className="mt-8 flex items-center gap-2 rounded-2xl border border-indigo-400/40 bg-indigo-900/60 px-5 py-3 text-sm font-bold text-indigo-100 hover:bg-indigo-800/70"
          >
            <LockOpen className="h-4 w-4" />
            Phụ huynh mở khóa
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
