import { motion } from 'framer-motion';
import { Check, HelpCircle } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { GameShell } from '../../components/ui/GameShell';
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

interface RelatedPairSpec {
  id: string;
  leftId: string;
  rightId: string;
  voiceKey: `pairs/${string}`;
}

const RELATED_PAIRS: ReadonlyArray<RelatedPairSpec> = [
  { id: 'p-rain', leftId: 'troi-mua', rightId: 'cai-o', voiceKey: 'pairs/rain_umbrella' },
  { id: 'p-bee', leftId: 'con-ong', rightId: 'bong-hoa', voiceKey: 'pairs/bee_flower' },
  { id: 'p-brush', leftId: 'ban-chai', rightId: 'cai-coc', voiceKey: 'pairs/brush_cup' },
  { id: 'p-rabbit', leftId: 'con-tho', rightId: 'ca-rot', voiceKey: 'pairs/rabbit_carrot' },
  { id: 'p-foot', leftId: 'ban-chan', rightId: 'doi-giay', voiceKey: 'pairs/foot_shoe' },
  { id: 'p-baby', leftId: 'con-gau', rightId: 'binh-sua', voiceKey: 'pairs/baby_bottle' },
];

interface RelatedPairsRound {
  signature: string;
  pairs: ReadonlyArray<RelatedPairSpec>;
  rightShuffled: ReadonlyArray<RelatedPairSpec>;
}

function buildRelatedPairsRound(lastSig: string | null): RelatedPairsRound {
  const combos = [
    [0, 1, 2],
    [3, 4, 5],
    [0, 3, 5],
    [1, 2, 4],
  ];
  const picked = pickNonRepeating(combos, lastSig, (c) => c.join('-'));
  const pairs = picked.map((idx) => RELATED_PAIRS[idx]);
  return {
    signature: picked.join('-'),
    pairs,
    rightShuffled: shuffleArray(pairs),
  };
}

interface SizeOrderRound {
  signature: string;
  item: AssetManifestEntry;
  shuffledSizes: ReadonlyArray<'small' | 'medium' | 'large'>;
}

const SIZE_ORDER_POOL = ['con-gau', 'con-voi', 'con-meo', 'qua-tao', 'ngoi-nha', 'o-to'] as const;

function buildSizeOrderRound(lastSig: string | null): SizeOrderRound {
  const id = pickNonRepeating(SIZE_ORDER_POOL, lastSig, (x) => x);
  return {
    signature: id,
    item: resolveEntry(id),
    shuffledSizes: shuffleArray(['small', 'medium', 'large'] as const),
  };
}

interface JigsawRound {
  signature: string;
  item: AssetManifestEntry;
  piecesOrder: number[];
}

const JIGSAW_POOL = ['con-meo', 'o-to', 'tau-hoa', 'con-buom', 'ngoi-nha', 'cau-vong', 'con-voi'] as const;

function buildJigsawRound(lastSig: string | null): JigsawRound {
  const id = pickNonRepeating(JIGSAW_POOL, lastSig, (x) => x);
  return {
    signature: id,
    item: resolveEntry(id),
    piecesOrder: shuffleArray([0, 1, 2, 3]),
  };
}

const QUADRANT_BG_POS: ReadonlyArray<string> = [
  '0% 0%',
  '100% 0%',
  '0% 100%',
  '100% 100%',
];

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
 * Module 4: Logic & Reasoning across Levels 1-3, single-viewport responsive.
 */
