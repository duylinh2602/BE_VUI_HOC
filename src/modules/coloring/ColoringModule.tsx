import { AnimatePresence, motion } from 'framer-motion';
import {
  Eraser,
  Images,
  PaintBucket,
  Palette,
  Pencil,
  RotateCcw,
  Save,
  Sparkles,
  Sticker,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { GameShell } from '../../components/ui/GameShell';
import { audioEngine } from '../../core/audioEngine';
import { loadArtworks, saveArtwork } from '../../core/storage';
import type { ArtworkRecord } from '../../core/types';
import { COLORING_TEMPLATES } from '../../data/coloringTemplates';
import { scanlineFloodFill } from './floodFill';

export interface ColoringModuleProps {
  totalStars: number;
  onEarnStar: (stars?: number) => void;
  onBackHome: () => void;
}

const CANVAS_W = 800;
const CANVAS_H = 600;
const MAX_UNDO_STEPS = 15;

const CRAYON_COLORS: ReadonlyArray<{ hex: string; label: string }> = [
  { hex: '#ef4444', label: 'Đỏ' },
  { hex: '#f97316', label: 'Cam' },
  { hex: '#facc15', label: 'Vàng' },
  { hex: '#22c55e', label: 'Xanh lá' },
  { hex: '#06b6d4', label: 'Xanh ngọc' },
  { hex: '#3b82f6', label: 'Xanh dương' },
  { hex: '#8b5cf6', label: 'Tím' },
  { hex: '#ec4899', label: 'Hồng' },
  { hex: '#a16207', label: 'Nâu' },
  { hex: '#1e293b', label: 'Đen' },
];

const BRUSH_SIZES: ReadonlyArray<{ size: number; label: string }> = [
  { size: 8, label: 'Nhỏ' },
  { size: 16, label: 'Vừa' },
  { size: 28, label: 'To' },
];

type ColoringMode = 'fill' | 'draw' | 'sticker';
type BrushTool = 'crayon' | 'rainbow' | 'eraser';
type StickerKind = 'star' | 'heart' | 'flower' | 'butterfly';

const STICKER_LIST: ReadonlyArray<{ id: StickerKind; emoji: string; label: string }> = [
  { id: 'star', emoji: '⭐', label: 'Ngôi sao' },
  { id: 'heart', emoji: '💖', label: 'Trái tim' },
  { id: 'flower', emoji: '🌸', label: 'Bông hoa' },
  { id: 'butterfly', emoji: '🦋', label: 'Con bướm' },
];

function stampStickerOnCanvas(
  ctx: CanvasRenderingContext2D,
  sticker: StickerKind,
  x: number,
  y: number,
  scale = 1,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (sticker === 'star') {
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const r = i % 2 === 0 ? 34 : 15;
      const angle = (Math.PI / 5) * i - Math.PI / 2;
      const px = Math.cos(angle) * r;
      const py = Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = '#facc15';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#d97706';
    ctx.stroke();
  } else if (sticker === 'heart') {
    ctx.beginPath();
    ctx.moveTo(0, 28);
    ctx.bezierCurveTo(-36, 4, -36, -24, -15, -24);
    ctx.bezierCurveTo(-4, -24, 0, -12, 0, -10);
    ctx.bezierCurveTo(0, -12, 4, -24, 15, -24);
    ctx.bezierCurveTo(36, -24, 36, 4, 0, 28);
    ctx.closePath();
    ctx.fillStyle = '#ec4899';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#be185d';
    ctx.stroke();
  } else if (sticker === 'flower') {
    ctx.fillStyle = '#f472b6';
    ctx.strokeStyle = '#db2777';
    ctx.lineWidth = 3;
    for (let i = 0; i < 5; i += 1) {
      const angle = ((Math.PI * 2) / 5) * i;
      ctx.beginPath();
      ctx.arc(Math.cos(angle) * 18, Math.sin(angle) * 18, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fillStyle = '#facc15';
    ctx.fill();
    ctx.strokeStyle = '#ca8a04';
    ctx.stroke();
  } else {
    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 3;
    [
      [-16, -10, 16, 14],
      [16, -10, 16, 14],
      [-13, 12, 12, 11],
      [13, 12, 12, 11],
    ].forEach(([cx, cy, rx, ry]) => {
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
    ctx.beginPath();
    ctx.ellipse(0, 2, 5, 22, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#1e293b';
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Module 5: Coloring & Free Drawing ("Bé Tập Tô Màu"), single-viewport responsive.
 */
export function ColoringModule({
  totalStars,
  onEarnStar,
  onBackHome,
}: ColoringModuleProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const undoStackRef = useRef<ImageData[]>([]);
  const activePointerIdRef = useRef<number | null>(null);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const rainbowHueRef = useRef(0);
  const lastSavedAtRef = useRef(0);

  const [mode, setMode] = useState<ColoringMode>('fill');
  const [templateId, setTemplateId] = useState(COLORING_TEMPLATES[0].id);
  const [selectedColor, setSelectedColor] = useState(CRAYON_COLORS[0].hex);
  const [brushTool, setBrushTool] = useState<BrushTool>('crayon');
  const [brushSize, setBrushSize] = useState(16);
  const [activeSticker, setActiveSticker] = useState<StickerKind>('star');
  const prevCanvasModeRef = useRef<ColoringMode>('fill');
  const [undoCount, setUndoCount] = useState(0);
  const [saveToast, setSaveToast] = useState(false);

  const [galleryOpen, setGalleryOpen] = useState(false);
  const [artworks, setArtworks] = useState<ArtworkRecord[]>([]);

  const pushUndoSnapshot = useCallback(() => {
    const ctx = canvasRef.current?.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    const snapshot = ctx.getImageData(0, 0, CANVAS_W, CANVAS_H);
    const next = [...undoStackRef.current, snapshot];
    if (next.length > MAX_UNDO_STEPS) {
      next.shift();
    }
    undoStackRef.current = next;
    setUndoCount(next.length);
  }, []);

  const resetToBlankWhite = useCallback(() => {
    const ctx = canvasRef.current?.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    undoStackRef.current = [];
    setUndoCount(0);
  }, []);

  const loadTemplateToCanvas = useCallback((srcPath: string) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    if (!canvas || !ctx) return;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      const scale = Math.min(CANVAS_W / img.width, CANVAS_H / img.height);
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      const dx = (CANVAS_W - drawW) / 2;
      const dy = (CANVAS_H - drawH) / 2;
      ctx.drawImage(img, dx, dy, drawW, drawH);

      undoStackRef.current = [];
      setUndoCount(0);
    };
    img.src = srcPath;
  }, []);

  useEffect(() => {
    if (mode === 'fill') {
      const tpl =
        COLORING_TEMPLATES.find((t) => t.id === templateId) ??
        COLORING_TEMPLATES[0];
      loadTemplateToCanvas(tpl.svgPath);
    } else if (mode === 'draw' && prevCanvasModeRef.current !== 'sticker') {
      resetToBlankWhite();
    }
    prevCanvasModeRef.current = mode;
  }, [mode, templateId, loadTemplateToCanvas, resetToBlankWhite]);

  const speakGuide = useCallback(() => {
    void audioEngine.playVoice('instructions/coloring_guide');
  }, []);

  useEffect(() => {
    return audioEngine.scheduleAutoNarrate('instructions/coloring_guide', 200);
  }, [mode]);

  const getCanvasPoint = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((clientY - rect.top) / rect.height) * CANVAS_H,
    };
  };

  const drawBrushSegment = (
    from: { x: number; y: number },
    to: { x: number; y: number },
  ) => {
    const ctx = canvasRef.current?.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = brushSize;

    if (brushTool === 'eraser') {
      ctx.strokeStyle = '#ffffff';
    } else if (brushTool === 'rainbow') {
      rainbowHueRef.current = (rainbowHueRef.current + 6) % 360;
      ctx.strokeStyle = `hsl(${rainbowHueRef.current}, 92%, 56%)`;
    } else {
      ctx.strokeStyle = selectedColor;
    }

    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    ctx.restore();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePointerIdRef.current !== null) return;
    const pt = getCanvasPoint(e.clientX, e.clientY);

    if (mode === 'sticker') {
      const ctx = canvasRef.current?.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;
      pushUndoSnapshot();
      stampStickerOnCanvas(ctx, activeSticker, pt.x, pt.y, 1);
      audioEngine.playSfx('sfx/pop');
      return;
    }

    if (mode === 'fill') {
      const ctx = canvasRef.current?.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;
      pushUndoSnapshot();
      const didFill = scanlineFloodFill(ctx, pt.x, pt.y, selectedColor);
      if (didFill) {
        audioEngine.playSfx('sfx/pop');
      } else {
        undoStackRef.current.pop();
        setUndoCount(undoStackRef.current.length);
      }
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    activePointerIdRef.current = e.pointerId;
    pushUndoSnapshot();
    lastPointRef.current = pt;
    drawBrushSegment(pt, pt);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (mode !== 'draw' || activePointerIdRef.current !== e.pointerId) return;
    const pt = getCanvasPoint(e.clientX, e.clientY);
    const prev = lastPointRef.current ?? pt;
    drawBrushSegment(prev, pt);
    lastPointRef.current = pt;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePointerIdRef.current === e.pointerId) {
      activePointerIdRef.current = null;
      lastPointRef.current = null;
    }
  };

  const handleUndo = () => {
    const ctx = canvasRef.current?.getContext('2d', { willReadFrequently: true });
    const prev = undoStackRef.current.pop();
    if (!ctx || !prev) return;
    ctx.putImageData(prev, 0, 0);
    setUndoCount(undoStackRef.current.length);
    audioEngine.playSfx('sfx/click');
  };

  const handleClear = () => {
    audioEngine.playSfx('sfx/click');
    if (mode === 'fill') {
      const tpl =
        COLORING_TEMPLATES.find((t) => t.id === templateId) ??
        COLORING_TEMPLATES[0];
      loadTemplateToCanvas(tpl.svgPath);
    } else {
      pushUndoSnapshot();
      const ctx = canvasRef.current?.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      }
    }
  };

  const handleSaveArtwork = async () => {
    const now = Date.now();
    if (now - lastSavedAtRef.current < 1500) return;
    lastSavedAtRef.current = now;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    await saveArtwork({
      id: `art-${now}`,
      profileId: 'default-child',
      templateId: mode === 'fill' ? templateId : 'free-draw',
      dataUrl,
      updatedAt: now,
    });

    audioEngine.playSfx('sfx/correct');
    setSaveToast(true);
    window.setTimeout(() => setSaveToast(false), 1800);
    onEarnStar(1);
  };

  const handleOpenGallery = async () => {
    audioEngine.playSfx('sfx/click');
    const items = await loadArtworks();
    setArtworks([...items].sort((a, b) => b.updatedAt - a.updatedAt));
    setGalleryOpen(true);
  };

  const modeTabs = (
    <div className="flex items-center gap-1 rounded-2xl bg-white/90 p-1 shadow-xs">
      <button
        type="button"
        onClick={() => {
          audioEngine.playSfx('sfx/click');
          setMode('fill');
        }}
        className={`flex items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-extrabold whitespace-nowrap md:px-3.5 md:text-sm ${
          mode === 'fill'
            ? 'bg-violet-500 text-white'
            : 'text-slate-700 hover:bg-slate-100'
        }`}
      >
        <PaintBucket className="h-3.5 w-3.5" />
        Tô màu
      </button>
      <button
        type="button"
        onClick={() => {
          audioEngine.playSfx('sfx/click');
          setMode('draw');
        }}
        className={`flex items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-extrabold whitespace-nowrap md:px-3.5 md:text-sm ${
          mode === 'draw'
            ? 'bg-pink-500 text-white'
            : 'text-slate-700 hover:bg-slate-100'
        }`}
      >
        <Pencil className="h-3.5 w-3.5" />
        Vẽ tự do
      </button>
      <button
        type="button"
        onClick={() => {
          audioEngine.playSfx('sfx/click');
          setMode('sticker');
        }}
        className={`flex items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-extrabold whitespace-nowrap md:px-3.5 md:text-sm ${
          mode === 'sticker'
            ? 'bg-amber-500 text-white'
            : 'text-slate-700 hover:bg-slate-100'
        }`}
      >
        <Sticker className="h-3.5 w-3.5" />
        Tem dán
      </button>
    </div>
  );

  const rightControls = (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => void handleOpenGallery()}
        aria-label="Phòng tranh"
        className="flex h-9 items-center gap-1 rounded-2xl border-2 border-white bg-white px-2.5 text-xs font-extrabold text-violet-800 shadow-sm md:h-11 md:px-3 md:text-sm short:h-9"
      >
        <Images className="h-4 w-4" />
        <span className="hidden md:inline short:hidden">Phòng tranh</span>
      </button>
      <button
        type="button"
        onClick={() => void handleSaveArtwork()}
        className="flex h-9 items-center gap-1 rounded-2xl border-2 border-white bg-emerald-500 px-2.5 text-xs font-extrabold text-white shadow-sm md:h-11 md:px-3 md:text-sm short:h-9"
      >
        <Save className="h-4 w-4" />
        <span>Lưu</span>
      </button>
    </div>
  );

  return (
    <GameShell
      title="Tô Màu"
      titleColorClass="text-violet-900"
      bgClassName="bg-gradient-to-br from-violet-50 via-pink-50 to-amber-50"
      totalStars={totalStars}
      centerSlot={modeTabs}
      rightSlot={rightControls}
      onRepeatPrompt={speakGuide}
      onBackHome={onBackHome}
    >
      <div className="grid min-h-0 w-full max-w-6xl flex-1 grid-cols-12 gap-2">
        {/* Left Sidebar */}
        <aside className="col-span-3 flex min-h-0 flex-col justify-between gap-1.5 rounded-2xl border-2 border-white bg-white/85 p-2 shadow-sm">
          {mode === 'sticker' ? (
            <div className="flex min-h-0 flex-1 flex-col justify-center gap-2 overflow-y-auto">
              <p className="text-center text-xs font-extrabold text-amber-800">
                Chọn tem rồi chạm vào tranh!
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {STICKER_LIST.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      audioEngine.playSfx('sfx/click');
                      setActiveSticker(st.id);
                    }}
                    className={`flex flex-col items-center justify-center rounded-xl border-2 py-2 text-center ${
                      activeSticker === st.id
                        ? 'border-amber-500 bg-amber-50 shadow-2xs'
                        : 'border-slate-100 bg-white'
                    }`}
                  >
                    <span className="text-2xl leading-none">{st.emoji}</span>
                    <span className="mt-1 text-[10px] font-bold text-slate-700">
                      {st.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : mode === 'fill' ? (
            <div className="grid min-h-0 flex-1 grid-cols-2 gap-1.5 overflow-y-auto">
              {COLORING_TEMPLATES.map((tpl) => {
                const active = tpl.id === templateId;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      audioEngine.playSfx('sfx/click');
                      setTemplateId(tpl.id);
                    }}
                    className={`flex flex-col items-center justify-center rounded-xl border-2 p-1 text-center transition ${
                      active
                        ? 'border-violet-500 bg-violet-50 shadow-2xs'
                        : 'border-slate-100 bg-white'
                    }`}
                  >
                    <img
                      src={tpl.thumbnailPath}
                      alt={tpl.title}
                      className="h-9 w-12 object-contain md:h-12"
                    />
                    <span className="mt-0.5 truncate text-[10px] font-bold text-slate-700 md:text-xs">
                      {tpl.title}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col justify-center gap-1.5 overflow-y-auto">
              <div className="flex flex-col gap-1">
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playSfx('sfx/click');
                    setBrushTool('crayon');
                  }}
                  className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-extrabold ${
                    brushTool === 'crayon'
                      ? 'bg-pink-500 text-white'
                      : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  <Palette className="h-3.5 w-3.5" />
                  Bút sáp
                </button>
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playSfx('sfx/click');
                    setBrushTool('rainbow');
                  }}
                  className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-extrabold ${
                    brushTool === 'rainbow'
                      ? 'bg-gradient-to-r from-rose-500 via-amber-400 to-sky-500 text-white'
                      : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Cầu vồng
                </button>
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playSfx('sfx/click');
                    setBrushTool('eraser');
                  }}
                  className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-extrabold ${
                    brushTool === 'eraser'
                      ? 'bg-slate-700 text-white'
                      : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  <Eraser className="h-3.5 w-3.5" />
                  Tẩy
                </button>
              </div>

              <div className="flex gap-1">
                {BRUSH_SIZES.map((b) => (
                  <button
                    key={b.size}
                    type="button"
                    onClick={() => {
                      audioEngine.playSfx('sfx/click');
                      setBrushSize(b.size);
                    }}
                    className={`flex flex-1 flex-col items-center justify-center rounded-xl py-1 text-[10px] font-bold ${
                      brushSize === b.size
                        ? 'bg-amber-400 text-amber-950'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    <span
                      className="mb-0.5 rounded-full bg-current"
                      style={{
                        width: Math.max(5, b.size * 0.45),
                        height: Math.max(5, b.size * 0.45),
                      }}
                    />
                    {b.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex shrink-0 gap-1">
            <button
              type="button"
              disabled={undoCount === 0}
              onClick={handleUndo}
              className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-amber-100 py-1.5 text-[11px] font-extrabold text-amber-900 disabled:opacity-40 md:text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Hoàn tác ({undoCount})
            </button>
            <button
              type="button"
              onClick={handleClear}
              aria-label="Xóa bảng"
              className="flex items-center justify-center rounded-xl bg-rose-100 px-2.5 py-1.5 text-rose-800"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </aside>

        {/* Right Workspace: Canvas + 10-Crayon Palette */}
        <div className="col-span-9 flex min-h-0 flex-col items-center justify-between gap-1.5">
          <div className="relative flex min-h-0 w-full flex-1 items-center justify-center">
            <canvas
              ref={canvasRef}
              width={CANVAS_W}
              height={CANVAS_H}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              style={{ touchAction: 'none' }}
              className="max-h-full max-w-full rounded-2xl border-4 border-white bg-white shadow-lg md:rounded-3xl"
            />

            {saveToast && (
              <div className="absolute top-2 rounded-xl bg-emerald-500 px-3 py-1 text-xs font-extrabold text-white shadow-md md:text-sm">
                Đã lưu vào Phòng Tranh!
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center justify-center gap-1.5 rounded-2xl border-2 border-white bg-white/90 px-3 py-1.5 shadow-sm md:gap-2">
            {CRAYON_COLORS.map((c) => {
              const active =
                selectedColor === c.hex &&
                (mode === 'fill' || brushTool === 'crayon');
              return (
                <motion.button
                  key={c.hex}
                  type="button"
                  aria-label={`Màu ${c.label}`}
                  whileTap={{ scale: 0.9 }}
                  animate={active ? { y: -4, scale: 1.15 } : { y: 0, scale: 1 }}
                  onClick={() => {
                    audioEngine.playSfx('sfx/click');
                    setSelectedColor(c.hex);
                    if (mode === 'draw') setBrushTool('crayon');
                  }}
                  style={{ backgroundColor: c.hex }}
                  className={`h-7 w-7 rounded-full border-2 shadow-xs md:h-10 md:w-10 md:border-4 short:h-7 short:w-7 ${
                    active ? 'border-slate-800 ring-2 ring-white' : 'border-white'
                  }`}
                />
              );
            })}
          </div>
        </div>
      </div>

      {/* Saved Artworks Gallery Modal */}
      <AnimatePresence>
        {galleryOpen && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Phòng Tranh Của Bé"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          >
            <motion.div
              initial={{ scale: 0.92 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-[2rem] border-4 border-violet-200 bg-white shadow-2xl"
            >
              <header className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                <h2 className="text-xl font-extrabold text-violet-900">
                  Phòng Tranh Của Bé ({artworks.length} tranh)
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playSfx('sfx/click');
                    setGalleryOpen(false);
                  }}
                  className="flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-100 text-slate-700"
                >
                  <X className="h-5 w-5" />
                </button>
              </header>

              <div className="flex-1 overflow-y-auto p-5">
                {artworks.length === 0 ? (
                  <p className="py-12 text-center text-base font-bold text-slate-500">
                    Chưa có bức tranh nào. Bé hãy tô màu rồi bấm nút “Lưu” nhé!
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                    {artworks.map((art) => (
                      <div
                        key={art.id}
                        className="overflow-hidden rounded-3xl border-2 border-slate-100 bg-slate-50 p-2 shadow-sm"
                      >
                        <img
                          src={art.dataUrl}
                          alt="Tranh của bé"
                          className="aspect-4/3 w-full rounded-2xl bg-white object-contain"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </GameShell>
  );
}
