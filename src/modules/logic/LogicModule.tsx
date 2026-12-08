import { motion } from 'framer-motion';
import { Check, HelpCircle } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHeader } from '../../components/ui/GameHeader';
import { audioEngine } from '../../core/audioEngine';
import {
  pickDistractors,
  pickNonRepeating,
  shuffleArray,
} from '../../core/gameUtils';
import type { Level } from '../../core/types';
import { ASSET_MANIFEST, type AssetManifestEntry } from '../../data/assetManifest';
import {
  CLASSIFICATION_GROUPS,
  PATTERN_ITEM_POOL,
  SHADOW_MATCH_POOL,
  type ClassificationGroup,
} from '../../data/logicLevels';

export interface LogicModuleProps {
  level: Level;
  totalStars: number;
  onChangeLevel: (level: Level) => void;
  onEarnStar: (stars?: number) => void;
  onBackHome: () => void;
}

const SNAP_THRESHOLD_PX = 60;

interface ShadowRound {
  signature: string;
  targets: AssetManifestEntry[];
  pieces: AssetManifestEntry[];
}

interface OddOneOutRound {
  signature: string;
  items: AssetManifestEntry[];
  oddId: string;
  groupLabel: string;
}

interface SortRound {
  signature: string;
  leftGroup: ClassificationGroup;
  rightGroup: ClassificationGroup;
  cards: Array<{ entry: AssetManifestEntry; bucket: 'left' | 'right' }>;
}

interface PatternRound {
  signature: string;
  sequence: AssetManifestEntry[];
  answer: AssetManifestEntry;
  options: AssetManifestEntry[];
}

function resolveEntry(id: string): AssetManifestEntry {
  return ASSET_MANIFEST[id] ?? ASSET_MANIFEST['con-meo'];
}

function buildShadowRound(lastSig: string | null): ShadowRound {
  const anchor = pickNonRepeating(SHADOW_MATCH_POOL, lastSig, (id) => id);
  const others = pickDistractors(SHADOW_MATCH_POOL, anchor, 2, (id) => id);
  const targets = shuffleArray([anchor, ...others]).map(resolveEntry);
  const pieces = shuffleArray(targets);
  return { signature: anchor, targets, pieces };
}

function buildOddOneOutRound(lastSig: string | null): OddOneOutRound {
  const mainGroup = pickNonRepeating(CLASSIFICATION_GROUPS, lastSig, (g) => g.id);
  const otherGroups = CLASSIFICATION_GROUPS.filter((g) => g.id !== mainGroup.id);
  const oddGroup = otherGroups[Math.floor(Math.random() * otherGroups.length)];

  const mainThree = shuffleArray(mainGroup.itemIds).slice(0, 3);
  const oddId = shuffleArray(oddGroup.itemIds)[0];
  const items = shuffleArray([...mainThree, oddId]).map(resolveEntry);

  return {
    signature: mainGroup.id,
    items,
    oddId,
    groupLabel: mainGroup.label,
  };
}

function buildSortRound(lastSig: string | null): SortRound {
  const pairs: ReadonlyArray<readonly [number, number]> = [
    [0, 1],
    [2, 3],
    [0, 2],
    [1, 3],
  ];
  const pickedPair = pickNonRepeating(pairs, lastSig, ([a, b]) => `${a}-${b}`);
  const leftGroup = CLASSIFICATION_GROUPS[pickedPair[0]];
  const rightGroup = CLASSIFICATION_GROUPS[pickedPair[1]];

  const leftItems = shuffleArray(leftGroup.itemIds)
    .slice(0, 2)
    .map((id) => ({ entry: resolveEntry(id), bucket: 'left' as const }));
  const rightItems = shuffleArray(rightGroup.itemIds)
    .slice(0, 2)
    .map((id) => ({ entry: resolveEntry(id), bucket: 'right' as const }));

  return {
    signature: `${pickedPair[0]}-${pickedPair[1]}`,
    leftGroup,
    rightGroup,
    cards: shuffleArray([...leftItems, ...rightItems]),
  };
}

