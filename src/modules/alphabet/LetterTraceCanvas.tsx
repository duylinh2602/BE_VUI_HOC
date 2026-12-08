import { Eraser } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { audioEngine } from '../../core/audioEngine';
import type { AlphabetItem, TracePoint } from '../../core/types';

export interface LetterTraceCanvasProps {
  letterItem: AlphabetItem;
  onCompleted: () => void;
}

const CANVAS_SIZE = 320;
const COMPLETION_THRESHOLD = 0.75;
const HIT_RADIUS_NORM = 13.5; // Generous ~43px touch tolerance for young children

function sampleWaypoints(
  strokes: ReadonlyArray<ReadonlyArray<TracePoint>>,
): TracePoint[] {
  const samples: TracePoint[] = [];
  for (const stroke of strokes) {
    for (let i = 0; i < stroke.length - 1; i += 1) {
      const [x1, y1] = stroke[i];
      const [x2, y2] = stroke[i + 1];
      const dist = Math.hypot(x2 - x1, y2 - y1);
      const steps = Math.max(4, Math.ceil(dist / 3));
      for (let s = 0; s <= steps; s += 1) {
        const t = s / steps;
        samples.push([x1 + (x2 - x1) * t, y1 + (y2 - y1) * t]);
      }
    }
    if (stroke.length === 1) {
      samples.push(stroke[0]);
    }
  }
  return samples;
}

function toPx(val: number): number {
  return (val / 100) * CANVAS_SIZE;
}

/**
 * Interactive HTML5 Canvas for preschool letter tracing with dotted path guides,
 * animated glowing guide dot, and forgiving 75% path-coverage completion.
 */
