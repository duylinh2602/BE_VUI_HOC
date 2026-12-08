import { motion } from 'framer-motion';
import { HelpCircle } from 'lucide-react';
import type { ReactNode } from 'react';

export type NormalizedCardState =
  | 'default'
  | 'selected'
  | 'correct'
  | 'wrong'
  | 'hidden'
  | 'disabled';

export interface NormalizedItemCardProps {
  imagePath?: string;
  emoji?: string;
  label?: string;
  sublabel?: string;
  state?: NormalizedCardState;
  badge?: ReactNode;
  colorClass?: string;
  className?: string;
  disabled?: boolean;
  onClick?: () => void;
}

function resolveStateClass(
  state: NormalizedCardState,
  customColorClass?: string,
): string {
  if (state === 'correct') {
    return 'border-emerald-400 bg-emerald-50 ring-4 ring-emerald-300';
  }
  if (state === 'selected') {
    return 'border-amber-400 bg-amber-50 ring-4 ring-amber-300';
  }
  if (state === 'hidden') {
    return 'border-dashed border-amber-400 bg-amber-50';
  }
  if (state === 'disabled') {
    return `${customColorClass ?? 'border-white bg-white'} cursor-not-allowed opacity-45`;
  }
  if (customColorClass) {
    return customColorClass;
  }
  return 'border-white bg-white hover:border-sky-300';
}

/**
 * Unified Design System card for items, options, and tray slots across all modules.
 * Enforces an aspect-square breathing container and readable Vietnamese labels.
 */
export function NormalizedItemCard({
  imagePath,
  emoji,
  label,
  sublabel,
  state = 'default',
  badge,
  colorClass,
  className = '',
  disabled = false,
  onClick,
}: NormalizedItemCardProps) {
  const isInteractive = Boolean(onClick) && !disabled && state !== 'disabled';
  const stateCls = resolveStateClass(state, colorClass);

  const innerContent = (
    <>
      {state === 'hidden' ? (
        <div className="flex aspect-square min-h-0 w-full max-w-[78%] flex-1 items-center justify-center p-1.5 sm:p-2 md:p-2.5">
          <HelpCircle className="h-9 w-9 animate-bounce text-amber-500 sm:h-11 sm:w-11 md:h-14 md:w-14" />
        </div>
      ) : imagePath ? (
        <div className="flex aspect-square min-h-0 w-full max-w-[78%] flex-1 items-center justify-center p-1.5 sm:p-2 md:p-2.5">
          <img
            src={imagePath}
            alt={label ?? ''}
            className="h-full w-full object-contain select-none pointer-events-none drop-shadow-sm"
          />
        </div>
      ) : emoji ? (
        <div className="flex aspect-square min-h-0 w-full max-w-[78%] flex-1 items-center justify-center p-1.5 sm:p-2 md:p-2.5">
          <span className="text-3xl leading-none sm:text-4xl md:text-5xl">
            {emoji}
          </span>
        </div>
      ) : null}

      {label && (
        <span className="mt-0.5 w-full shrink-0 truncate text-center text-sm leading-tight font-bold text-slate-700 sm:text-base md:text-lg">
          {label}
        </span>
      )}

      {sublabel && (
        <span className="w-full shrink-0 truncate text-center text-xs font-semibold text-slate-500">
          {sublabel}
        </span>
      )}

      {badge}
    </>
  );

  const baseClass = `relative flex min-h-0 min-w-0 flex-col items-center justify-center rounded-3xl border-4 p-1.5 shadow-md transition sm:p-2 md:p-2.5 ${stateCls} ${className}`;

  if (onClick) {
    return (
      <motion.button
        type="button"
        disabled={disabled || state === 'disabled'}
        whileTap={isInteractive ? { scale: 0.94 } : undefined}
        animate={
          state === 'wrong' ? { x: [0, -10, 10, -8, 8, 0] } : { x: 0 }
        }
        transition={{ duration: 0.35 }}
        onClick={onClick}
        className={baseClass}
      >
        {innerContent}
      </motion.button>
    );
  }

  return (
    <motion.div
      animate={
        state === 'wrong' ? { x: [0, -10, 10, -8, 8, 0] } : { x: 0 }
      }
      transition={{ duration: 0.35 }}
      className={baseClass}
    >
      {innerContent}
    </motion.div>
  );
}
