import { motion } from 'framer-motion';
import { Star, Volume2 } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import { audioEngine } from '../../core/audioEngine';
import type { Level } from '../../core/types';
import { BackHomeButton } from './BackHomeButton';
import { LevelSelector } from './LevelSelector';

export interface GameShellProps {
  title: string;
  titleColorClass?: string;
  bgClassName?: string;
  totalStars: number;
  onBackHome: () => void;
  /** Standard level selector (when centerSlot is omitted) */
  level?: Level;
  onChangeLevel?: (level: Level) => void;
  /** Custom single-row center controls (e.g. Music mode tabs / Coloring mode tabs) */
  centerSlot?: ReactNode;
  /** Optional compact progress pill like "1/3" */
  progressText?: string;
  /** Repeat-question / instruction speaker callback */
  onRepeatPrompt?: () => void;
  /** Optional extra right-side controls */
  rightSlot?: ReactNode;
  children: ReactNode;
}

/**
 * Single-viewport responsive wrapper for every game module:
 * - Strict 100dvh overflow-hidden flex-col with Android safe-area insets
 * - Single-row compact Header with animated Speaker button while Gấu Con speaks
 */
export function GameShell({
  title,
  titleColorClass = 'text-amber-900',
  bgClassName = 'bg-amber-50',
  totalStars,
  onBackHome,
  level,
  onChangeLevel,
  centerSlot,
  progressText,
  onRepeatPrompt,
  rightSlot,
  children,
}: GameShellProps) {
  const [isSpeaking, setIsSpeaking] = useState(() => audioEngine.isSpeaking());

  useEffect(() => {
    return audioEngine.subscribeSpeaking(setIsSpeaking);
  }, []);

  const handleBackHomeClick = () => {
    audioEngine.stopVoice();
    onBackHome();
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className={`flex h-[100dvh] w-full flex-col justify-between overflow-hidden pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] ${bgClassName}`}
    >
      {/* Single-row Header */}
      <header className="z-20 flex h-12 shrink-0 items-center justify-between gap-2 px-3 md:h-16 md:px-5 short:h-12">
        <div className="flex min-w-0 items-center gap-2">
          <BackHomeButton onClick={handleBackHomeClick} />
          <h1
            className={`hidden truncate text-base font-extrabold lg:block md:text-xl short:hidden ${titleColorClass}`}
          >
            {title}
          </h1>
        </div>

        <div className="flex min-w-0 flex-1 items-center justify-center overflow-hidden">
          {centerSlot ??
            (level !== undefined && onChangeLevel ? (
              <LevelSelector value={level} onChange={onChangeLevel} compact />
            ) : (
              <h1 className={`truncate text-sm font-extrabold md:text-xl ${titleColorClass}`}>
                {title}
              </h1>
            ))}
        </div>

        <div className="flex shrink-0 items-center gap-1.5 md:gap-2">
          {progressText && (
            <span className="rounded-xl bg-white/90 px-2.5 py-1 text-xs font-extrabold text-amber-800 shadow-xs md:px-3 md:py-1.5 md:text-sm">
              {progressText}
            </span>
          )}

          {rightSlot}

          {onRepeatPrompt && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              animate={isSpeaking ? { scale: [1, 1.09, 1] } : { scale: 1 }}
              transition={
                isSpeaking
                  ? { duration: 0.7, repeat: Infinity, ease: 'easeInOut' }
                  : { duration: 0.15 }
              }
              onClick={() => {
                audioEngine.playSfx('sfx/click');
                onRepeatPrompt();
              }}
              aria-label="Nghe lại câu hỏi"
              title="Nghe lại hướng dẫn"
              className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border-2 border-white text-white shadow-md md:h-11 md:w-11 md:rounded-3xl short:h-9 short:w-9 ${
                isSpeaking ? 'bg-sky-500 ring-4 ring-sky-300/70' : 'bg-sky-400 hover:bg-sky-500'
              }`}
            >
              {isSpeaking && (
                <motion.span
                  initial={{ scale: 0.9, opacity: 0.7 }}
                  animate={{ scale: 1.45, opacity: 0 }}
                  transition={{ duration: 0.9, repeat: Infinity, ease: 'easeOut' }}
                  className="pointer-events-none absolute inset-0 rounded-2xl border-2 border-sky-300 md:rounded-3xl"
                />
              )}
              <Volume2 className="h-5 w-5 stroke-[2.5] md:h-6 md:w-6 short:h-5 short:w-5" />
            </motion.button>
          )}

          <div className="flex h-9 shrink-0 items-center gap-1 rounded-2xl border-2 border-white bg-white/90 px-2.5 shadow-sm md:h-11 md:rounded-3xl md:px-3.5 short:h-9">
            <Star className="h-4 w-4 fill-amber-400 text-amber-500 md:h-5 md:w-5" />
            <span className="text-xs font-extrabold text-amber-900 md:text-base short:text-xs">
              {totalStars}
            </span>
          </div>
        </div>
      </header>

      <main className="flex min-h-0 flex-1 flex-col items-center justify-center gap-1.5 overflow-hidden px-3 pt-1.5 pb-2 md:px-6 md:py-3 short:py-1.5">
        {children}
      </main>
    </motion.div>
  );
}