export function LetterTraceCanvas({ letterItem, onCompleted }: LetterTraceCanvasProps) {
  const guideCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<TracePoint | null>(null);
  const coveredRef = useRef<Set<number>>(new Set());
  const completedRef = useRef(false);

  const [coveragePct, setCoveragePct] = useState(0);

  const waypoints = useMemo(
    () => sampleWaypoints(letterItem.traceStrokes),
    [letterItem.traceStrokes],
  );

  const clearDrawing = useCallback(() => {
    const canvas = drawCanvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    }
    coveredRef.current = new Set();
    completedRef.current = false;
    lastPointRef.current = null;
    setCoveragePct(0);
  }, []);

  // Guide canvas animation (component remounts via key={letterItem.id} on letter change)

  // Animate guide layer with hollow stroke, directional dots & moving glowing orb
  useEffect(() => {
    const canvas = guideCanvasRef.current;
    if (!canvas) {
      return;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return;
    }

    let rafId = 0;
    const start = performance.now();

    const renderGuide = (now: number) => {
      ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

      // Soft hollow letter backdrop
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.25)';
      ctx.lineWidth = 34;
      for (const stroke of letterItem.traceStrokes) {
        if (stroke.length === 0) continue;
        ctx.beginPath();
        ctx.moveTo(toPx(stroke[0][0]), toPx(stroke[0][1]));
        for (let i = 1; i < stroke.length; i += 1) {
          ctx.lineTo(toPx(stroke[i][0]), toPx(stroke[i][1]));
        }
        ctx.stroke();
      }

      // Dashed center guide
      ctx.setLineDash([7, 9]);
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 4;
      for (const stroke of letterItem.traceStrokes) {
        if (stroke.length === 0) continue;
        ctx.beginPath();
        ctx.moveTo(toPx(stroke[0][0]), toPx(stroke[0][1]));
        for (let i = 1; i < stroke.length; i += 1) {
          ctx.lineTo(toPx(stroke[i][0]), toPx(stroke[i][1]));
        }
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Directional start dots for each stroke
      for (const stroke of letterItem.traceStrokes) {
        if (stroke.length === 0) continue;
        ctx.fillStyle = '#10b981';
        ctx.beginPath();
        ctx.arc(toPx(stroke[0][0]), toPx(stroke[0][1]), 7, 0, Math.PI * 2);
        ctx.fill();
      }

      // Animated glowing guide bead moving along sampled waypoints
      if (waypoints.length > 0 && !completedRef.current) {
        const elapsedSec = (now - start) / 1000;
        const idx = Math.floor((elapsedSec * 22) % waypoints.length);
        const [gx, gy] = waypoints[idx];
        const px = toPx(gx);
        const py = toPx(gy);

        const glow = ctx.createRadialGradient(px, py, 2, px, py, 16);
        glow.addColorStop(0, 'rgba(245, 158, 11, 0.95)');
        glow.addColorStop(0.5, 'rgba(251, 191, 36, 0.5)');
        glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(px, py, 16, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(px, py, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      rafId = requestAnimationFrame(renderGuide);
    };

    rafId = requestAnimationFrame(renderGuide);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [letterItem.traceStrokes, waypoints]);

  const getNormalizedPoint = (clientX: number, clientY: number): TracePoint => {
    const canvas = drawCanvasRef.current;
    if (!canvas) {
      return [0, 0];
    }
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * 100;
    const y = ((clientY - rect.top) / rect.height) * 100;
    return [x, y];
  };

  const markCoverageAt = (pt: TracePoint) => {
    if (completedRef.current || waypoints.length === 0) {
      return;
    }

    let changed = false;
    for (let i = 0; i < waypoints.length; i += 1) {
      if (coveredRef.current.has(i)) continue;
      const [wx, wy] = waypoints[i];
      if (Math.hypot(pt[0] - wx, pt[1] - wy) <= HIT_RADIUS_NORM) {
        coveredRef.current.add(i);
        changed = true;
      }
    }

    if (!changed) {
      return;
    }

    const ratio = coveredRef.current.size / waypoints.length;
    setCoveragePct(Math.min(100, Math.round((ratio / COMPLETION_THRESHOLD) * 100)));

    if (ratio >= COMPLETION_THRESHOLD && !completedRef.current) {
      completedRef.current = true;
      drawingRef.current = false;
      audioEngine.playSfx('sfx/correct');
      void audioEngine.playVoice(letterItem.audioKey);
      onCompleted();
    }
  };

  const drawSegment = (from: TracePoint, to: TracePoint) => {
    const ctx = drawCanvasRef.current?.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 24;
    ctx.beginPath();
    ctx.moveTo(toPx(from[0]), toPx(from[1]));
    ctx.lineTo(toPx(to[0]), toPx(to[1]));
    ctx.stroke();
    ctx.restore();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (completedRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const pt = getNormalizedPoint(e.clientX, e.clientY);
    lastPointRef.current = pt;
    drawSegment(pt, pt);
    markCoverageAt(pt);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || completedRef.current) return;
    const pt = getNormalizedPoint(e.clientX, e.clientY);
    const prev = lastPointRef.current ?? pt;
    drawSegment(prev, pt);
    lastPointRef.current = pt;
    markCoverageAt(pt);
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
    lastPointRef.current = null;
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative h-64 w-64 overflow-hidden rounded-[2rem] border-4 border-amber-300 bg-white shadow-xl sm:h-76 sm:w-76">
        <canvas
          ref={guideCanvasRef}
          width={CANVAS_SIZE}
          height={CANVAS_SIZE}
          className="pointer-events-none absolute inset-0 h-full w-full"
        />
        <canvas
          ref={drawCanvasRef}
          width={CANVAS_SIZE}
          height={CANVAS_SIZE}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{ touchAction: 'none' }}
          className="relative z-10 h-full w-full cursor-crosshair"
        />
      </div>

      <div className="flex w-64 items-center gap-3 sm:w-76">
        <div className="h-3.5 flex-1 overflow-hidden rounded-full bg-amber-100">
          <div
            className="h-full rounded-full bg-emerald-500 transition-all duration-150"
            style={{ width: `${coveragePct}%` }}
          />
        </div>
        <span className="min-w-12 text-right text-sm font-extrabold text-emerald-700">
          {coveragePct}%
        </span>
        <button
          type="button"
          onClick={() => {
            audioEngine.playSfx('sfx/click');
            clearDrawing();
          }}
          className="flex items-center gap-1 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-200"
        >
          <Eraser className="h-4 w-4" />
          Tô lại
        </button>
      </div>
    </div>
  );
}
