import { AnimatePresence, motion } from 'framer-motion';
import { Delete, Fingerprint, Lock, RefreshCw, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { audioEngine } from '../core/audioEngine';

export interface ParentGateModalProps {
  open: boolean;
  onClose: () => void;
  onUnlocked: () => void;
  subtitle?: string;
}

const HOLD_DURATION_MS = 3000;

function generateProblem(): { a: number; b: number; answer: number } {
  const a = Math.floor(Math.random() * 6) + 5; // 5..10
  const b = Math.floor(Math.random() * 6) + 4; // 4..9
  return { a, b, answer: a + b };
}

interface ParentGateDialogProps {
  onClose: () => void;
  onUnlocked: () => void;
  subtitle: string;
}

function ParentGateDialog({ onClose, onUnlocked, subtitle }: ParentGateDialogProps) {
  const [holdProgress, setHoldProgress] = useState(0);
  const [holding, setHolding] = useState(false);
  const [problem, setProblem] = useState(generateProblem);
  const [answerInput, setAnswerInput] = useState('');
  const [mathError, setMathError] = useState(false);

  const holdStartRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  const cancelHold = useCallback(() => {
    setHolding(false);
    holdStartRef.current = null;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setHoldProgress(0);
  }, []);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const startHold = () => {
    if (holding) {
      return;
    }
    audioEngine.playSfx('sfx/click');
    setHolding(true);
    holdStartRef.current = performance.now();

    const step = (now: number) => {
      if (holdStartRef.current === null) {
        return;
      }
      const elapsed = now - holdStartRef.current;
      const ratio = Math.min(1, elapsed / HOLD_DURATION_MS);
      setHoldProgress(ratio);

      if (ratio >= 1) {
        cancelHold();
        audioEngine.playSfx('sfx/correct');
        onUnlocked();
        return;
      }
      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
  };

  const handleDigit = (digit: string) => {
    audioEngine.playSfx('sfx/click');
    setMathError(false);
    setAnswerInput((prev) => (prev.length >= 3 ? prev : prev + digit));
  };

  const handleSubmitMath = () => {
    const parsed = Number.parseInt(answerInput, 10);
    if (parsed === problem.answer) {
      audioEngine.playSfx('sfx/correct');
      onUnlocked();
      return;
    }
    audioEngine.playSfx('sfx/gentle-try');
    setMathError(true);
    setAnswerInput('');
  };

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Xác nhận phụ huynh"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/75 p-2 backdrop-blur-xs md:p-4"
    >
      <motion.div
        initial={{ scale: 0.92, y: 12 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.92, opacity: 0 }}
        className="flex max-h-[94dvh] w-full max-w-2xl flex-col overflow-y-auto rounded-[2rem] border-4 border-slate-200 bg-white shadow-2xl"
      >
        <header className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-slate-800">
                Khu vực Phụ huynh
              </h2>
              <p className="text-xs font-semibold text-slate-500 sm:text-sm">
                {subtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Đóng"
            onClick={() => {
              audioEngine.playSfx('sfx/click');
              onClose();
            }}
            className="flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-200/70 text-slate-700 hover:bg-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="grid gap-5 p-6 sm:grid-cols-2">
          {/* Method 1: Continuous 3-second hold */}
          <div className="flex flex-col items-center justify-between rounded-3xl border-2 border-amber-200 bg-amber-50/70 p-5 text-center">
            <div>
              <span className="inline-block rounded-full bg-amber-200/80 px-3 py-1 text-xs font-bold text-amber-900">
                Cách 1: Nhấn giữ 3 giây
              </span>
              <p className="mt-2 text-sm font-semibold text-slate-600">
                Chạm và giữ liên tục đến khi vòng tròn đầy
              </p>
            </div>

            <button
              type="button"
              onPointerDown={startHold}
              onPointerUp={cancelHold}
              onPointerLeave={cancelHold}
              onPointerCancel={cancelHold}
              className="relative my-4 flex h-28 w-28 items-center justify-center rounded-full border-4 border-amber-300 bg-white text-amber-600 shadow-md active:scale-95"
            >
              <div
                className="absolute inset-1 rounded-full bg-amber-400/25 transition-none"
                style={{
                  clipPath: `inset(${Math.round((1 - holdProgress) * 100)}% 0 0 0)`,
                }}
              />
              <div className="relative flex flex-col items-center">
                <Fingerprint className="h-10 w-10" />
                <span className="mt-1 text-xs font-extrabold text-amber-900">
                  {holding ? `${Math.ceil((1 - holdProgress) * 3)}s` : 'Giữ 3s'}
                </span>
              </div>
            </button>

            <div className="h-2.5 w-full overflow-hidden rounded-full bg-amber-200/70">
              <div
                className="h-full bg-amber-500 transition-none"
                style={{ width: `${Math.round(holdProgress * 100)}%` }}
              />
            </div>
          </div>

          {/* Method 2: Arithmetic challenge */}
          <div className="flex flex-col justify-between rounded-3xl border-2 border-sky-200 bg-sky-50/70 p-4">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-sky-200/80 px-3 py-1 text-xs font-bold text-sky-900">
                Cách 2: Giải phép tính
              </span>
              <button
                type="button"
                aria-label="Đổi phép tính"
                onClick={() => {
                  audioEngine.playSfx('sfx/click');
                  setProblem(generateProblem());
                  setAnswerInput('');
                  setMathError(false);
                }}
                className="rounded-xl p-1.5 text-sky-700 hover:bg-sky-100"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
            </div>

            <div className="my-2 flex items-center justify-center gap-3 rounded-2xl bg-white py-2.5 shadow-xs">
              <span className="text-2xl font-extrabold text-slate-800">
                {problem.a} + {problem.b} =
              </span>
              <span
                className={`min-w-14 rounded-xl border-2 px-3 py-1 text-center text-2xl font-extrabold ${
                  mathError
                    ? 'border-rose-400 bg-rose-50 text-rose-600'
                    : 'border-sky-300 bg-sky-50 text-sky-800'
                }`}
              >
                {answerInput || '?'}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  onClick={() => handleDigit(digit)}
                  className="rounded-xl bg-white py-2 text-lg font-extrabold text-slate-800 shadow-xs active:bg-sky-100"
                >
                  {digit}
                </button>
              ))}
              <button
                type="button"
                aria-label="Xóa số"
                onClick={() => {
                  audioEngine.playSfx('sfx/click');
                  setAnswerInput((p) => p.slice(0, -1));
                }}
                className="flex items-center justify-center rounded-xl bg-slate-200 py-2 text-slate-700 active:bg-slate-300"
              >
                <Delete className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={handleSubmitMath}
                className="rounded-xl bg-sky-500 py-2 text-sm font-extrabold text-white shadow-xs active:bg-sky-600"
              >
                Vào
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

/**
 * Parental gate modal requiring either a continuous 3-second hold
 * or solving an arithmetic question so young children cannot enter accidentally.
 */
export function ParentGateModal({
  open,
  onClose,
  onUnlocked,
  subtitle = 'Dành riêng cho Ba Mẹ — giữ nút 3 giây hoặc trả lời phép tính',
}: ParentGateModalProps) {
  return (
    <AnimatePresence>
      {open && (
        <ParentGateDialog
          onClose={onClose}
          onUnlocked={onUnlocked}
          subtitle={subtitle}
        />
      )}
    </AnimatePresence>
  );
}
