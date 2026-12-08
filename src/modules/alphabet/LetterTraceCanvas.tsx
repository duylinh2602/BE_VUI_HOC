import { Eraser } from 'lucide-react';
import type { ReactNode } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { audioEngine } from '../../core/audioEngine';
import type { TraceableCharacter, TracePoint } from '../../core/types';
import {
  advanceTraceValidation,
  clientToNormalized,
  createTraceValidationState,
  type TraceValidationState,
} from './strokeValidator';

export interface LetterTraceCanvasProps {
  character: TraceableCharacter;
  onCompleted: () => void;
  /** Optional left-column content (character selector, preview, next button) */
  leftHeaderSlot?: ReactNode;
  leftFooterSlot?: ReactNode;
}

const COMPLETED_STROKE_COLOR = '#10b981';
const ACTIVE_DRAW_COLOR = '#f43f5e';

function drawPolyline(
  ctx: CanvasRenderingContext2D,
  points: ReadonlyArray<TracePoint>,
  size: number,
): void {
  if (points.length === 0) return;
  const toPx = (v: number) => (v / 100) * size;
  ctx.beginPath();
  ctx.moveTo(toPx(points[0][0]), toPx(points[0][1]));
  if (points.length === 1) {
    ctx.lineTo(toPx(points[0][0]) + 0.01, toPx(points[0][1]) + 0.01);
  } else {
    for (let i = 1; i < points.length; i += 1) {
      ctx.lineTo(toPx(points[i][0]), toPx(points[i][1]));
    }
  }
  ctx.stroke();
}