export function LogicModule({
  level,
  totalStars,
  onChangeLevel,
  onEarnStar,
  onBackHome,
}: LogicModuleProps) {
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

  const [level1Mode, setLevel1Mode] = useState<'shadow' | 'pairs'>('shadow');
  const [pairsRound, setPairsRound] = useState<RelatedPairsRound>(() =>
    buildRelatedPairsRound(null),
  );
  const [matchedPairIds, setMatchedPairIds] = useState<string[]>([]);
  const [selectedLeftPairId, setSelectedLeftPairId] = useState<string | null>(null);

  const [level2Mode, setLevel2Mode] = useState<'odd' | 'sort' | 'size'>('odd');
  const [oddRound, setOddRound] = useState<OddOneOutRound>(() =>
    buildOddOneOutRound(null),
  );
  const [sortRound, setSortRound] = useState<SortRound>(() => buildSortRound(null));
  const [sortedIds, setSortedIds] = useState<string[]>([]);
  const [selectedSortId, setSelectedSortId] = useState<string | null>(null);
  const [sizeRound, setSizeRound] = useState<SizeOrderRound>(() =>
    buildSizeOrderRound(null),
  );
  const [sizeSlots, setSizeSlots] = useState<Record<'small' | 'medium' | 'large', boolean>>({
    small: false,
    medium: false,
    large: false,
  });
  const [selectedSizeKey, setSelectedSizeKey] = useState<'small' | 'medium' | 'large' | null>(null);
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

  const [level3Mode, setLevel3Mode] = useState<'pattern' | 'jigsaw'>('pattern');
  const [patternRound, setPatternRound] = useState<PatternRound>(() =>
    buildPatternRound(null),
  );
  const [patternSolved, setPatternSolved] = useState(false);
  const [patternStreak, setPatternStreak] = useState(0);

  const [jigsawRound, setJigsawRound] = useState<JigsawRound>(() =>
    buildJigsawRound(null),
  );
  const [jigsawPlaced, setJigsawPlaced] = useState<number[]>([]);
  const [selectedJigsawPiece, setSelectedJigsawPiece] = useState<number | null>(null);
  const jigsawSlotRefs = useRef<Record<number, HTMLButtonElement | null>>({});

  const [shakeId, setShakeId] = useState<string | null>(null);
  const oddLockRef = useRef(false);
  const patternLockRef = useRef(false);

  const getPromptKey = useCallback(() => {
    if (level === 1) {
      return level1Mode === 'shadow'
        ? ('instructions/logic_shadow' as const)
        : ('instructions/logic_pairs' as const);
    }
    if (level === 2) {
      if (level2Mode === 'odd') return 'instructions/logic_odd_one' as const;
      if (level2Mode === 'size') return 'instructions/logic_size_order' as const;
      return 'prompts/nghe_va_chon' as const;
    }
    return level3Mode === 'pattern'
      ? ('instructions/logic_pattern' as const)
      : ('instructions/logic_jigsaw' as const);
  }, [level, level1Mode, level2Mode, level3Mode]);

  const speakPrompt = useCallback(() => {
    void audioEngine.playVoice(getPromptKey());
  }, [getPromptKey]);

  useEffect(() => {
    return audioEngine.scheduleAutoNarrate(getPromptKey(), 200);
  }, [
    level,
    level1Mode,
    level2Mode,
    level3Mode,
    shadowRound.signature,
    pairsRound.signature,
    oddRound.signature,
    sortRound.signature,
    sizeRound.signature,
    patternRound.signature,
    jigsawRound.signature,
    getPromptKey,
  ]);

  const triggerWrong = (id: string) => {
    audioEngine.playSfx('sfx/gentle-try');
    void audioEngine.playVoice('prompts/thu_lai');
    setShakeId(id);
    window.setTimeout(() => setShakeId(null), 500);
  };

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

    if (Math.hypot(dx, dy) < 10) {
      audioEngine.playSfx('sfx/click');
      setSelectedPieceId((curr) => (curr === id ? null : id));
      return;
    }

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

  const handleSelectPairRight = (rightPair: RelatedPairSpec) => {
    if (!selectedLeftPairId || matchedPairIds.includes(rightPair.id)) return;
    if (selectedLeftPairId === rightPair.id) {
      const next = [...matchedPairIds, rightPair.id];
      setMatchedPairIds(next);
      setSelectedLeftPairId(null);
      audioEngine.playSfx('sfx/correct');
      void audioEngine.playVoice(rightPair.voiceKey);
      if (next.length >= pairsRound.pairs.length) {
        window.setTimeout(() => {
          onEarnStar(1);
          setMatchedPairIds([]);
          setPairsRound((prev) => buildRelatedPairsRound(prev.signature));
        }, 1200);
      }
    } else {
      triggerWrong(`right-${rightPair.id}`);
      setSelectedLeftPairId(null);
    }
  };

  const handlePlaceSize = (
    targetSlot: 'small' | 'medium' | 'large',
    chosenSize: 'small' | 'medium' | 'large',
  ) => {
    if (sizeSlots[targetSlot]) return;
    if (chosenSize === targetSlot) {
      const next = { ...sizeSlots, [targetSlot]: true };
      setSizeSlots(next);
      setSelectedSizeKey(null);
      audioEngine.playSfx('sfx/correct');
      if (next.small && next.medium && next.large) {
        window.setTimeout(() => {
          onEarnStar(1);
          setSizeSlots({ small: false, medium: false, large: false });
          setSizeRound((prev) => buildSizeOrderRound(prev.signature));
        }, 700);
      }
    } else {
      triggerWrong(`size-${targetSlot}`);
      setSelectedSizeKey(null);
    }
  };

  const handlePlaceJigsaw = (slotIndex: number, pieceIndex: number) => {
    if (jigsawPlaced.includes(slotIndex)) return;
    if (slotIndex === pieceIndex) {
      const next = [...jigsawPlaced, slotIndex];
      setJigsawPlaced(next);
      setSelectedJigsawPiece(null);
      audioEngine.playSfx('sfx/correct');
      if (next.length >= 4) {
        void audioEngine.playVoice(`items/${jigsawRound.item.id}`);
        window.setTimeout(() => {
          onEarnStar(1);
          setJigsawPlaced([]);
          setJigsawRound((prev) => buildJigsawRound(prev.signature));
        }, 1050);
      }
    } else {
      triggerWrong(`jigsaw-slot-${slotIndex}`);
      setSelectedJigsawPiece(null);
    }
  };

  return (
    <GameShell
      title="Tư Duy Logic"
      titleColorClass="text-emerald-900"
      bgClassName="bg-gradient-to-br from-emerald-50 via-teal-50 to-sky-50"
      level={level}
      totalStars={totalStars}
      progressText={
        level === 3 && level3Mode === 'pattern' ? `${patternStreak}/2` : undefined
      }
      onChangeLevel={onChangeLevel}
      onRepeatPrompt={speakPrompt}
      onBackHome={onBackHome}
    >
      {/* LEVEL 1: SHADOW MATCHING OR RELATED PAIRS */}
      {level === 1 && (
        <div className="flex min-h-0 w-full max-w-4xl flex-1 flex-col items-center justify-between gap-2">
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              onClick={() => {
                audioEngine.playSfx('sfx/click');
                setLevel1Mode('shadow');
              }}
              className={`rounded-2xl px-3 py-1 text-xs font-extrabold shadow-xs md:text-sm ${
                level1Mode === 'shadow'
                  ? 'bg-emerald-500 text-white'
                  : 'bg-white text-slate-700'
              }`}
            >
              Ghép Bóng
            </button>
            <button
              type="button"
              onClick={() => {
                audioEngine.playSfx('sfx/click');
                setLevel1Mode('pairs');
              }}
              className={`rounded-2xl px-3 py-1 text-xs font-extrabold shadow-xs md:text-sm ${
                level1Mode === 'pairs'
                  ? 'bg-teal-500 text-white'
                  : 'bg-white text-slate-700'
              }`}
            >
              Ghép Cặp Liên Quan
            </button>
          </div>

          {level1Mode === 'shadow' ? (
            <>
              <p className="shrink-0 rounded-full bg-white/90 px-4 py-1 text-center text-xs font-extrabold text-emerald-900 shadow-xs md:text-base">
                Kéo hình vào đúng chiếc bóng (hoặc chạm hình rồi chạm bóng nhé!)
              </p>

          <div className="flex min-h-0 w-full flex-1 items-center justify-center gap-5 md:gap-10">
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
                  className={`relative flex aspect-square h-[min(28dvh,120px)] items-center justify-center rounded-3xl border-4 p-3 transition ${
                    matched
                      ? 'border-emerald-400 bg-emerald-50 shadow-md'
                      : selectedPieceId
                        ? 'border-dashed border-amber-400 bg-amber-50/70'
                        : 'border-dashed border-slate-300 bg-white/80'
                  }`}
                >
                  <img
                    src={target.imagePath}
                    alt={target.word}
                    className={`max-h-full w-auto object-contain transition ${
                      matched ? '' : 'brightness-0 opacity-75'
                    }`}
                  />
                  {matched && (
                    <span className="absolute -top-2 -right-2 flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500 text-white shadow-sm">
                      <Check className="h-4 w-4" />
                    </span>
                  )}
                </motion.button>
              );
            })}
          </div>

          <div className="flex min-h-0 w-full flex-1 items-center justify-center gap-5 md:gap-10">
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
                  className={`relative flex aspect-square h-[min(26dvh,112px)] items-center justify-center rounded-3xl border-4 p-2.5 shadow-lg transition-shadow ${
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
                    className="max-h-full w-auto object-contain"
                  />
                </button>
              );
            })}
          </div>
            </>
          ) : (
            <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-between gap-2">
              <p className="shrink-0 text-center text-xs font-extrabold text-emerald-900 md:text-base">
                Chạm 1 hình hàng trên rồi chạm hình bạn thân ở hàng dưới nhé!
              </p>

              <div className="flex min-h-0 w-full flex-1 items-center justify-center gap-4 md:gap-8">
                {pairsRound.pairs.map((pair) => {
                  const leftEntry = resolveEntry(pair.leftId);
                  const matched = matchedPairIds.includes(pair.id);
                  const selected = selectedLeftPairId === pair.id;
                  return (
                    <motion.button
                      key={`left-${pair.id}`}
                      type="button"
                      disabled={matched}
                      whileTap={{ scale: 0.94 }}
                      onClick={() => {
                        audioEngine.playSfx('sfx/click');
                        void audioEngine.playVoice(`items/${pair.leftId}`);
                        setSelectedLeftPairId((curr) =>
                          curr === pair.id ? null : pair.id,
                        );
                      }}
                      className={`relative flex aspect-square h-[min(26dvh,112px)] flex-col items-center justify-center rounded-3xl border-4 p-2 shadow-md transition ${
                        matched
                          ? 'border-emerald-400 bg-emerald-50 opacity-75'
                          : selected
                            ? 'border-amber-400 bg-amber-50 ring-4 ring-amber-300'
                            : 'border-white bg-white'
                      }`}
                    >
                      <img
                        src={leftEntry.imagePath}
                        alt={leftEntry.word}
                        className="min-h-0 flex-1 max-h-full w-auto object-contain"
                      />
                      <span className="mt-0.5 shrink-0 truncate text-[11px] font-extrabold text-slate-700 md:text-xs">
                        {leftEntry.word}
                      </span>
                      {matched && (
                        <span className="absolute -top-2 -right-2 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white">
                          <Check className="h-3.5 w-3.5" />
                        </span>
                      )}
                    </motion.button>
                  );
                })}
              </div>

              <div className="flex min-h-0 w-full flex-1 items-center justify-center gap-4 md:gap-8">
                {pairsRound.rightShuffled.map((pair) => {
                  const rightEntry = resolveEntry(pair.rightId);
                  const matched = matchedPairIds.includes(pair.id);
                  return (
                    <motion.button
                      key={`right-${pair.id}`}
                      type="button"
                      disabled={matched}
                      whileTap={{ scale: 0.94 }}
                      animate={
                        shakeId === `right-${pair.id}`
                          ? { x: [0, -10, 10, -8, 8, 0] }
                          : { x: 0 }
                      }
                      onClick={() => {
                        if (selectedLeftPairId) {
                          handleSelectPairRight(pair);
                        } else {
                          void audioEngine.playVoice(`items/${pair.rightId}`);
                        }
                      }}
                      className={`relative flex aspect-square h-[min(26dvh,112px)] flex-col items-center justify-center rounded-3xl border-4 p-2 shadow-md transition ${
                        matched
                          ? 'border-emerald-400 bg-emerald-50 opacity-75'
                          : selectedLeftPairId
                            ? 'border-dashed border-teal-400 bg-teal-50/70'
                            : 'border-white bg-white'
                      }`}
                    >
                      <img
                        src={rightEntry.imagePath}
                        alt={rightEntry.word}
                        className="min-h-0 flex-1 max-h-full w-auto object-contain"
                      />
                      <span className="mt-0.5 shrink-0 truncate text-[11px] font-extrabold text-slate-700 md:text-xs">
                        {rightEntry.word}
                      </span>
                    </motion.button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* LEVEL 2: ODD-ONE-OUT, CLASSIFICATION SORTING & SIZE ORDERING */}
      {level === 2 && (
        <div className="flex min-h-0 w-full max-w-4xl flex-1 flex-col items-center justify-between gap-2">
          <div className="flex shrink-0 flex-wrap justify-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                audioEngine.playSfx('sfx/click');
                setLevel2Mode('odd');
              }}
              className={`rounded-2xl px-3 py-1 text-xs font-extrabold shadow-xs md:text-sm ${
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
              className={`rounded-2xl px-3 py-1 text-xs font-extrabold shadow-xs md:text-sm ${
                level2Mode === 'sort'
                  ? 'bg-emerald-500 text-white'
                  : 'bg-white text-slate-700'
              }`}
            >
              Phân loại nhóm
            </button>
            <button
              type="button"
              onClick={() => {
                audioEngine.playSfx('sfx/click');
                setLevel2Mode('size');
              }}
              className={`rounded-2xl px-3 py-1 text-xs font-extrabold shadow-xs md:text-sm ${
                level2Mode === 'size'
                  ? 'bg-teal-500 text-white'
                  : 'bg-white text-slate-700'
              }`}
            >
              Nhỏ → Vừa → To
            </button>
          </div>

          {level2Mode === 'odd' && (
            <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-center gap-3">
              <p className="shrink-0 text-center text-sm font-extrabold text-emerald-900 md:text-xl">
                Có 3 hình thuộc nhóm “{oddRound.groupLabel}”. Hình nào KHÁC BIỆT?
              </p>

              <div className="grid min-h-0 w-full flex-1 max-h-[54dvh] grid-cols-4 gap-2.5 md:gap-5">
                {oddRound.items.map((item) => (
                  <motion.button
                    key={item.id}
                    type="button"
                    whileTap={{ scale: 0.93 }}
                    animate={
                      shakeId === item.id ? { x: [0, -10, 10, -8, 8, 0] } : { x: 0 }
                    }
                    onClick={() => handlePickOdd(item.id)}
                    className="flex min-h-0 flex-col items-center justify-center rounded-3xl border-4 border-white bg-white p-2 shadow-lg hover:border-emerald-300 md:p-4"
                  >
                    <img
                      src={item.imagePath}
                      alt={item.word}
                      className="min-h-0 flex-1 max-h-[26dvh] w-auto object-contain"
                    />
                    <span className="mt-1 shrink-0 truncate text-xs font-extrabold text-slate-800 md:text-base">
                      {item.word}
                    </span>
                  </motion.button>
                ))}
              </div>
            </div>
          )}

          {level2Mode === 'sort' && (
            <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-around gap-2">
              <div className="grid w-full grid-cols-2 gap-4">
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
                      className={`flex h-[min(32dvh,130px)] flex-col items-center justify-center rounded-3xl border-4 p-2.5 shadow-md transition ${
                        selectedSortId
                          ? 'border-dashed border-amber-400 bg-amber-50/80'
                          : 'border-white bg-white/90'
                      }`}
                    >
                      <span className="shrink-0 text-sm font-extrabold text-emerald-900 md:text-lg">
                        {group.label}
                      </span>
                      <div className="mt-1 flex min-h-0 flex-1 items-center gap-2">
                        {insideCards.map((c) => (
                          <img
                            key={c.entry.id}
                            src={c.entry.imagePath}
                            alt={c.entry.word}
                            className="max-h-full w-auto object-contain"
                          />
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-center gap-3 md:gap-5">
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
                      className={`flex aspect-square h-[min(26dvh,112px)] flex-col items-center justify-center rounded-3xl border-4 p-2 shadow-lg ${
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
                        className="min-h-0 flex-1 max-h-full w-auto object-contain"
                      />
                      <span className="mt-0.5 shrink-0 truncate text-[11px] font-extrabold text-slate-700 md:text-xs">
                        {entry.word}
                      </span>
                    </motion.button>
                  );
                })}
              </div>
            </div>
          )}

          {level2Mode === 'size' && (
            <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-between gap-2">
              <p className="shrink-0 text-center text-xs font-extrabold text-emerald-900 md:text-lg">
                Chạm 1 hình bên dưới rồi chạm ô Nhỏ → Vừa → To nhé!
              </p>

              <div className="grid w-full max-w-2xl grid-cols-3 gap-3 md:gap-5">
                {(
                  [
                    { key: 'small', label: '1. Nhỏ', imgSize: 'h-9 w-9 md:h-12 md:w-12' },
                    { key: 'medium', label: '2. Vừa', imgSize: 'h-14 w-14 md:h-18 md:w-18' },
                    { key: 'large', label: '3. To', imgSize: 'h-20 w-20 md:h-24 md:w-24' },
                  ] as const
                ).map((slot) => {
                  const filled = sizeSlots[slot.key];
                  return (
                    <motion.button
                      key={slot.key}
                      type="button"
                      animate={
                        shakeId === `size-${slot.key}`
                          ? { x: [0, -10, 10, -8, 8, 0] }
                          : { x: 0 }
                      }
                      onClick={() => {
                        if (selectedSizeKey) {
                          handlePlaceSize(slot.key, selectedSizeKey);
                        }
                      }}
                      className={`flex h-[min(30dvh,130px)] flex-col items-center justify-between rounded-3xl border-4 p-2 shadow-md transition ${
                        filled
                          ? 'border-emerald-400 bg-emerald-50'
                          : selectedSizeKey
                            ? 'border-dashed border-amber-400 bg-amber-50/75'
                            : 'border-dashed border-slate-300 bg-white/80'
                      }`}
                    >
                      <span className="shrink-0 text-xs font-extrabold text-emerald-900 md:text-base">
                        {slot.label}
                      </span>
                      <div className="flex min-h-0 flex-1 items-center justify-center">
                        {filled ? (
                          <img
                            src={sizeRound.item.imagePath}
                            alt={sizeRound.item.word}
                            className={`object-contain ${slot.imgSize}`}
                          />
                        ) : (
                          <span className="text-xl font-extrabold text-slate-300 md:text-2xl">
                            ?
                          </span>
                        )}
                      </div>
                    </motion.button>
                  );
                })}
              </div>

              <div className="flex min-h-0 flex-1 items-center justify-center gap-4 md:gap-8">
                {sizeRound.shuffledSizes.map((sizeKey) => {
                  const placed = sizeSlots[sizeKey];
                  const isSelected = selectedSizeKey === sizeKey;
                  const imgSize =
                    sizeKey === 'small'
                      ? 'h-9 w-9 md:h-12 md:w-12'
                      : sizeKey === 'medium'
                        ? 'h-14 w-14 md:h-18 md:w-18'
                        : 'h-20 w-20 md:h-24 md:w-24';
                  return (
                    <motion.button
                      key={sizeKey}
                      type="button"
                      disabled={placed}
                      whileTap={{ scale: 0.93 }}
                      onClick={() => {
                        audioEngine.playSfx('sfx/click');
                        setSelectedSizeKey((curr) =>
                          curr === sizeKey ? null : sizeKey,
                        );
                      }}
                      className={`flex aspect-square h-[min(28dvh,120px)] items-center justify-center rounded-3xl border-4 p-2 shadow-lg transition ${
                        placed
                          ? 'pointer-events-none opacity-0'
                          : isSelected
                            ? 'border-amber-400 bg-amber-50 ring-4 ring-amber-300'
                            : 'border-white bg-white'
                      }`}
                    >
                      <img
                        src={sizeRound.item.imagePath}
                        alt={sizeRound.item.word}
                        className={`object-contain ${imgSize}`}
                      />
                    </motion.button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* LEVEL 3: VISUAL SEQUENCE PATTERN OR 4-PIECE JIGSAW MINI */}
      {level === 3 && (
        <div className="flex min-h-0 w-full max-w-4xl flex-1 flex-col items-center justify-between gap-2">
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              onClick={() => {
                audioEngine.playSfx('sfx/click');
                setLevel3Mode('pattern');
              }}
              className={`rounded-2xl px-3 py-1 text-xs font-extrabold shadow-xs md:text-sm ${
                level3Mode === 'pattern'
                  ? 'bg-emerald-500 text-white'
                  : 'bg-white text-slate-700'
              }`}
            >
              Tìm Quy Luật
            </button>
            <button
              type="button"
              onClick={() => {
                audioEngine.playSfx('sfx/click');
                setLevel3Mode('jigsaw');
              }}
              className={`rounded-2xl px-3 py-1 text-xs font-extrabold shadow-xs md:text-sm ${
                level3Mode === 'jigsaw'
                  ? 'bg-teal-500 text-white'
                  : 'bg-white text-slate-700'
              }`}
            >
              Ghép Hình 4 Mảnh
            </button>
          </div>

          {level3Mode === 'pattern' ? (
            <>
          <p className="shrink-0 text-center text-sm font-extrabold text-emerald-900 md:text-xl">
            Hình nào điền vào dấu “?” theo đúng quy luật?
          </p>

          <div className="flex h-[min(28dvh,120px)] w-full shrink-0 items-center justify-center gap-2 rounded-3xl border-4 border-white bg-white/90 px-3 py-2 shadow-lg md:gap-4">
            {patternRound.sequence.map((item, idx) => (
              <div
                key={`${item.id}-${idx}`}
                className="flex aspect-square h-full max-h-[22dvh] items-center justify-center rounded-2xl bg-emerald-50 p-1.5"
              >
                <img
                  src={item.imagePath}
                  alt={item.word}
                  className="max-h-full w-auto object-contain"
                />
              </div>
            ))}

            <div
              className={`flex aspect-square h-full max-h-[22dvh] items-center justify-center rounded-2xl border-4 p-1.5 ${
                patternSolved
                  ? 'border-emerald-400 bg-emerald-50'
                  : 'border-dashed border-amber-400 bg-amber-50'
              }`}
            >
              {patternSolved ? (
                <img
                  src={patternRound.answer.imagePath}
                  alt={patternRound.answer.word}
                  className="max-h-full w-auto object-contain"
                />
              ) : (
                <HelpCircle className="h-8 w-8 animate-pulse text-amber-500 md:h-10 md:w-10" />
              )}
            </div>
          </div>

          <div className="flex h-[min(30dvh,128px)] shrink-0 items-center justify-center gap-4">
            {patternRound.options.map((opt) => (
              <motion.button
                key={opt.id}
                type="button"
                whileTap={{ scale: 0.92 }}
                animate={
                  shakeId === opt.id ? { x: [0, -10, 10, -8, 8, 0] } : { x: 0 }
                }
                onClick={() => handlePickPattern(opt)}
                className="flex aspect-square h-full flex-col items-center justify-center rounded-3xl border-4 border-white bg-white p-2 shadow-lg hover:border-emerald-300"
              >
                <img
                  src={opt.imagePath}
                  alt={opt.word}
                  className="min-h-0 flex-1 max-h-full w-auto object-contain"
                />
                <span className="mt-0.5 shrink-0 truncate text-xs font-extrabold text-slate-700 md:text-sm">
                  {opt.word}
                </span>
              </motion.button>
            ))}
          </div>
            </>
          ) : (
            <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-between gap-2">
              <p className="shrink-0 text-center text-xs font-extrabold text-emerald-900 md:text-lg">
                Chạm 1 mảnh ghép bên cạnh rồi chạm ô tương ứng để ghép hình “{jigsawRound.item.word}” nhé!
              </p>

              <div className="flex min-h-0 w-full flex-1 items-center justify-center gap-5 md:gap-10">
                <div className="relative grid aspect-square h-[min(56dvh,240px)] grid-cols-2 grid-rows-2 overflow-hidden rounded-3xl border-4 border-white bg-white p-1 shadow-xl">
                  <img
                    src={jigsawRound.item.imagePath}
                    alt={jigsawRound.item.word}
                    className="pointer-events-none absolute inset-0 h-full w-full object-contain p-1 opacity-20"
                  />
                  {[0, 1, 2, 3].map((slotIdx) => {
                    const isFilled = jigsawPlaced.includes(slotIdx);
                    return (
                      <motion.button
                        key={slotIdx}
                        ref={(el) => {
                          jigsawSlotRefs.current[slotIdx] = el;
                        }}
                        type="button"
                        animate={
                          shakeId === `jigsaw-slot-${slotIdx}`
                            ? { x: [0, -8, 8, -6, 6, 0] }
                            : { x: 0 }
                        }
                        onClick={() => {
                          if (selectedJigsawPiece !== null) {
                            handlePlaceJigsaw(slotIdx, selectedJigsawPiece);
                          }
                        }}
                        style={
                          isFilled
                            ? {
                                backgroundImage: `url(${jigsawRound.item.imagePath})`,
                                backgroundSize: '200% 200%',
                                backgroundPosition: QUADRANT_BG_POS[slotIdx],
                                backgroundRepeat: 'no-repeat',
                              }
                            : undefined
                        }
                        className={`relative z-10 flex items-center justify-center border transition ${
                          isFilled
                            ? 'border-emerald-400/60'
                            : selectedJigsawPiece !== null
                              ? 'border-dashed border-amber-400 bg-amber-50/35'
                              : 'border-dashed border-slate-300 bg-white/10'
                        }`}
                      >
                        {!isFilled && (
                          <span className="rounded-full bg-white/80 px-2 py-0.5 text-xs font-extrabold text-slate-500">
                            {slotIdx + 1}
                          </span>
                        )}
                      </motion.button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-2.5 md:gap-4">
                  {jigsawRound.piecesOrder.map((pieceIdx) => {
                    const placed = jigsawPlaced.includes(pieceIdx);
                    const isSelected = selectedJigsawPiece === pieceIdx;
                    return (
                      <motion.button
                        key={pieceIdx}
                        type="button"
                        disabled={placed}
                        whileTap={{ scale: 0.92 }}
                        onClick={() => {
                          audioEngine.playSfx('sfx/click');
                          setSelectedJigsawPiece((curr) =>
                            curr === pieceIdx ? null : pieceIdx,
                          );
                        }}
                        style={{
                          backgroundImage: `url(${jigsawRound.item.imagePath})`,
                          backgroundSize: '200% 200%',
                          backgroundPosition: QUADRANT_BG_POS[pieceIdx],
                          backgroundRepeat: 'no-repeat',
                        }}
                        className={`aspect-square h-[min(24dvh,104px)] rounded-2xl border-4 bg-white shadow-lg transition ${
                          placed
                            ? 'pointer-events-none opacity-0'
                            : isSelected
                              ? 'border-amber-400 ring-4 ring-amber-300 scale-105'
                              : 'border-white hover:border-teal-300'
                        }`}
                      />
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </GameShell>
  );
}
