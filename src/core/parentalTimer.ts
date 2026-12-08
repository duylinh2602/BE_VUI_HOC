import type { ParentalTimerState } from './types';

export type TimerLimitOption = 0 | 15 | 20 | 30;

export const TIMER_LIMIT_OPTIONS: ReadonlyArray<{
  minutes: TimerLimitOption;
  label: string;
}> = [
  { minutes: 15, label: '15 phút' },
  { minutes: 20, label: '20 phút' },
  { minutes: 30, label: '30 phút' },
  { minutes: 0, label: 'Tắt' },
];

export function normalizeTimerLimit(value: number): TimerLimitOption {
  if (value === 15 || value === 20 || value === 30 || value === 0) {
    return value;
  }
  return 20;
}

/**
 * Creates the initial parental screen-time timer state for a session.
 */
export function createParentalTimerState(
  limitMinutes: number,
  elapsedSecondsToday = 0,
): ParentalTimerState {
  const normalizedLimit = normalizeTimerLimit(limitMinutes);
  const limitSeconds = normalizedLimit * 60;
  return {
    limitMinutes: normalizedLimit,
    elapsedSecondsToday,
    isLocked: limitSeconds > 0 && elapsedSecondsToday >= limitSeconds,
    lastUpdatedAt: Date.now(),
  };
}

/**
 * Advances the elapsed timer by `deltaSeconds` and evaluates lock status.
 */
export function tickParentalTimer(
  state: ParentalTimerState,
  deltaSeconds: number,
): ParentalTimerState {
  const safeDelta = Math.max(0, deltaSeconds);
  const nextElapsed = state.elapsedSecondsToday + safeDelta;
  const limitSeconds = state.limitMinutes * 60;

  return {
    ...state,
    elapsedSecondsToday: nextElapsed,
    isLocked: limitSeconds > 0 && nextElapsed >= limitSeconds,
    lastUpdatedAt: Date.now(),
  };
}

/**
 * Returns remaining seconds before eye-protection lock, or null when timer is off.
 */
export function getRemainingSeconds(state: ParentalTimerState): number | null {
  if (state.limitMinutes <= 0) {
    return null;
  }
  return Math.max(0, state.limitMinutes * 60 - state.elapsedSecondsToday);
}

export function formatMinutesSeconds(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = Math.floor(totalSeconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