function buildPatternRound(lastSig: string | null): PatternRound {
  const aId = pickNonRepeating(PATTERN_ITEM_POOL, lastSig, (id) => id);
  const [bId, cId] = pickDistractors(PATTERN_ITEM_POOL, aId, 2, (id) => id);

  const a = resolveEntry(aId);
  const b = resolveEntry(bId);
  const c = resolveEntry(cId);

  const useAAB = Math.random() < 0.5;
  const sequence = useAAB ? [a, a, b, a, a] : [a, b, a];
  const answer = b;

  return {
    signature: aId,
    sequence,
    answer,
    options: shuffleArray([a, b, c]),
  };
}

/**
 * Module 4: Logic & Reasoning across Levels 1-3:
 * - Level 1: Pointer-event Drag & Drop shadow matching (60px magnet snap) + tap fallback
 * - Level 2: Odd-one-out & Category sorting
 * - Level 3: Sequential visual patterns (A-B-A-? & A-A-B-A-A-?)
 */
export function LogicModule({
  level,
  totalStars,
  onChangeLevel,
  onEarnStar,
  onBackHome,
}: LogicModuleProps) {
  // Level 1 state
  const [shadowRound, setShadowRound] = useState<ShadowRound>(() =>
    buildShadowRound(null),
  );
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [selectedPieceId, setSelectedPieceId] = useState<string | null>(null);
  const [dragState, setDragState] = useState<{
    id: string;
    startX: number;
    startY: number;
    dx: number;
    dy: number;
  } | null>(null);
  const shadowSlotRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  // Level 2 state
  const [level2Mode, setLevel2Mode] = useState<'odd' | 'sort'>('odd');
  const [oddRound, setOddRound] = useState<OddOneOutRound>(() =>
    buildOddOneOutRound(null),
  );
  const [sortRound, setSortRound] = useState<SortRound>(() => buildSortRound(null));
  const [sortedIds, setSortedIds] = useState<string[]>([]);
  const [selectedSortId, setSelectedSortId] = useState<string | null>(null);
  const [sortDrag, setSortDrag] = useState<{
    id: string;
    startX: number;
    startY: number;
    dx: number;
    dy: number;
  } | null>(null);
  const bucketRefs = useRef<Record<'left' | 'right', HTMLButtonElement | null>>({
    left: null,
    right: null,
  });

  // Level 3 state
  const [patternRound, setPatternRound] = useState<PatternRound>(() =>
    buildPatternRound(null),
  );
  const [patternSolved, setPatternSolved] = useState(false);
  const [patternStreak, setPatternStreak] = useState(0);

  const [shakeId, setShakeId] = useState<string | null>(null);
  const oddLockRef = useRef(false);
  const patternLockRef = useRef(false);

  const speakPrompt = useCallback(() => {
    if (level === 1) {
      void audioEngine.playVoice('prompts/chon_hinh_bong');
    } else if (level === 2) {
      void audioEngine.playVoice(
        level2Mode === 'odd' ? 'prompts/tim_khac_biet' : 'prompts/nghe_va_chon',
      );
    } else {
      void audioEngine.playVoice('prompts/nghe_va_chon');
    }
  }, [level, level2Mode]);

  useEffect(() => {
    speakPrompt();
  }, [speakPrompt]);

  const triggerWrong = (id: string) => {
    audioEngine.playSfx('sfx/gentle-try');
    void audioEngine.playVoice('prompts/thu_lai');
    setShakeId(id);
    window.setTimeout(() => setShakeId(null), 500);
  };

  // --- LEVEL 1: SHADOW MATCH HANDLERS ---
  const completeShadowMatch = (pieceId: string, targetId: string) => {
    if (pieceId !== targetId) {
      triggerWrong(targetId);
      setSelectedPieceId(null);
      return;
    }
    if (matchedIds.includes(pieceId)) return;

    const next = [...matchedIds, pieceId];
    setMatchedIds(next);
    setSelectedPieceId(null);
    audioEngine.playSfx('sfx/correct');
    void audioEngine.playVoice(`items/${pieceId}`);

    if (next.length >= shadowRound.targets.length) {
      window.setTimeout(() => {
        onEarnStar(1);
        setMatchedIds([]);
        setShadowRound((prev) => buildShadowRound(prev.signature));
      }, 650);
    }
  };

  const handleShadowPointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    id: string,
  ) => {
    if (matchedIds.includes(id)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragState({
      id,
      startX: e.clientX,
      startY: e.clientY,
      dx: 0,
      dy: 0,
    });
  };

  const handleShadowPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragState) return;
    setDragState((prev) =>
      prev
        ? {
            ...prev,
            dx: e.clientX - prev.startX,
            dy: e.clientY - prev.startY,
          }
        : null,
    );
  };

  const handleShadowPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragState) return;
    const { id, dx, dy } = dragState;
    setDragState(null);

    // If minimal movement, treat as tap-select fallback
    if (Math.hypot(dx, dy) < 10) {
      audioEngine.playSfx('sfx/click');
      setSelectedPieceId((curr) => (curr === id ? null : id));
      return;
    }

    // Measure distance from pointer release to each shadow slot center (60px snap threshold)
    let closestTargetId: string | null = null;
    let closestDist = Number.POSITIVE_INFINITY;
    for (const target of shadowRound.targets) {
      const el = shadowSlotRefs.current[target.id];
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dist = Math.hypot(e.clientX - cx, e.clientY - cy);
      if (dist <= SNAP_THRESHOLD_PX + rect.width * 0.35 && dist < closestDist) {
        closestDist = dist;
        closestTargetId = target.id;
      }
    }

    if (closestTargetId) {
      completeShadowMatch(id, closestTargetId);
    }
  };

  // --- LEVEL 2: ODD-ONE-OUT & SORTING ---
  const handlePickOdd = (itemId: string) => {
    if (oddLockRef.current) return;
    if (itemId === oddRound.oddId) {
      oddLockRef.current = true;
      audioEngine.playSfx('sfx/correct');
      onEarnStar(1);
      window.setTimeout(() => {
        setOddRound((prev) => buildOddOneOutRound(prev.signature));
        oddLockRef.current = false;
      }, 650);
      return;
    }
    triggerWrong(itemId);
  };

  const completeSortDrop = (cardId: string, targetBucket: 'left' | 'right') => {
    const card = sortRound.cards.find((c) => c.entry.id === cardId);
    if (!card || sortedIds.includes(cardId)) return;

    if (card.bucket !== targetBucket) {
      triggerWrong(cardId);
      setSelectedSortId(null);
      return;
    }

    const next = [...sortedIds, cardId];
    setSortedIds(next);
    setSelectedSortId(null);
    audioEngine.playSfx('sfx/correct');
    void audioEngine.playVoice(`items/${cardId}`);

    if (next.length >= sortRound.cards.length) {
      window.setTimeout(() => {
        onEarnStar(1);
        setSortedIds([]);
        setSortRound((prev) => buildSortRound(prev.signature));
      }, 650);
    }
  };

  const handleSortPointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    id: string,
  ) => {
    if (sortedIds.includes(id)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setSortDrag({ id, startX: e.clientX, startY: e.clientY, dx: 0, dy: 0 });
  };

  const handleSortPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!sortDrag) return;
    setSortDrag((prev) =>
      prev
        ? { ...prev, dx: e.clientX - prev.startX, dy: e.clientY - prev.startY }
        : null,
    );
  };

  const handleSortPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!sortDrag) return;
    const { id, dx, dy } = sortDrag;
    setSortDrag(null);

    if (Math.hypot(dx, dy) < 10) {
      audioEngine.playSfx('sfx/click');
      setSelectedSortId((curr) => (curr === id ? null : id));
      return;
    }

    for (const side of ['left', 'right'] as const) {
      const el = bucketRefs.current[side];
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      const inside =
        e.clientX >= rect.left - SNAP_THRESHOLD_PX &&
        e.clientX <= rect.right + SNAP_THRESHOLD_PX &&
        e.clientY >= rect.top - SNAP_THRESHOLD_PX &&
        e.clientY <= rect.bottom + SNAP_THRESHOLD_PX;
      if (inside) {
        completeSortDrop(id, side);
        return;
      }
    }
  };

  // --- LEVEL 3: PATTERN ---
  const handlePickPattern = (opt: AssetManifestEntry) => {
    if (patternSolved || patternLockRef.current) return;

    if (opt.id === patternRound.answer.id) {
      patternLockRef.current = true;
      setPatternSolved(true);
      audioEngine.playSfx('sfx/correct');
      const nextStreak = patternStreak + 1;
      if (nextStreak >= 2) {
        setPatternStreak(0);
        onEarnStar(1);
      } else {
        setPatternStreak(nextStreak);
        void audioEngine.playRandomPraise();
      }
      window.setTimeout(() => {
        setPatternSolved(false);
        setPatternRound((prev) => buildPatternRound(prev.signature));
        patternLockRef.current = false;
      }, 750);
      return;
    }

    triggerWrong(opt.id);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="relative flex h-full w-full flex-col overflow-hidden bg-gradient-to-br from-emerald-50 via-teal-50 to-sky-50"
    >
      <GameHeader
        title="Tư Duy Logic"
        titleColorClass="text-emerald-900"
        level={level}
        totalStars={totalStars}
        onChangeLevel={onChangeLevel}
        onRepeatPrompt={speakPrompt}
        onBackHome={onBackHome}
      />

      {/* LEVEL 1: DRAG & DROP SHADOW MATCHING + TAP FALLBACK */}
      {level === 1 && (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-around gap-3 px-4 pb-5">
          <p className="rounded-full bg-white/90 px-5 py-1.5 text-center text-base font-extrabold text-emerald-900 shadow-xs sm:text-xl">
            Kéo hình vào đúng chiếc bóng (hoặc chạm hình rồi chạm bóng nhé!)
          </p>

          {/* Shadow slots */}
          <div className="flex items-center justify-center gap-5 sm:gap-10">
            {shadowRound.targets.map((target) => {
              const matched = matchedIds.includes(target.id);
              return (
                <motion.button
                  key={target.id}
                  ref={(el) => {
                    shadowSlotRefs.current[target.id] = el;
                  }}
                  type="button"
                  animate={
                    shakeId === target.id ? { x: [0, -10, 10, -8, 8, 0] } : { x: 0 }
                  }
                  onClick={() => {
                    if (selectedPieceId) {
                      completeShadowMatch(selectedPieceId, target.id);
                    }
                  }}
                  className={`relative flex h-28 w-28 items-center justify-center rounded-[2rem] border-4 p-4 transition sm:h-36 sm:w-36 ${
                    matched
                      ? 'border-emerald-400 bg-emerald-50 shadow-lg'
                      : selectedPieceId
                        ? 'border-dashed border-amber-400 bg-amber-50/70'
                        : 'border-dashed border-slate-300 bg-white/80'
                  }`}
                >
                  <img
                    src={target.imagePath}
                    alt={target.word}
                    className={`h-full w-full object-contain transition ${
                      matched ? '' : 'brightness-0 opacity-75'
                    }`}
                  />
                  {matched && (
                    <span className="absolute -top-2 -right-2 flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500 text-white shadow-sm">
                      <Check className="h-5 w-5" />
                    </span>
                  )}
                </motion.button>
              );
            })}
          </div>

          {/* Draggable / Tappable color pieces */}
          <div className="flex items-center justify-center gap-5 sm:gap-10">
            {shadowRound.pieces.map((piece) => {
              const matched = matchedIds.includes(piece.id);
              const isDragging = dragState?.id === piece.id;
              const isSelected = selectedPieceId === piece.id;

              return (
                <button
                  key={piece.id}
                  type="button"
                  disabled={matched}
                  onPointerDown={(e) => handleShadowPointerDown(e, piece.id)}
                  onPointerMove={handleShadowPointerMove}
                  onPointerUp={handleShadowPointerUp}
                  onPointerCancel={handleShadowPointerUp}
                  style={{
                    touchAction: 'none',
                    transform: isDragging
                      ? `translate3d(${dragState.dx}px, ${dragState.dy}px, 0) scale(1.08)`
                      : undefined,
                    zIndex: isDragging ? 40 : 10,
                  }}
                  className={`relative flex h-28 w-28 items-center justify-center rounded-[2rem] border-4 p-3 shadow-lg transition-shadow sm:h-32 sm:w-32 ${
                    matched
                      ? 'pointer-events-none opacity-0'
                      : isSelected
                        ? 'border-amber-400 bg-amber-50 ring-4 ring-amber-300'
                        : 'border-white bg-white hover:shadow-xl'
                  }`}
                >
                  <img
                    src={piece.imagePath}
                    alt={piece.word}
                    className="h-full w-full object-contain"
                  />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* LEVEL 2: ODD-ONE-OUT & CLASSIFICATION SORTING */}
      {level === 2 && (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-between gap-3 px-4 pb-5">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                audioEngine.playSfx('sfx/click');
                setLevel2Mode('odd');
              }}
              className={`rounded-2xl px-4 py-1.5 text-sm font-extrabold shadow-xs ${
                level2Mode === 'odd'
                  ? 'bg-emerald-500 text-white'
                  : 'bg-white text-slate-700'
              }`}
            >
              Tìm hình khác nhóm
            </button>
            <button
              type="button"
              onClick={() => {
                audioEngine.playSfx('sfx/click');
                setLevel2Mode('sort');
              }}
              className={`rounded-2xl px-4 py-1.5 text-sm font-extrabold shadow-xs ${
                level2Mode === 'sort'
                  ? 'bg-emerald-500 text-white'
                  : 'bg-white text-slate-700'
              }`}
            >
              Phân loại nhóm
            </button>
          </div>

          {level2Mode === 'odd' ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-6">
              <p className="text-xl font-extrabold text-emerald-900 sm:text-2xl">
                Có 3 hình thuộc nhóm “{oddRound.groupLabel}”. Hình nào KHÁC BIỆT?
              </p>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 sm:gap-6">
                {oddRound.items.map((item) => (
                  <motion.button
                    key={item.id}
                    type="button"
                    whileTap={{ scale: 0.93 }}
                    animate={
                      shakeId === item.id ? { x: [0, -10, 10, -8, 8, 0] } : { x: 0 }
                    }
                    onClick={() => handlePickOdd(item.id)}
                    className="flex h-36 w-36 flex-col items-center justify-center rounded-[2rem] border-4 border-white bg-white p-4 shadow-xl hover:border-emerald-300 sm:h-44 sm:w-44"
                  >
                    <img
                      src={item.imagePath}
                      alt={item.word}
                      className="h-20 w-20 object-contain sm:h-24 sm:w-24"
                    />
                    <span className="mt-2 text-sm font-extrabold text-slate-800 sm:text-base">
                      {item.word}
                    </span>
                  </motion.button>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex w-full max-w-4xl flex-1 flex-col items-center justify-around gap-3">
              {/* Two Category Buckets */}
              <div className="grid w-full grid-cols-2 gap-5">
                {(['left', 'right'] as const).map((side) => {
                  const group =
                    side === 'left' ? sortRound.leftGroup : sortRound.rightGroup;
                  const insideCards = sortRound.cards.filter(
                    (c) => c.bucket === side && sortedIds.includes(c.entry.id),
                  );
                  return (
                    <button
                      key={side}
                      ref={(el) => {
                        bucketRefs.current[side] = el;
                      }}
                      type="button"
                      onClick={() => {
                        if (selectedSortId) {
                          completeSortDrop(selectedSortId, side);
                        }
                      }}
                      className={`flex min-h-32 flex-col items-center justify-center rounded-[2rem] border-4 p-4 shadow-md transition ${
                        selectedSortId
                          ? 'border-dashed border-amber-400 bg-amber-50/80'
                          : 'border-white bg-white/90'
                      }`}
                    >
                      <span className="text-lg font-extrabold text-emerald-900 sm:text-xl">
                        {group.label}
                      </span>
                      <div className="mt-2 flex min-h-14 items-center gap-3">
                        {insideCards.map((c) => (
                          <img
                            key={c.entry.id}
                            src={c.entry.imagePath}
                            alt={c.entry.word}
                            className="h-12 w-12 object-contain"
                          />
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Cards to sort */}
              <div className="flex flex-wrap items-center justify-center gap-4">
                {sortRound.cards.map(({ entry }) => {
                  const done = sortedIds.includes(entry.id);
                  const isDragging = sortDrag?.id === entry.id;
                  const isSelected = selectedSortId === entry.id;

                  return (
                    <motion.button
                      key={entry.id}
                      type="button"
                      disabled={done}
                      animate={
                        shakeId === entry.id
                          ? { x: [0, -10, 10, -8, 8, 0] }
                          : { x: 0 }
                      }
                      onPointerDown={(e) => handleSortPointerDown(e, entry.id)}
                      onPointerMove={handleSortPointerMove}
                      onPointerUp={handleSortPointerUp}
                      onPointerCancel={handleSortPointerUp}
                      style={{
                        touchAction: 'none',
                        transform: isDragging
                          ? `translate3d(${sortDrag.dx}px, ${sortDrag.dy}px, 0) scale(1.08)`
                          : undefined,
                        zIndex: isDragging ? 40 : 10,
                      }}
                      className={`flex h-28 w-28 flex-col items-center justify-center rounded-3xl border-4 p-2 shadow-lg sm:h-32 sm:w-32 ${
                        done
                          ? 'pointer-events-none opacity-25'
                          : isSelected
                            ? 'border-amber-400 bg-amber-50 ring-4 ring-amber-300'
                            : 'border-white bg-white'
                      }`}
                    >
                      <img
                        src={entry.imagePath}
                        alt={entry.word}
                        className="h-16 w-16 object-contain"
                      />
                      <span className="mt-1 text-xs font-extrabold text-slate-700">
                        {entry.word}
                      </span>
                    </motion.button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* LEVEL 3: VISUAL SEQUENCE PATTERN */}
      {level === 3 && (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-around gap-4 px-4 pb-6">
          <div className="text-center">
            <p className="text-xl font-extrabold text-emerald-900 sm:text-2xl">
              Hình nào điền vào dấu “?” theo đúng quy luật?
            </p>
            <div className="mt-2 flex items-center justify-center gap-2">
              {[0, 1].map((dot) => (
                <span
                  key={dot}
                  className={`h-2.5 w-10 rounded-full ${
                    dot < patternStreak ? 'bg-emerald-400' : 'bg-white'
                  }`}
                />
              ))}
              <span className="text-xs font-bold text-slate-600">
                {patternStreak}/2 chuỗi → +1 ★
              </span>
            </div>
          </div>

          {/* Pattern train */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 rounded-[2rem] border-4 border-white bg-white/90 p-4 shadow-xl sm:gap-4 sm:p-6">
            {patternRound.sequence.map((item, idx) => (
              <div
                key={`${item.id}-${idx}`}
                className="flex h-18 w-18 items-center justify-center rounded-2xl bg-emerald-50 p-2 sm:h-22 sm:w-22"
              >
                <img
                  src={item.imagePath}
                  alt={item.word}
                  className="h-full w-full object-contain"
                />
              </div>
            ))}

            <div
              className={`flex h-18 w-18 items-center justify-center rounded-2xl border-4 p-2 sm:h-22 sm:w-22 ${
                patternSolved
                  ? 'border-emerald-400 bg-emerald-50'
                  : 'border-dashed border-amber-400 bg-amber-50'
              }`}
            >
              {patternSolved ? (
                <img
                  src={patternRound.answer.imagePath}
                  alt={patternRound.answer.word}
                  className="h-full w-full object-contain"
                />
              ) : (
                <HelpCircle className="h-10 w-10 animate-pulse text-amber-500" />
              )}
            </div>
          </div>

          {/* 3 Choices */}
          <div className="flex items-center justify-center gap-5">
            {patternRound.options.map((opt) => (
              <motion.button
                key={opt.id}
                type="button"
                whileTap={{ scale: 0.92 }}
                animate={
                  shakeId === opt.id ? { x: [0, -10, 10, -8, 8, 0] } : { x: 0 }
                }
                onClick={() => handlePickPattern(opt)}
                className="flex h-28 w-28 flex-col items-center justify-center rounded-3xl border-4 border-white bg-white p-3 shadow-lg hover:border-emerald-300 sm:h-32 sm:w-32"
              >
                <img
                  src={opt.imagePath}
                  alt={opt.word}
                  className="h-16 w-16 object-contain sm:h-20 sm:w-20"
                />
                <span className="mt-1 text-xs font-extrabold text-slate-700 sm:text-sm">
                  {opt.word}
                </span>
              </motion.button>
            ))}
          </div>
        </div>
      )}
    </motion.div>
  );
}
