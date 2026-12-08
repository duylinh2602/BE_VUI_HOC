import { AnimatePresence, motion } from 'framer-motion';
import { HelpCircle, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHeader } from '../../components/ui/GameHeader';
import { audioEngine } from '../../core/audioEngine';
import {
  pickDistractors,
  pickNonRepeating,
  shuffleArray,
} from '../../core/gameUtils';
import type { Level, VocabItem } from '../../core/types';
import { VOCABULARY_ITEMS } from '../../data/vocabulary';

export interface MemoryModuleProps {
  level: Level;
  totalStars: number;
  onChangeLevel: (level: Level) => void;
  onEarnStar: (stars?: number) => void;
  onBackHome: () => void;
}

interface MemoryCard {
  uid: string;
  item: VocabItem;
  flipped: boolean;
  matched: boolean;
}

interface MissingRound {
  shownItems: VocabItem[];
  missingItem: VocabItem;
  options: VocabItem[];
}

function buildCardDeck(pairCount: number, excludeIds: ReadonlySet<string>): MemoryCard[] {
  const preferred = VOCABULARY_ITEMS.filter((v) => !excludeIds.has(v.id));
  const pool = preferred.length >= pairCount ? preferred : VOCABULARY_ITEMS;
  const picked = shuffleArray(pool).slice(0, pairCount);
  const doubled = picked.flatMap((item) => [
    { uid: `${item.id}-a`, item, flipped: false, matched: false },
    { uid: `${item.id}-b`, item, flipped: false, matched: false },
  ]);
  return shuffleArray(doubled);
}

function buildMissingRound(lastMissingId: string | null): MissingRound {
  const count = Math.random() < 0.5 ? 3 : 4;
  const missingItem = pickNonRepeating(VOCABULARY_ITEMS, lastMissingId, (v) => v.id);
  const others = pickDistractors(VOCABULARY_ITEMS, missingItem.id, count - 1, (v) => v.id);
  const shownItems = shuffleArray([missingItem, ...others]);
  const optionDistractors = pickDistractors(
    VOCABULARY_ITEMS.filter((v) => !shownItems.some((s) => s.id === v.id)),
    missingItem.id,
    2,
    (v) => v.id,
  );
  const options = shuffleArray([missingItem, ...optionDistractors]);
  return { shownItems, missingItem, options };
}

/**
 * Module 3: Memory Training across Levels 1-3:
 * - Level 1: 2x2 flip-card matching (4 cards)
 * - Level 2: 2x3 (6 cards) & 3x4 (12 cards) flip-card matching
 * - Level 3: "Which item disappeared?" 5-second memorization + curtain reveal
 */