function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  from: TracePoint,
  to: TracePoint,
  size: number,
  color: string,
): void {
  const toPx = (v: number) => (v / 100) * size;
  const x1 = toPx(from[0]);
  const y1 = toPx(from[1]);
  const x2 = toPx(to[0]);
  const y2 = toPx(to[1]);
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const headLen = Math.max(8, size * 0.032);

  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(
    x2 - headLen * Math.cos(angle - Math.PI / 6),
    y2 - headLen * Math.sin(angle - Math.PI / 6),
  );
  ctx.lineTo(
    x2 - headLen * Math.cos(angle + Math.PI / 6),
    y2 - headLen * Math.sin(angle + Math.PI / 6),
  );
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * Responsive 2-column square DPR-aware Canvas implementing Sequential Stroke-by-Stroke
 * Checkpoint Validation (Guided Stroke Lock) for 29 letters + 10 digits.
 */
export function LetterTraceCanvas({
  character,
  onCompleted,
  leftHeaderSlot,
  leftFooterSlot,
}: LetterTraceCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const guideCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const canvasCssSizeRef = useRef(260);
  const activePointerIdRef = useRef<number | null>(null);
  const lastPointRef = useRef<TracePoint | null>(null);
  const activeUserTrailRef = useRef<TracePoint[]>([]);

  const validationRef = useRef<TraceValidationState>(
    createTraceValidationState(character.strokes),
  );

  const [progressPercent, setProgressPercent] = useState(0);
  const [activeStrokeIndex, setActiveStrokeIndex] = useState(0);
  const [completedAll, setCompletedAll] = useState(false);

  const redrawUserLayer = useCallback(() => {
    const canvas = drawCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    const size = canvasCssSizeRef.current;
    if (!canvas || !ctx || size <= 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const strokeWidth = Math.max(12, size * 0.075);

    ctx.strokeStyle = COMPLETED_STROKE_COLOR;
    ctx.lineWidth = strokeWidth;
    for (const stroke of validationRef.current.strokes) {
      if (stroke.completed) {
        drawPolyline(ctx, stroke.points, size);
      }
    }

    if (activeUserTrailRef.current.length > 0 && !validationRef.current.completedAll) {
      ctx.strokeStyle = ACTIVE_DRAW_COLOR;
      ctx.lineWidth = strokeWidth;
      drawPolyline(ctx, activeUserTrailRef.current, size);
    }
    ctx.restore();
  }, []);

  const clearAndReset = useCallback(() => {
    validationRef.current = createTraceValidationState(character.strokes);
    activePointerIdRef.current = null;
    lastPointRef.current = null;
    activeUserTrailRef.current = [];
    setProgressPercent(0);
    setActiveStrokeIndex(0);
    setCompletedAll(false);
    redrawUserLayer();
  }, [character.strokes, redrawUserLayer]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const updateCanvasResolution = () => {
      const rect = container.getBoundingClientRect();
      const cssSize = Math.max(120, Math.floor(Math.min(rect.width, rect.height)));
      canvasCssSizeRef.current = cssSize;
      const dpr = Math.min(window.devicePixelRatio || 1, 3);

      for (const canvas of [guideCanvasRef.current, drawCanvasRef.current]) {
        if (!canvas) continue;
        canvas.width = Math.round(cssSize * dpr);
        canvas.height = Math.round(cssSize * dpr);
        const ctx = canvas.getContext('2d');
        ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      redrawUserLayer();
    };

    updateCanvasResolution();
    const observer = new ResizeObserver(updateCanvasResolution);
    observer.observe(container);

    return () => {
      observer.disconnect();
    };
  }, [redrawUserLayer]);

  useEffect(() => {
    const canvas = guideCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const strokeStartAt = performance.now();

    const renderGuide = (now: number) => {
      const size = canvasCssSizeRef.current;
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      const state = validationRef.current;
      const toPx = (v: number) => (v / 100) * size;
      const trackWidth = Math.max(16, size * 0.105);

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      state.strokes.forEach((stroke, idx) => {
        if (idx <= state.activeStrokeIndex) return;
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.20)';
        ctx.lineWidth = trackWidth;
        drawPolyline(ctx, stroke.points, size);

        ctx.setLineDash([6, 8]);
        ctx.strokeStyle = 'rgba(100, 116, 139, 0.45)';
        ctx.lineWidth = Math.max(2, size * 0.01);
        drawPolyline(ctx, stroke.points, size);
        ctx.setLineDash([]);
      });

      const activeStroke = state.strokes[state.activeStrokeIndex];
      if (activeStroke && !state.completedAll) {
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.28)';
        ctx.lineWidth = trackWidth;
        drawPolyline(ctx, activeStroke.points, size);

        ctx.setLineDash([7, 9]);
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = Math.max(2.5, size * 0.012);
        drawPolyline(ctx, activeStroke.points, size);
        ctx.setLineDash([]);

        if (activeStroke.points.length >= 2) {
          const pts = activeStroke.points;
          drawArrowHead(
            ctx,
            pts[pts.length - 2],
            pts[pts.length - 1],
            size,
            '#d97706',
          );
        }

        if (activeStroke.checkpoints.length > 0) {
          const startCp = activeStroke.checkpoints[0];
          const sx = toPx(startCp.x);
          const sy = toPx(startCp.y);
          const pulse = 1 + 0.16 * Math.sin(now * 0.006);

          ctx.fillStyle = 'rgba(16, 185, 129, 0.25)';
          ctx.beginPath();
          ctx.arc(sx, sy, Math.max(10, size * 0.042) * pulse, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#10b981';
          ctx.beginPath();
          ctx.arc(sx, sy, Math.max(6, size * 0.025), 0, Math.PI * 2);
          ctx.fill();
        }

        const cps = activeStroke.checkpoints;
        if (cps.length > 0) {
          const elapsedSec = Math.max(0, (now - strokeStartAt) / 1000);
          const idx = Math.floor(elapsedSec * 12) % cps.length;
          const cp = cps[idx];
          if (cp) {
            const bx = toPx(cp.x);
            const by = toPx(cp.y);
            const glowR = Math.max(12, size * 0.05);

            const glow = ctx.createRadialGradient(bx, by, 2, bx, by, glowR);
            glow.addColorStop(0, 'rgba(245, 158, 11, 0.95)');
            glow.addColorStop(0.5, 'rgba(251, 191, 36, 0.45)');
            glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(bx, by, glowR, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(bx, by, Math.max(4, size * 0.017), 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      ctx.restore();
      rafId = requestAnimationFrame(renderGuide);
    };

    rafId = requestAnimationFrame(renderGuide);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [activeStrokeIndex, completedAll]);

  const processTraceSegment = (from: TracePoint, to: TracePoint) => {
    const result = advanceTraceValidation(validationRef.current, from, to);
    validationRef.current = result.nextState;
    setProgressPercent(result.nextState.progressPercent);

    if (result.strokeCompleted) {
      activeUserTrailRef.current = [];
      activePointerIdRef.current = null;
      lastPointRef.current = null;
      setActiveStrokeIndex(result.nextState.activeStrokeIndex);

      if (result.characterCompleted) {
        setCompletedAll(true);
        audioEngine.playSfx('sfx/correct');
        void audioEngine.playVoice(character.audioKey);
        onCompleted();
      } else {
        audioEngine.playSfx('sfx/pop');
      }
    }

    redrawUserLayer();
  };

  const getNormalizedFromEvent = (
    e: React.PointerEvent<HTMLCanvasElement>,
  ): TracePoint => {
    const rect = e.currentTarget.getBoundingClientRect();
    return clientToNormalized(e.clientX, e.clientY, rect);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (validationRef.current.completedAll || activePointerIdRef.current !== null) {
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    activePointerIdRef.current = e.pointerId;
    const pt = getNormalizedFromEvent(e);
    lastPointRef.current = pt;
    activeUserTrailRef.current.push(pt);
    processTraceSegment(pt, pt);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (
      activePointerIdRef.current !== e.pointerId ||
      validationRef.current.completedAll
    ) {
      return;
    }
    const pt = getNormalizedFromEvent(e);
    const prev = lastPointRef.current ?? pt;
    lastPointRef.current = pt;
    activeUserTrailRef.current.push(pt);
    processTraceSegment(prev, pt);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePointerIdRef.current === e.pointerId) {
      activePointerIdRef.current = null;
      lastPointRef.current = null;
      if (activeUserTrailRef.current.length > 0) {
        activeUserTrailRef.current = [];
        redrawUserLayer();
      }
    }
  };

  const totalStrokes = character.strokes.length;
  const displayStrokeNumber = Math.min(activeStrokeIndex + 1, totalStrokes);

  return (
    <div className="flex h-full min-h-0 w-full max-w-4xl items-center justify-center gap-3 md:gap-8">
      {/* Left column: character info, stroke progress, Tô lại & next buttons */}
      <div className="flex min-h-0 max-w-xs flex-1 flex-col items-center justify-center gap-2 text-center md:gap-3">
        {leftHeaderSlot}

        {/* Progress & Reset row sitting cleanly inside left column (zero bottom clipping) */}
        <div className="flex w-full items-center gap-2 rounded-2xl bg-white/90 px-3 py-1.5 shadow-xs">
          <span className="shrink-0 rounded-lg bg-amber-100 px-2 py-0.5 text-xs font-extrabold text-amber-900">
            {completedAll
              ? `Xong ${totalStrokes}/${totalStrokes}`
              : `Nét ${displayStrokeNumber}/${totalStrokes}`}
          </span>

          <div className="h-3 flex-1 overflow-hidden rounded-full bg-amber-100">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-150"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <span className="min-w-9 text-right text-xs font-extrabold text-emerald-700 md:text-sm">
            {progressPercent}%
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => {
              audioEngine.playSfx('sfx/click');
              clearAndReset();
            }}
            className="flex items-center gap-1 rounded-2xl bg-white px-3 py-1.5 text-xs font-extrabold text-slate-700 shadow-sm hover:bg-slate-50 md:px-4 md:py-2 md:text-sm"
          >
            <Eraser className="h-4 w-4" />
            Tô lại
          </button>

          {leftFooterSlot}
        </div>
      </div>

      {/* Right column: strictly square Canvas bounded by min(68dvh, 360px) */}
      <div
        ref={containerRef}
        className="relative aspect-square h-[min(68dvh,360px)] shrink-0 overflow-hidden rounded-[1.75rem] border-4 border-amber-300 bg-white shadow-xl md:rounded-[2rem]"
      >
        <canvas
          ref={guideCanvasRef}
          className="pointer-events-none absolute inset-0 h-full w-full"
        />
        <canvas
          ref={drawCanvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{ touchAction: 'none' }}
          className="relative z-10 h-full w-full cursor-crosshair"
        />
      </div>
    </div>
  );
}
