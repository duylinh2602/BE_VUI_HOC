import { AnimatePresence, motion } from 'framer-motion';
import { Gift, Lock, Sparkles, Star, Trash2, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { audioEngine } from '../../core/audioEngine';
import type { PlacedSticker, StickerBookState } from '../../core/storage';
import {
  COLLECTIBLE_STICKERS,
  STARS_PER_GIFT_BOX,
  type StickerMeta,
} from '../../data/stickers';

export interface StickerBookProps {
  open: boolean;
  totalStars: number;
  stickerState: StickerBookState;
  onUpdateStickerState: (next: StickerBookState) => void;
  onClose: () => void;
}

/**
 * Mystery Gift Box (unlocks every 5 stars, opens in 3 taps) + Free-Placement Sticker Board.
 * Fits single-viewport landscape phones (844x390) and tablets (1280x800).
 */
export function StickerBook({
  open,
  totalStars,
  stickerState,
  onUpdateStickerState,
  onClose,
}: StickerBookProps) {
  const [activeTab, setActiveTab] = useState<'box' | 'board'>('box');
  const [boxTaps, setBoxTaps] = useState(0);
  const [revealedSticker, setRevealedSticker] = useState<StickerMeta | null>(null);
  const [selectedTrayStickerId, setSelectedTrayStickerId] = useState<string | null>(
    null,
  );
  const boardRef = useRef<HTMLDivElement | null>(null);

  const earnedBoxes = Math.floor(totalStars / STARS_PER_GIFT_BOX);
  const availableBoxes = Math.max(0, earnedBoxes - stickerState.openedBoxes);
  const starsIntoNext = totalStars % STARS_PER_GIFT_BOX;
  const starsNeeded = STARS_PER_GIFT_BOX - starsIntoNext;

  const unlockedSet = new Set(stickerState.unlockedStickerIds);
  const activeTrayId =
    selectedTrayStickerId && unlockedSet.has(selectedTrayStickerId)
      ? selectedTrayStickerId
      : stickerState.unlockedStickerIds[0] ?? null;

  const handleTapMysteryBox = () => {
    if (availableBoxes <= 0 || revealedSticker) {
      audioEngine.playSfx('sfx/gentle-try');
      return;
    }

    const nextTap = boxTaps + 1;
    if (nextTap < 3) {
      setBoxTaps(nextTap);
      audioEngine.playSfx('sfx/pop');
      return;
    }

    // 3rd tap: open box & grant a sticker
    setBoxTaps(0);
    const lockedPool = COLLECTIBLE_STICKERS.filter((s) => !unlockedSet.has(s.id));
    const pool = lockedPool.length > 0 ? lockedPool : COLLECTIBLE_STICKERS;
    const reward = pool[Math.floor(Math.random() * pool.length)];

    const nextUnlocked = unlockedSet.has(reward.id)
      ? stickerState.unlockedStickerIds
      : [...stickerState.unlockedStickerIds, reward.id];

    const updatedState: StickerBookState = {
      ...stickerState,
      openedBoxes: stickerState.openedBoxes + 1,
      unlockedStickerIds: nextUnlocked,
    };
    onUpdateStickerState(updatedState);
    setRevealedSticker(reward);
    setSelectedTrayStickerId(reward.id);

    audioEngine.playSfx('sfx/celebrate');
    if (reward.voiceKey) {
      void audioEngine.playSequence([reward.voiceKey, 'praises/praise-01']);
    } else {
      void audioEngine.playRandomPraise();
    }
  };

  const handleBoardClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!activeTrayId || !boardRef.current) return;
    const rect = boardRef.current.getBoundingClientRect();
    const xPct = Math.min(92, Math.max(8, ((e.clientX - rect.left) / rect.width) * 100));
    const yPct = Math.min(88, Math.max(12, ((e.clientY - rect.top) / rect.height) * 100));

    const newItem: PlacedSticker = {
      uid: `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      stickerId: activeTrayId,
      xPct,
      yPct,
    };
    onUpdateStickerState({
      ...stickerState,
      placedStickers: [...stickerState.placedStickers, newItem],
    });
    audioEngine.playSfx('sfx/pop');
  };

  const handleRemovePlaced = (uid: string) => {
    audioEngine.playSfx('sfx/click');
    onUpdateStickerState({
      ...stickerState,
      placedStickers: stickerState.placedStickers.filter((p) => p.uid !== uid),
    });
  };

  const handleClearBoard = () => {
    audioEngine.playSfx('sfx/click');
    onUpdateStickerState({
      ...stickerState,
      placedStickers: [],
    });
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Hộp Quà & Bảng Sticker"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-2 backdrop-blur-xs md:p-4"
        >
          <motion.div
            initial={{ scale: 0.92, y: 12 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.92, opacity: 0 }}
            className="flex h-[min(94dvh,680px)] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border-4 border-amber-200 bg-amber-50 shadow-2xl"
          >
            {/* Single-row Header */}
            <header className="flex h-12 shrink-0 items-center justify-between border-b-2 border-amber-200/80 bg-white/90 px-3 md:h-14 md:px-5">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-400 text-amber-950 md:h-9 md:w-9">
                  <Gift className="h-5 w-5" />
                </div>
                <h2 className="text-sm font-extrabold text-amber-900 md:text-lg">
                  Hộp Quà Sticker
                </h2>
              </div>

              <div className="flex items-center gap-1 rounded-2xl bg-amber-100/80 p-1">
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playSfx('sfx/click');
                    setActiveTab('box');
                  }}
                  className={`rounded-xl px-2.5 py-1 text-xs font-extrabold md:px-3.5 md:text-sm ${
                    activeTab === 'box'
                      ? 'bg-amber-500 text-white shadow-2xs'
                      : 'text-amber-900'
                  }`}
                >
                  Mở Quà ({availableBoxes})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playSfx('sfx/click');
                    setActiveTab('board');
                  }}
                  className={`rounded-xl px-2.5 py-1 text-xs font-extrabold md:px-3.5 md:text-sm ${
                    activeTab === 'board'
                      ? 'bg-pink-500 text-white shadow-2xs'
                      : 'text-amber-900'
                  }`}
                >
                  Bảng Dán Của Bé ({stickerState.placedStickers.length})
                </button>
              </div>

              <div className="flex items-center gap-2">
                <span className="hidden items-center gap-1 rounded-xl bg-amber-100 px-2.5 py-1 text-xs font-extrabold text-amber-900 sm:flex">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                  {totalStars} sao
                </span>
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playSfx('sfx/click');
                    setRevealedSticker(null);
                    setBoxTaps(0);
                    onClose();
                  }}
                  aria-label="Đóng bảng sticker"
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 text-amber-900 hover:bg-amber-200 md:h-9 md:w-9"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </header>

            {/* Body */}
            {activeTab === 'box' ? (
              <div className="grid min-h-0 flex-1 grid-cols-12 gap-2.5 p-2.5 md:gap-4 md:p-4">
                {/* Left: Interactive 3-tap Mystery Box */}
                <div className="col-span-5 flex min-h-0 flex-col items-center justify-center gap-2 rounded-3xl border-4 border-white bg-gradient-to-b from-amber-100 to-orange-100 p-3 text-center shadow-inner">
                  {revealedSticker ? (
                    <motion.div
                      initial={{ scale: 0.4, rotate: -10 }}
                      animate={{ scale: 1, rotate: 0 }}
                      className="flex flex-col items-center gap-2"
                    >
                      <span className="rounded-full bg-emerald-500 px-3 py-0.5 text-xs font-extrabold text-white">
                        Chúc mừng bé nhận được!
                      </span>
                      <img
                        src={revealedSticker.imagePath}
                        alt={revealedSticker.label}
                        className="h-[min(26dvh,120px)] w-auto object-contain drop-shadow-md"
                      />
                      <p className="text-base font-extrabold text-amber-950 md:text-xl">
                        {revealedSticker.label}
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setRevealedSticker(null);
                            setActiveTab('board');
                          }}
                          className="rounded-2xl bg-pink-500 px-3 py-1.5 text-xs font-extrabold text-white shadow-sm md:text-sm"
                        >
                          Dán lên bảng ngay!
                        </button>
                        {availableBoxes > 0 && (
                          <button
                            type="button"
                            onClick={() => setRevealedSticker(null)}
                            className="rounded-2xl bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-amber-950 shadow-sm md:text-sm"
                          >
                            Mở tiếp ({availableBoxes})
                          </button>
                        )}
                      </div>
                    </motion.div>
                  ) : (
                    <>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.9 }}
                        animate={
                          boxTaps === 1
                            ? { rotate: [-6, 6, -4, 4, 0], scale: 1.06 }
                            : boxTaps === 2
                              ? { rotate: [-12, 12, -10, 10, 0], scale: 1.14 }
                              : availableBoxes > 0
                                ? { y: [0, -6, 0] }
                                : { y: 0 }
                        }
                        transition={{ duration: 0.45, repeat: availableBoxes > 0 && boxTaps === 0 ? Infinity : 0 }}
                        onClick={handleTapMysteryBox}
                        className={`flex h-28 w-28 flex-col items-center justify-center rounded-3xl border-4 border-white shadow-xl md:h-40 md:w-40 ${
                          availableBoxes > 0
                            ? 'bg-gradient-to-br from-rose-400 via-amber-400 to-orange-500 text-white'
                            : 'bg-slate-200 text-slate-400'
                        }`}
                      >
                        <Gift className="h-14 w-14 md:h-20 md:w-20" />
                      </motion.button>

                      {availableBoxes > 0 ? (
                        <p className="text-xs font-extrabold text-rose-700 md:text-base">
                          Chạm {3 - boxTaps} lần để mở hộp quà! ({availableBoxes} hộp sẵn sàng)
                        </p>
                      ) : (
                        <p className="text-xs font-extrabold text-slate-600 md:text-sm">
                          Đạt thêm {starsNeeded} sao nữa để nhận Hộp Quà Bí Ẩn! (Mỗi 5 ★ = 1 hộp)
                        </p>
                      )}
                    </>
                  )}
                </div>

                {/* Right: Collectible Sticker Album */}
                <div className="col-span-7 grid min-h-0 grid-cols-4 gap-2 overflow-y-auto rounded-3xl bg-white/80 p-2.5 md:gap-3">
                  {COLLECTIBLE_STICKERS.map((sticker) => {
                    const unlocked = unlockedSet.has(sticker.id);
                    return (
                      <button
                        key={sticker.id}
                        type="button"
                        onClick={() => {
                          if (unlocked) {
                            audioEngine.playSfx('sfx/pop');
                            if (sticker.voiceKey) {
                              void audioEngine.playVoice(sticker.voiceKey);
                            }
                            setSelectedTrayStickerId(sticker.id);
                          } else {
                            audioEngine.playSfx('sfx/gentle-try');
                          }
                        }}
                        className={`flex flex-col items-center justify-center rounded-2xl border-2 p-2 text-center ${
                          unlocked
                            ? 'border-amber-300 bg-white shadow-xs'
                            : 'border-slate-200 bg-slate-100/80 opacity-75'
                        }`}
                      >
                        <div className="relative flex h-12 w-12 items-center justify-center md:h-16 md:w-16">
                          <img
                            src={sticker.imagePath}
                            alt={sticker.label}
                            className={`h-full w-full object-contain ${
                              unlocked ? '' : 'brightness-50 grayscale opacity-40'
                            }`}
                          />
                          {!unlocked && (
                            <span className="absolute rounded-full bg-slate-700/80 p-1 text-white">
                              <Lock className="h-3.5 w-3.5" />
                            </span>
                          )}
                          {unlocked && (
                            <Sparkles className="absolute -top-1 -right-1 h-3.5 w-3.5 text-amber-400" />
                          )}
                        </div>
                        <span className="mt-1 truncate text-[10px] font-extrabold text-slate-700 md:text-xs">
                          {unlocked ? sticker.label : 'Chưa mở'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              /* TAB 2: STICKER BOARD */
              <div className="grid min-h-0 flex-1 grid-cols-12 gap-2.5 p-2.5 md:gap-4 md:p-4">
                {/* Left Tray of Unlocked Stickers */}
                <aside className="col-span-4 flex min-h-0 flex-col justify-between gap-2 rounded-2xl border-2 border-white bg-white/90 p-2">
                  <p className="shrink-0 text-center text-[11px] font-extrabold text-pink-800 md:text-xs">
                    {stickerState.unlockedStickerIds.length > 0
                      ? 'Chọn Sticker rồi chạm bảng bên cạnh để dán!'
                      : 'Hãy kiếm 5 sao và mở Hộp Quà để nhận Sticker nhé!'}
                  </p>

                  <div className="grid min-h-0 flex-1 grid-cols-2 gap-1.5 overflow-y-auto">
                    {COLLECTIBLE_STICKERS.filter((s) => unlockedSet.has(s.id)).map(
                      (s) => {
                        const selected = activeTrayId === s.id;
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => {
                              audioEngine.playSfx('sfx/click');
                              setSelectedTrayStickerId(s.id);
                            }}
                            className={`flex flex-col items-center justify-center rounded-xl border-2 p-1.5 ${
                              selected
                                ? 'border-pink-500 bg-pink-50 ring-2 ring-pink-300'
                                : 'border-slate-100 bg-white'
                            }`}
                          >
                            <img
                              src={s.imagePath}
                              alt={s.label}
                              className="h-10 w-10 object-contain md:h-12 md:w-12"
                            />
                            <span className="mt-0.5 truncate text-[10px] font-bold text-slate-700">
                              {s.label}
                            </span>
                          </button>
                        );
                      },
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={stickerState.placedStickers.length === 0}
                    onClick={handleClearBoard}
                    className="flex shrink-0 items-center justify-center gap-1 rounded-xl bg-rose-100 py-1.5 text-xs font-extrabold text-rose-700 disabled:opacity-40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Xóa bảng dán
                  </button>
                </aside>

                {/* Free Placement Scenic Board */}
                <div
                  ref={boardRef}
                  onClick={handleBoardClick}
                  className="relative col-span-8 min-h-0 cursor-crosshair overflow-hidden rounded-3xl border-4 border-white bg-gradient-to-b from-sky-200 via-sky-50 to-emerald-200 shadow-inner"
                >
                  <img
                    src="/assets/items/cau-vong.png"
                    alt="Nền cầu vồng"
                    className="pointer-events-none absolute top-2 right-4 h-16 w-auto opacity-35 md:h-24"
                  />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/4 bg-emerald-300/50" />

                  {stickerState.placedStickers.length === 0 && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4 text-center">
                      <span className="rounded-2xl bg-white/80 px-4 py-2 text-xs font-extrabold text-slate-600 md:text-base">
                        Chạm vào đây để dán Sticker yêu thích của bé! ✨
                      </span>
                    </div>
                  )}

                  {stickerState.placedStickers.map((placed) => {
                    const meta = COLLECTIBLE_STICKERS.find(
                      (s) => s.id === placed.stickerId,
                    );
                    if (!meta) return null;
                    return (
                      <motion.button
                        key={placed.uid}
                        type="button"
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        whileTap={{ scale: 0.9 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemovePlaced(placed.uid);
                        }}
                        title="Chạm để gỡ Sticker"
                        style={{
                          left: `${placed.xPct}%`,
                          top: `${placed.yPct}%`,
                          transform: 'translate(-50%, -50%)',
                        }}
                        className="group absolute z-10 p-1"
                      >
                        <img
                          src={meta.imagePath}
                          alt={meta.label}
                          className="h-12 w-12 object-contain drop-shadow-md md:h-16 md:w-16"
                        />
                      </motion.button>
                    );
                  })}
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