export function MemoryModule({
  level,
  totalStars,
  onChangeLevel,
  onEarnStar,
  onBackHome,
}: MemoryModuleProps) {
  const [gridMode, setGridMode] = useState<'2x3' | '3x4'>('2x3');
  const [cards, setCards] = useState<MemoryCard[]>(() =>
    buildCardDeck(level === 1 ? 2 : 3, new Set()),
  );
  const [lockedBoard, setLockedBoard] = useState(false);

  // Level 3 ("Món nào biến mất?") state
  const [missingRound, setMissingRound] = useState<MissingRound>(() =>
    buildMissingRound(null),
  );
  const [phase, setPhase] = useState<'memorize' | 'curtain' | 'guess'>('memorize');
  const [countdown, setCountdown] = useState(5);
  const [shakeId, setShakeId] = useState<string | null>(null);

  const prevIdsRef = useRef<Set<string>>(new Set());
  const guessLockRef = useRef(false);

  const resetCardRound = useCallback(
    (targetLevel: Level, targetGrid: '2x3' | '3x4') => {
      const pairs = targetLevel === 1 ? 2 : targetGrid === '2x3' ? 3 : 6;
      const deck = buildCardDeck(pairs, prevIdsRef.current);
      prevIdsRef.current = new Set(deck.map((c) => c.item.id));
      setCards(deck);
      setLockedBoard(false);
    },
    [],
  );

  const startMissingRound = useCallback((lastId: string | null) => {
    guessLockRef.current = false;
    setMissingRound(buildMissingRound(lastId));
    setPhase('memorize');
    setCountdown(5);
  }, []);

  useEffect(() => {
    if (level === 1 || level === 2) {
      void audioEngine.playVoice('prompts/tim_cap');
    } else {
      void audioEngine.playVoice('prompts/nghe_va_chon');
    }
  }, [level]);

  const handleSwitchLevel = (nextLevel: Level) => {
    onChangeLevel(nextLevel);
    if (nextLevel === 1 || nextLevel === 2) {
      resetCardRound(nextLevel, gridMode);
    } else {
      startMissingRound(null);
    }
  };

  const handleSwitchGridMode = (nextMode: '2x3' | '3x4') => {
    audioEngine.playSfx('sfx/click');
    setGridMode(nextMode);
    resetCardRound(level, nextMode);
  };

  // Countdown + curtain transition for Level 3
  useEffect(() => {
    if (level !== 3 || phase !== 'memorize') {
      return;
    }

    const timer = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          setPhase('curtain');
          audioEngine.playSfx('sfx/pop');
          window.setTimeout(() => {
            setPhase('guess');
          }, 850);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      window.clearInterval(timer);
    };
  }, [level, phase]);

  const speakPrompt = useCallback(() => {
    if (level === 3) {
      void audioEngine.playVoice('prompts/nghe_va_chon');
    } else {
      void audioEngine.playVoice('prompts/tim_cap');
    }
  }, [level]);

  const handleFlipCard = (uid: string) => {
    if (lockedBoard) return;

    const target = cards.find((c) => c.uid === uid);
    if (!target || target.flipped || target.matched) return;

    audioEngine.playSfx('sfx/pop');
    void audioEngine.playVoice(target.item.audioKey);

    const updated = cards.map((c) =>
      c.uid === uid ? { ...c, flipped: true } : c,
    );
    setCards(updated);

    const openUnmatched = updated.filter((c) => c.flipped && !c.matched);
    if (openUnmatched.length < 2) {
      return;
    }

    const [first, second] = openUnmatched;
    if (first.item.id === second.item.id) {
      const matchedDeck = updated.map((c) =>
        c.uid === first.uid || c.uid === second.uid ? { ...c, matched: true } : c,
      );
      setCards(matchedDeck);
      audioEngine.playSfx('sfx/correct');

      if (matchedDeck.every((c) => c.matched)) {
        setLockedBoard(true);
        window.setTimeout(() => {
          onEarnStar(1);
          resetCardRound(level, gridMode);
        }, 600);
      }
    } else {
      setLockedBoard(true);
      window.setTimeout(() => {
        setCards((curr) =>
          curr.map((c) =>
            c.uid === first.uid || c.uid === second.uid
              ? { ...c, flipped: false }
              : c,
          ),
        );
        setLockedBoard(false);
      }, 750);
    }
  };

  const handleGuessMissing = (item: VocabItem) => {
    if (phase !== 'guess' || guessLockRef.current) return;

    if (item.id === missingRound.missingItem.id) {
      guessLockRef.current = true;
      audioEngine.playSfx('sfx/correct');
      onEarnStar(1);
      window.setTimeout(() => {
        startMissingRound(missingRound.missingItem.id);
      }, 700);
      return;
    }

    audioEngine.playSfx('sfx/gentle-try');
    void audioEngine.playVoice('prompts/thu_lai');
    setShakeId(item.id);
    window.setTimeout(() => setShakeId(null), 500);
  };

  const gridColsClass =
    level === 1
      ? 'grid-cols-2 max-w-md'
      : gridMode === '2x3'
        ? 'grid-cols-3 max-w-2xl'
        : 'grid-cols-4 max-w-3xl';

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="relative flex h-full w-full flex-col overflow-hidden bg-gradient-to-br from-sky-50 via-cyan-50 to-indigo-50"
    >
      <GameHeader
        title="Luyện Trí Nhớ"
        titleColorClass="text-sky-900"
        level={level}
        totalStars={totalStars}
        onChangeLevel={handleSwitchLevel}
        onRepeatPrompt={speakPrompt}
        onBackHome={onBackHome}
      />

      {/* LEVEL 1 & 2: FLIP-CARD MATCHING */}
      {(level === 1 || level === 2) && (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 px-4 pb-4">
          {level === 2 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleSwitchGridMode('2x3')}
                className={`rounded-2xl px-4 py-1.5 text-sm font-extrabold shadow-xs ${
                  gridMode === '2x3'
                    ? 'bg-sky-500 text-white'
                    : 'bg-white text-slate-700'
                }`}
              >
                Lưới 2×3 (6 thẻ)
              </button>
              <button
                type="button"
                onClick={() => handleSwitchGridMode('3x4')}
                className={`rounded-2xl px-4 py-1.5 text-sm font-extrabold shadow-xs ${
                  gridMode === '3x4'
                    ? 'bg-sky-500 text-white'
                    : 'bg-white text-slate-700'
                }`}
              >
                Lưới 3×4 (12 thẻ)
              </button>
            </div>
          )}

          <div
            className={`grid w-full flex-1 place-content-center gap-3 sm:gap-4 ${gridColsClass}`}
          >
            {cards.map((card) => {
              const revealed = card.flipped || card.matched;
              return (
                <motion.button
                  key={card.uid}
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  animate={{ rotateY: revealed ? 0 : 180 }}
                  transition={{ duration: 0.25 }}
                  onClick={() => handleFlipCard(card.uid)}
                  className={`flex flex-col items-center justify-center rounded-3xl border-4 p-2 shadow-lg transition-colors ${
                    gridMode === '3x4' && level === 2
                      ? 'h-24 sm:h-28'
                      : 'h-32 sm:h-36'
                  } ${
                    card.matched
                      ? 'border-emerald-400 bg-emerald-50'
                      : revealed
                        ? 'border-sky-300 bg-white'
                        : 'border-white bg-sky-400 hover:bg-sky-500'
                  }`}
                >
                  {revealed ? (
                    <>
                      <img
                        src={card.item.imagePath}
                        alt={card.item.word}
                        className="h-14 w-14 object-contain sm:h-18 sm:w-18"
                      />
                      {!(gridMode === '3x4' && level === 2) && (
                        <span className="mt-1 text-xs font-extrabold text-slate-700 sm:text-sm">
                          {card.item.word}
                        </span>
                      )}
                    </>
                  ) : (
                    <Sparkles
                      className="h-9 w-9 text-white/90"
                      style={{ transform: 'rotateY(180deg)' }}
                    />
                  )}
                </motion.button>
              );
            })}
          </div>
        </div>
      )}

      {/* LEVEL 3: "MÓN NÀO BIẾN MẤT?" */}
      {level === 3 && (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-between gap-3 px-4 pt-1 pb-5">
          {/* Status / Countdown Banner */}
          <div className="flex items-center gap-3 rounded-3xl bg-white/90 px-5 py-2 shadow-sm">
            {phase === 'memorize' ? (
              <>
                <span className="text-base font-extrabold text-sky-900 sm:text-xl">
                  Bé hãy nhìn kỹ và ghi nhớ nhé!
                </span>
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-400 text-lg font-extrabold text-amber-950">
                  {countdown}
                </span>
              </>
            ) : (
              <span className="text-base font-extrabold text-rose-700 sm:text-xl">
                Úm ba la! Món nào vừa biến mất nhỉ?
              </span>
            )}
          </div>

          {/* Stage with Curtain */}
          <div className="relative flex w-full max-w-3xl flex-1 items-center justify-center overflow-hidden rounded-[2rem] border-4 border-white bg-white/85 p-4 shadow-xl">
            <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-8">
              {missingRound.shownItems.map((item) => {
                const hiddenNow =
                  phase === 'guess' && item.id === missingRound.missingItem.id;
                return (
                  <div
                    key={item.id}
                    className={`flex h-28 w-28 items-center justify-center rounded-3xl border-2 p-3 sm:h-32 sm:w-32 ${
                      hiddenNow
                        ? 'border-dashed border-amber-400 bg-amber-50'
                        : 'border-sky-100 bg-sky-50/70'
                    }`}
                  >
                    {hiddenNow ? (
                      <HelpCircle className="h-14 w-14 animate-bounce text-amber-500" />
                    ) : (
                      <img
                        src={item.imagePath}
                        alt={item.word}
                        className="h-full w-full object-contain"
                      />
                    )}
                  </div>
                );
              })}
            </div>

            {/* Curtain sliding down smoothly */}
            <AnimatePresence>
              {phase === 'curtain' && (
                <motion.div
                  initial={{ y: '-100%' }}
                  animate={{ y: 0 }}
                  exit={{ y: '-100%' }}
                  transition={{ duration: 0.35, ease: 'easeInOut' }}
                  className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-gradient-to-b from-indigo-500 to-sky-500 text-white"
                >
                  <Sparkles className="h-14 w-14 animate-spin" />
                  <p className="mt-2 text-2xl font-extrabold">Úm ba la...</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* 3 Answer Choices below */}
          <div className="flex items-center justify-center gap-4">
            {missingRound.options.map((opt) => (
              <motion.button
                key={opt.id}
                type="button"
                disabled={phase !== 'guess'}
                whileTap={phase === 'guess' ? { scale: 0.92 } : undefined}
                animate={
                  shakeId === opt.id ? { x: [0, -10, 10, -8, 8, 0] } : { x: 0 }
                }
                onClick={() => handleGuessMissing(opt)}
                className={`flex h-24 w-28 flex-col items-center justify-center rounded-3xl border-4 border-white bg-white p-2 shadow-lg transition sm:h-28 sm:w-32 ${
                  phase === 'guess'
                    ? 'hover:border-amber-300'
                    : 'cursor-not-allowed opacity-45'
                }`}
              >
                <img
                  src={opt.imagePath}
                  alt={opt.word}
                  className="h-14 w-14 object-contain sm:h-16 sm:w-16"
                />
                <span className="mt-1 truncate text-xs font-extrabold text-slate-800 sm:text-sm">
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
