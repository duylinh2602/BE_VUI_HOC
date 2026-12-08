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
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHomeButton } from '../../components/ui/BackHomeButton';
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

type ColoringMode = 'fill' | 'draw';
type BrushTool = 'crayon' | 'rainbow' | 'eraser';

/**
 * Module 5: Coloring & Free Drawing ("Bé Tập Tô Màu"):
 * - Smart Tap-to-Fill with fast scanline flood-fill & outline protection
 * - Free drawing with 10 crayons, rainbow brush, eraser, 3 sizes, 15-step undo, & IndexedDB gallery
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
    } else {
      resetToBlankWhite();
    }
  }, [mode, templateId, loadTemplateToCanvas, resetToBlankWhite]);

  useEffect(() => {
    void audioEngine.playVoice('prompts/chon_mau');
  }, []);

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
    // Ignore simultaneous secondary fingers (palm rest / multi-touch guard)
    if (activePointerIdRef.current !== null) {
      return;
    }

    const pt = getCanvasPoint(e.clientX, e.clientY);

    if (mode === 'fill') {
      const ctx = canvasRef.current?.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;
      pushUndoSnapshot();
      const didFill = scanlineFloodFill(ctx, pt.x, pt.y, selectedColor);
      if (didFill) {
        audioEngine.playSfx('sfx/pop');
      } else {
        // Revert snapshot if fill did not modify any pixel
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
    if (mode !== 'draw' || activePointerIdRef.current !== e.pointerId) {
      return;
    }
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
    if (now - lastSavedAtRef.current < 1500) {
      return;
    }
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

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="relative flex h-full w-full flex-col overflow-hidden bg-gradient-to-br from-violet-50 via-pink-50 to-amber-50"
    >
      {/* Top Bar */}
      <header className="flex shrink-0 items-center justify-between gap-2 px-3 pt-2.5 pb-1.5 sm:px-5">
        <BackHomeButton onClick={onBackHome} />

        {/* Mode Switch */}
        <div className="flex items-center gap-2 rounded-3xl bg-white/90 p-1.5 shadow-sm">
          <button
            type="button"
            onClick={() => {
              audioEngine.playSfx('sfx/click');
              setMode('fill');
            }}
            className={`flex items-center gap-1.5 rounded-2xl px-3 py-1.5 text-sm font-extrabold sm:px-4 sm:text-base ${
              mode === 'fill'
                ? 'bg-violet-500 text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <PaintBucket className="h-4 w-4" />
            Tô màu thông minh
          </button>
          <button
            type="button"
            onClick={() => {
              audioEngine.playSfx('sfx/click');
              setMode('draw');
            }}
            className={`flex items-center gap-1.5 rounded-2xl px-3 py-1.5 text-sm font-extrabold sm:px-4 sm:text-base ${
              mode === 'draw'
                ? 'bg-pink-500 text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Pencil className="h-4 w-4" />
            Vẽ tự do
          </button>
        </div>

        {/* Actions: Gallery + Save + Stars */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleOpenGallery()}
            className="flex items-center gap-1.5 rounded-2xl border-2 border-white bg-white px-3 py-2 text-xs font-extrabold text-violet-800 shadow-sm hover:bg-violet-50 sm:text-sm"
          >
            <Images className="h-4 w-4" />
            <span className="hidden md:inline">Phòng tranh</span>
          </button>

          <button
            type="button"
            onClick={() => void handleSaveArtwork()}
            className="flex items-center gap-1.5 rounded-2xl border-2 border-white bg-emerald-500 px-3 py-2 text-xs font-extrabold text-white shadow-md hover:bg-emerald-600 sm:text-sm"
          >
            <Save className="h-4 w-4" />
            <span>Lưu ({totalStars} ★)</span>
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 px-3 pb-3 sm:grid-cols-12 sm:px-5 sm:pb-4">
        {/* Left Sidebar: Templates (Fill mode) or Tools/Sizes (Draw mode) */}
        <aside className="flex min-h-0 flex-row gap-2 overflow-x-auto rounded-3xl border-2 border-white bg-white/85 p-2.5 shadow-md sm:col-span-3 sm:flex-col sm:overflow-x-hidden sm:overflow-y-auto">
          {mode === 'fill' ? (
            <>
              <p className="hidden text-xs font-extrabold tracking-wide text-violet-800 uppercase sm:block">
                Chọn mẫu tranh (8 mẫu)
              </p>
              <div className="flex gap-2 sm:grid sm:grid-cols-2">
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
                      className={`flex shrink-0 flex-col items-center rounded-2xl border-2 p-2 text-center transition ${
                        active
                          ? 'border-violet-500 bg-violet-50 shadow-sm'
                          : 'border-slate-100 bg-white hover:border-violet-200'
                      }`}
                    >
                      <img
                        src={tpl.thumbnailPath}
                        alt={tpl.title}
                        className="h-12 w-16 object-contain sm:h-14"
                      />
                      <span className="mt-1 text-xs font-bold text-slate-700">
                        {tpl.title}
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="flex w-full flex-row items-center gap-3 sm:flex-col sm:items-stretch">
              <div>
                <p className="mb-1.5 text-xs font-extrabold text-pink-800 uppercase">
                  Công cụ
                </p>
                <div className="flex gap-1.5 sm:flex-col">
                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.playSfx('sfx/click');
                      setBrushTool('crayon');
                    }}
                    className={`flex items-center gap-2 rounded-2xl px-3 py-2 text-xs font-extrabold sm:text-sm ${
                      brushTool === 'crayon'
                        ? 'bg-pink-500 text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    <Palette className="h-4 w-4" />
                    Bút sáp màu
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.playSfx('sfx/click');
                      setBrushTool('rainbow');
                    }}
                    className={`flex items-center gap-2 rounded-2xl px-3 py-2 text-xs font-extrabold sm:text-sm ${
                      brushTool === 'rainbow'
                        ? 'bg-gradient-to-r from-rose-500 via-amber-400 to-sky-500 text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    <Sparkles className="h-4 w-4" />
                    Bút cầu vồng
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.playSfx('sfx/click');
                      setBrushTool('eraser');
                    }}
                    className={`flex items-center gap-2 rounded-2xl px-3 py-2 text-xs font-extrabold sm:text-sm ${
                      brushTool === 'eraser'
                        ? 'bg-slate-700 text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    <Eraser className="h-4 w-4" />
                    Cục tẩy
                  </button>
                </div>
              </div>

              <div>
                <p className="mb-1.5 text-xs font-extrabold text-pink-800 uppercase">
                  Cỡ nét (3 cỡ)
                </p>
                <div className="flex gap-1.5">
                  {BRUSH_SIZES.map((b) => (
                    <button
                      key={b.size}
                      type="button"
                      onClick={() => {
                        audioEngine.playSfx('sfx/click');
                        setBrushSize(b.size);
                      }}
                      className={`flex flex-1 flex-col items-center justify-center rounded-xl py-2 text-xs font-bold ${
                        brushSize === b.size
                          ? 'bg-amber-400 text-amber-950'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      <span
                        className="mb-1 rounded-full bg-current"
                        style={{
                          width: Math.max(6, b.size * 0.55),
                          height: Math.max(6, b.size * 0.55),
                        }}
                      />
                      {b.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Undo & Clear controls */}
          <div className="mt-auto flex gap-2 pt-2">
            <button
              type="button"
              disabled={undoCount === 0}
              onClick={handleUndo}
              className="flex flex-1 items-center justify-center gap-1 rounded-2xl bg-amber-100 py-2 text-xs font-extrabold text-amber-900 disabled:opacity-40 sm:text-sm"
            >
              <RotateCcw className="h-4 w-4" />
              Hoàn tác ({undoCount})
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="flex items-center justify-center gap-1 rounded-2xl bg-rose-100 px-3 py-2 text-xs font-extrabold text-rose-800 sm:text-sm"
            >
              <Trash2 className="h-4 w-4" />
              Xóa
            </button>
          </div>
        </aside>

        {/* Center Canvas + Bottom 10-Crayon Palette */}
        <div className="flex min-h-0 flex-col items-center justify-between gap-2 sm:col-span-9">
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
              className="max-h-full max-w-full rounded-[2rem] border-4 border-white bg-white shadow-xl"
            />

            {saveToast && (
              <div className="absolute top-3 rounded-2xl bg-emerald-500 px-4 py-2 text-sm font-extrabold text-white shadow-lg">
                Đã lưu vào Phòng Tranh Của Bé!
              </div>
            )}
          </div>

          {/* 10 Bright Crayon Palette */}
          <div className="flex shrink-0 flex-wrap items-center justify-center gap-2 rounded-3xl border-2 border-white bg-white/90 px-4 py-2 shadow-md">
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
                  animate={active ? { y: -6, scale: 1.15 } : { y: 0, scale: 1 }}
                  onClick={() => {
                    audioEngine.playSfx('sfx/click');
                    setSelectedColor(c.hex);
                    if (mode === 'draw') {
                      setBrushTool('crayon');
                    }
                  }}
                  style={{ backgroundColor: c.hex }}
                  className={`h-9 w-9 rounded-full border-4 shadow-sm sm:h-11 sm:w-11 ${
                    active ? 'border-slate-800 ring-2 ring-white' : 'border-white'
                  }`}
                />
              );
            })}
          </div>
        </div>
      </div>

      {/* Saved Artworks Gallery Modal ("Phòng Tranh Của Bé") */}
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
                <h2 className="text-xl font-extrabold text-violet-900 sm:text-2xl">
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
    </motion.div>
  );
}
