import type { StrokePath, TracePoint } from '../../core/types';

export const DEFAULT_CHECKPOINT_SPACING = 5;
export const DEFAULT_TOLERANCE_PERCENT = 14;
export const STROKE_COMPLETION_RATIO = 0.85;
const MIN_CHECKPOINTS_PER_STROKE = 5;

export interface Checkpoint {
  readonly x: number;
  readonly y: number;
  visited: boolean;
}

export interface StrokeRuntime {
  readonly id: string;
  readonly points: ReadonlyArray<TracePoint>;
  readonly checkpoints: Checkpoint[];
  completed: boolean;
}

export interface TraceValidationState {
  readonly strokes: StrokeRuntime[];
  activeStrokeIndex: number;
  completedAll: boolean;
  progressPercent: number;
}

export interface TraceStepResult {
  nextState: TraceValidationState;
  strokeCompleted: boolean;
  characterCompleted: boolean;
}

/**
 * Resamples a polyline into evenly spaced checkpoints (~5 normalized units apart).
 * Guarantees at least 5 checkpoints so first-2 and last-2 anchor validation always applies.
 */
export function resampleStrokePoints(
  points: ReadonlyArray<TracePoint>,
  spacing = DEFAULT_CHECKPOINT_SPACING,
): Checkpoint[] {
  if (points.length === 0) {
    return [];
  }
  if (points.length === 1) {
    return Array.from({ length: MIN_CHECKPOINTS_PER_STROKE }, () => ({
      x: points[0][0],
      y: points[0][1],
      visited: false,
    }));
  }

  const cumulative: number[] = [0];
  let totalLength = 0;
  for (let i = 1; i < points.length; i += 1) {
    const segLen = Math.hypot(
      points[i][0] - points[i - 1][0],
      points[i][1] - points[i - 1][1],
    );
    totalLength += segLen;
    cumulative.push(totalLength);
  }

  if (totalLength === 0) {
    return Array.from({ length: MIN_CHECKPOINTS_PER_STROKE }, () => ({
      x: points[0][0],
      y: points[0][1],
      visited: false,
    }));
  }

  const count = Math.max(
    MIN_CHECKPOINTS_PER_STROKE,
    Math.round(totalLength / spacing) + 1,
  );
  const checkpoints: Checkpoint[] = [];

  for (let k = 0; k < count; k += 1) {
    const targetDist = (k / (count - 1)) * totalLength;
    let segIdx = 0;
    while (segIdx < cumulative.length - 2 && cumulative[segIdx + 1] < targetDist) {
      segIdx += 1;
    }

    const segStart = cumulative[segIdx];
    const segEnd = cumulative[segIdx + 1];
    const segSpan = segEnd - segStart;
    const t = segSpan > 0 ? (targetDist - segStart) / segSpan : 0;

    const [x1, y1] = points[segIdx];
    const [x2, y2] = points[segIdx + 1];
    checkpoints.push({
      x: x1 + (x2 - x1) * t,
      y: y1 + (y2 - y1) * t,
      visited: false,
    });
  }

  return checkpoints;
}

export function createTraceValidationState(
  strokePaths: ReadonlyArray<StrokePath>,
  spacing = DEFAULT_CHECKPOINT_SPACING,
): TraceValidationState {
  const strokes: StrokeRuntime[] = strokePaths.map((sp) => ({
    id: sp.id,
    points: sp.points,
    checkpoints: resampleStrokePoints(sp.points, spacing),
    completed: false,
  }));

  return {
    strokes,
    activeStrokeIndex: 0,
    completedAll: strokes.length === 0,
    progressPercent: strokes.length === 0 ? 100 : 0,
  };
}

export function computeOverallProgress(
  strokes: ReadonlyArray<StrokeRuntime>,
  completedAll: boolean,
): number {
  let total = 0;
  let visited = 0;

  for (const stroke of strokes) {
    total += stroke.checkpoints.length;
    if (stroke.completed) {
      visited += stroke.checkpoints.length;
    } else {
      for (const cp of stroke.checkpoints) {
        if (cp.visited) {
          visited += 1;
        }
      }
    }
  }

  if (total === 0) {
    return 0;
  }
  if (completedAll) {
    return 100;
  }

  const raw = Math.round((visited / total) * 100);
  return Math.min(99, raw);
}

function isStrokeComplete(checkpoints: ReadonlyArray<Checkpoint>): boolean {
  const len = checkpoints.length;
  if (len === 0) {
    return true;
  }

  // Must pass through both first 2 checkpoints AND last 2 checkpoints (direction & full span)
  const hasStartAnchor = checkpoints[0].visited && checkpoints[Math.min(1, len - 1)].visited;
  const hasEndAnchor =
    checkpoints[Math.max(0, len - 2)].visited && checkpoints[len - 1].visited;

  if (!hasStartAnchor || !hasEndAnchor) {
    return false;
  }

  let visitedCount = 0;
  for (const cp of checkpoints) {
    if (cp.visited) {
      visitedCount += 1;
    }
  }

  return visitedCount / len >= STROKE_COMPLETION_RATIO;
}

/**
 * Advances validation ONLY for `state.activeStrokeIndex` along pointer segment `[from, to]`.
 * Never marks checkpoints of inactive strokes.
 */
export function advanceTraceValidation(
  state: TraceValidationState,
  from: TracePoint,
  to: TracePoint,
  tolerance = DEFAULT_TOLERANCE_PERCENT,
): TraceStepResult {
  if (state.completedAll || state.activeStrokeIndex >= state.strokes.length) {
    return {
      nextState: state,
      strokeCompleted: false,
      characterCompleted: false,
    };
  }

  const activeStroke = state.strokes[state.activeStrokeIndex];
  const segLen = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const sampleSteps = Math.max(1, Math.ceil(segLen / 2));

  let anyVisitedChanged = false;
  for (let s = 0; s <= sampleSteps; s += 1) {
    const t = s / sampleSteps;
    const px = from[0] + (to[0] - from[0]) * t;
    const py = from[1] + (to[1] - from[1]) * t;

    for (const cp of activeStroke.checkpoints) {
      if (cp.visited) continue;
      if (Math.hypot(px - cp.x, py - cp.y) <= tolerance) {
        cp.visited = true;
        anyVisitedChanged = true;
      }
    }
  }

  if (!anyVisitedChanged) {
    return {
      nextState: state,
      strokeCompleted: false,
      characterCompleted: false,
    };
  }

  let strokeCompleted = false;
  let nextActiveIndex = state.activeStrokeIndex;
  let completedAll = false;

  if (isStrokeComplete(activeStroke.checkpoints)) {
    strokeCompleted = true;
    activeStroke.completed = true;
    for (const cp of activeStroke.checkpoints) {
      cp.visited = true;
    }
    nextActiveIndex += 1;
    completedAll = nextActiveIndex >= state.strokes.length;
  }

  const progressPercent = computeOverallProgress(state.strokes, completedAll);
  return {
    nextState: {
      strokes: state.strokes,
      activeStrokeIndex: nextActiveIndex,
      completedAll,
      progressPercent,
    },
    strokeCompleted,
    characterCompleted: completedAll,
  };
}

/**
 * Maps DOM PointerEvent client coordinates onto normalized 0..100 square canvas coordinates.
 */
export function clientToNormalized(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
): TracePoint {
  if (rect.width <= 0 || rect.height <= 0) {
    return [0, 0];
  }
  const nx = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
  const ny = Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100));
  return [nx, ny];
}
