import { AnimatePresence, motion } from 'framer-motion';
import { HelpCircle, Music2, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { GameShell } from '../../components/ui/GameShell';
import { audioEngine } from '../../core/audioEngine';
import {
  pickDistractors,
  pickNonRepeating,
  shuffleArray,
} from '../../core/gameUtils';
import type { Level, VocabItem } from '../../core/types';
import { VOCABULARY_ITEMS } from '../../data/vocabulary';
import { xylophoneSynth } from '../music/xylophoneSynth';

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

interface SimonPadSpec {
  id: number;
  label: string;
  noteIndex: number;
  baseClass: string;
  litClass: string;
}

const SIMON_PADS: ReadonlyArray<SimonPadSpec> = [
  {
    id: 0,
    label: 'Đỏ • Đồ',
    noteIndex: 0,
    baseClass: 'bg-rose-400 border-rose-500 text-white',
    litClass: 'bg-rose-200 border-white ring-4 ring-rose-400 scale-105 text-rose-900',
  },
  {
    id: 1,
    label: 'Vàng • Mi',
    noteIndex: 2,
    baseClass: 'bg-amber-400 border-amber-500 text-amber-950',
    litClass: 'bg-amber-100 border-white ring-4 ring-amber-400 scale-105 text-amber-900',
  },
  {
    id: 2,
    label: 'Xanh Lá • Son',
    noteIndex: 4,
    baseClass: 'bg-emerald-400 border-emerald-500 text-white',
    litClass: 'bg-emerald-200 border-white ring-4 ring-emerald-400 scale-105 text-emerald-900',
  },
  {
    id: 3,
    label: 'Xanh Biển • Đố',
    noteIndex: 7,
    baseClass: 'bg-sky-400 border-sky-500 text-white',
    litClass: 'bg-sky-200 border-white ring-4 ring-sky-400 scale-105 text-sky-900',
  },
];

function buildSimonSequence(length: number): number[] {
  const seq: number[] = [];
  for (let i = 0; i < length; i += 1) {
    seq.push(Math.floor(Math.random() * SIMON_PADS.length));
  }
  return seq;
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
 * Module 3: Memory Training across Levels 1-3, single-viewport responsive for 20:9 phones.
 */
export function MemoryModule({
  level,
  totalStars,
  onChangeLevel,
  onEarnStar,
  onBackHome,
}: MemoryModuleProps) {
  const [memoryGame, setMemoryGame] = useState<'classic' | 'simon'>('classic');
  const [gridMode, setGridMode] = useState<'2x3' | '3x4'>('2x3');
  const [cards, setCards] = useState<MemoryCard[]>(() =>
    buildCardDeck(level === 1 ? 2 : 3, new Set()),
  );
  const [lockedBoard, setLockedBoard] = useState(false);

  const [missingRound, setMissingRound] = useState<MissingRound>(() =>
    buildMissingRound(null),
  );
  const [phase, setPhase] = useState<'memorize' | 'curtain' | 'guess'>('memorize');
  const [countdown, setCountdown] = useState(5);
  const [shakeId, setShakeId] = useState<string | null>(null);

  const [simonSeq, setSimonSeq] = useState<number[]>(() =>
    buildSimonSequence(level === 1 ? 2 : level === 2 ? 3 : 4),
  );
  const [simonPhase, setSimonPhase] = useState<'showing' | 'input'>('showing');
  const [simonInputIdx, setSimonInputIdx] = useState(0);
  const [litPadId, setLitPadId] = useState<number | null>(null);
  const [simonPlaybackToken, setSimonPlaybackToken] = useState(0);

  const prevIdsRef = useRef<Set<string>>(new Set());
  const guessLockRef = useRef(false);
  const simonTimersRef = useRef<number[]>([]);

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

  const clearSimonTimers = useCallback(() => {
    for (const id of simonTimersRef.current) {
      window.clearTimeout(id);
    }
    simonTimersRef.current = [];
  }, []);

  const resetSimonRound = useCallback(
    (targetLevel: Level) => {
      clearSimonTimers();
      const len = targetLevel === 1 ? 2 : targetLevel === 2 ? 3 : 4;
      setSimonSeq(buildSimonSequence(len));
      setSimonInputIdx(0);
      setSimonPhase('showing');
      setLitPadId(null);
      setSimonPlaybackToken((t) => t + 1);
    },
    [clearSimonTimers],
  );

  const getPromptKey = useCallback(() => {
    if (memoryGame === 'simon') {
      return 'instructions/memory_simon' as const;
    }
    if (level === 1 || level === 2) {
      return 'instructions/memory_match' as const;
    }
    return phase === 'guess'
      ? ('instructions/memory_missing' as const)
      : ('instructions/memory_watch' as const);
  }, [memoryGame, level, phase]);

  useEffect(() => {
    // Only auto-narrate on memorize/guess transitions (not during the 0.8s curtain slide)
    if (memoryGame === 'classic' && level === 3 && phase === 'curtain') {
      return;
    }
    return audioEngine.scheduleAutoNarrate(getPromptKey(), 200);
  }, [memoryGame, level, phase, missingRound.missingItem.id, getPromptKey]);

  useEffect(() => {
    if (memoryGame !== 'simon') {
      clearSimonTimers();
      return;
    }
    clearSimonTimers();

    const initialDelay = 650;
    const stepMs = 680;
    simonSeq.forEach((padId, idx) => {
      const startAt = initialDelay + idx * stepMs;
      const t1 = window.setTimeout(() => {
        setLitPadId(padId);
        const pad = SIMON_PADS[padId];
        if (pad) {
          xylophoneSynth.playNote(pad.noteIndex, 0.82);
        }
      }, startAt);
      const t2 = window.setTimeout(() => {
        setLitPadId((curr) => (curr === padId ? null : curr));
      }, startAt + 420);
      simonTimersRef.current.push(t1, t2);
    });

    const finishAt = initialDelay + simonSeq.length * stepMs + 120;
    const doneTimer = window.setTimeout(() => {
      setLitPadId(null);
      setSimonPhase('input');
    }, finishAt);
    simonTimersRef.current.push(doneTimer);

    return clearSimonTimers;
  }, [memoryGame, simonSeq, simonPlaybackToken, clearSimonTimers]);

  const handleSwitchLevel = (nextLevel: Level) => {
    onChangeLevel(nextLevel);
    if (memoryGame === 'simon') {
      resetSimonRound(nextLevel);
      return;
    }
    if (nextLevel === 1 || nextLevel === 2) {
      resetCardRound(nextLevel, gridMode);
    } else {
      startMissingRound(null);
    }
  };

  const handleSwitchMemoryGame = (nextGame: 'classic' | 'simon') => {
    audioEngine.playSfx('sfx/click');
    setMemoryGame(nextGame);
    if (nextGame === 'simon') {
      resetSimonRound(level);
    } else if (level === 1 || level === 2) {
      resetCardRound(level, gridMode);
    } else {
      startMissingRound(null);
    }
  };

  const handleSwitchGridMode = (nextMode: '2x3' | '3x4') => {
    audioEngine.playSfx('sfx/click');
    setGridMode(nextMode);
    resetCardRound(level, nextMode);
  };

  useEffect(() => {
    if (memoryGame !== 'classic' || level !== 3 || phase !== 'memorize') {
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
  }, [memoryGame, level, phase]);

  const speakPrompt = useCallback(() => {
    void audioEngine.playVoice(getPromptKey());
  }, [getPromptKey]);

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

  const handleTapSimonPad = (padId: number) => {
    if (memoryGame !== 'simon' || simonPhase !== 'input') return;
    const pad = SIMON_PADS[padId];
    if (!pad) return;

    setLitPadId(padId);
    xylophoneSynth.playNote(pad.noteIndex, 0.85);
    window.setTimeout(() => {
      setLitPadId((curr) => (curr === padId ? null : curr));
    }, 260);

    const expected = simonSeq[simonInputIdx];
    if (padId === expected) {
      const nextIdx = simonInputIdx + 1;
      if (nextIdx >= simonSeq.length) {
        setSimonPhase('showing');
        audioEngine.playSfx('sfx/correct');
        onEarnStar(1);
        window.setTimeout(() => {
          resetSimonRound(level);
        }, 700);
      } else {
        setSimonInputIdx(nextIdx);
      }
      return;
    }

    audioEngine.playSfx('sfx/gentle-try');
    void audioEngine.playVoice('prompts/thu_lai');
    setSimonPhase('showing');
    setSimonInputIdx(0);
    setShakeId(`simon-${padId}`);
    window.setTimeout(() => {
      setShakeId(null);
      setSimonPlaybackToken((t) => t + 1);
    }, 550);
  };

  const gridClass =
    level === 1
      ? 'grid-cols-2 grid-rows-2 max-w-md'
      : gridMode === '2x3'
        ? 'grid-cols-3 grid-rows-2 max-w-2xl'
        : 'grid-cols-4 grid-rows-3 max-w-3xl';

  return (
    <GameShell
      title="Luyện Trí Nhớ"
      titleColorClass="text-sky-900"
      bgClassName="bg-gradient-to-br from-sky-50 via-cyan-50 to-indigo-50"
      level={level}
      totalStars={totalStars}
      progressText={
        memoryGame === 'simon'
          ? `${simonInputIdx}/${simonSeq.length}`
          : undefined
      }
      onChangeLevel={handleSwitchLevel}
      onRepeatPrompt={speakPrompt}
      onBackHome={onBackHome}
    >
      {/* Mode selector pill */}
      <div className="mb-1 flex shrink-0 items-center justify-center gap-1.5">
        <button
          type="button"
          onClick={() => handleSwitchMemoryGame('classic')}
          className={`rounded-2xl px-3 py-1 text-xs font-extrabold shadow-xs md:text-sm ${
            memoryGame === 'classic'
              ? 'bg-sky-500 text-white'
              : 'bg-white text-slate-700'
          }`}
        >
          {level === 3 ? 'Món Nào Biến Mất' : 'Lật Thẻ Hình'}
        </button>
        <button
          type="button"
          onClick={() => handleSwitchMemoryGame('simon')}
          className={`flex items-center gap-1 rounded-2xl px-3 py-1 text-xs font-extrabold shadow-xs md:text-sm ${
            memoryGame === 'simon'
              ? 'bg-violet-500 text-white'
              : 'bg-white text-slate-700'
          }`}
        >
          <Music2 className="h-3.5 w-3.5" />
          Đèn Nhạc Trí Nhớ
        </button>
      </div>

      {/* SIMON MINI MODE */}
      {memoryGame === 'simon' && (
        <div className="flex min-h-0 w-full max-w-2xl flex-1 flex-col items-center justify-between gap-2">
          <div className="flex shrink-0 items-center gap-2 rounded-2xl bg-white/90 px-4 py-1 shadow-xs">
            <span className="text-xs font-extrabold text-violet-900 md:text-base">
              {simonPhase === 'showing'
                ? `Bé nhìn kỹ ${simonSeq.length} đèn phát sáng nhé...`
                : `Đến lượt bé rồi! Bấm đúng ${simonSeq.length} đèn nào!`}
            </span>
            <button
              type="button"
              onClick={() => {
                setSimonPhase('showing');
                setSimonInputIdx(0);
                setLitPadId(null);
                setSimonPlaybackToken((t) => t + 1);
              }}
              className="rounded-xl bg-violet-100 px-2.5 py-0.5 text-xs font-extrabold text-violet-800 hover:bg-violet-200"
            >
              Xem lại
            </button>
          </div>

          <div className="grid min-h-0 w-full flex-1 grid-cols-2 grid-rows-2 gap-3 pb-1 md:gap-5">
            {SIMON_PADS.map((pad) => {
              const isLit = litPadId === pad.id;
              return (
                <motion.button
                  key={pad.id}
                  type="button"
                  disabled={simonPhase !== 'input'}
                  whileTap={simonPhase === 'input' ? { scale: 0.94 } : undefined}
                  animate={
                    shakeId === `simon-${pad.id}`
                      ? { x: [0, -10, 10, -8, 8, 0] }
                      : { x: 0 }
                  }
                  onClick={() => handleTapSimonPad(pad.id)}
                  className={`flex min-h-0 flex-col items-center justify-center rounded-3xl border-4 shadow-lg transition-all ${
                    isLit ? pad.litClass : pad.baseClass
                  }`}
                >
                  <Music2 className="h-8 w-8 md:h-12 md:w-12" />
                  <span className="mt-1 text-base font-extrabold md:text-2xl">
                    {pad.label}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </div>
      )}

      {/* LEVEL 1 & 2: FLIP-CARD MATCHING */}
      {memoryGame === 'classic' && (level === 1 || level === 2) && (
        <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-between gap-2">
          {level === 2 && (
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleSwitchGridMode('2x3')}
                className={`rounded-2xl px-3 py-1 text-xs font-extrabold shadow-xs md:text-sm ${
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
                className={`rounded-2xl px-3 py-1 text-xs font-extrabold shadow-xs md:text-sm ${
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
            className={`grid min-h-0 w-full flex-1 gap-2 md:gap-3 ${gridClass}`}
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
                  className={`flex min-h-0 h-full w-full flex-col items-center justify-center rounded-2xl border-4 p-1.5 shadow-md transition-colors md:rounded-3xl md:p-2 ${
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
                        className="min-h-0 flex-1 max-h-[70%] w-auto object-contain"
                      />
                      {!(gridMode === '3x4' && level === 2) && (
                        <span className="mt-0.5 shrink-0 truncate text-[11px] font-extrabold text-slate-700 md:text-sm">
                          {card.item.word}
                        </span>
                      )}
                    </>
                  ) : (
                    <Sparkles
                      className="h-7 w-7 text-white/90 md:h-9 md:w-9"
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
      {memoryGame === 'classic' && level === 3 && (
        <div className="flex min-h-0 w-full max-w-3xl flex-1 flex-col items-center justify-between gap-2">
          <div className="flex shrink-0 items-center gap-2.5 rounded-2xl bg-white/90 px-4 py-1 shadow-xs">
            {phase === 'memorize' ? (
              <>
                <span className="text-sm font-extrabold text-sky-900 md:text-lg">
                  Bé hãy nhìn kỹ và ghi nhớ nhé!
                </span>
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-400 text-sm font-extrabold text-amber-950 md:h-8 md:w-8 md:text-base">
                  {countdown}
                </span>
              </>
            ) : (
              <span className="text-sm font-extrabold text-rose-700 md:text-lg">
                Úm ba la! Món nào vừa biến mất nhỉ?
              </span>
            )}
          </div>

          {/* Top showcase strictly h-[34dvh] with object-contain preventing top/bottom crop */}
          <div className="relative flex h-[34dvh] w-full shrink-0 items-center justify-center overflow-hidden rounded-3xl border-4 border-white bg-white/85 px-4 py-2 shadow-lg">
            <div className="flex h-full w-full items-center justify-center gap-3 md:gap-6">
              {missingRound.shownItems.map((item) => {
                const hiddenNow =
                  phase === 'guess' && item.id === missingRound.missingItem.id;
                return (
                  <div
                    key={item.id}
                    className={`flex h-full max-h-[28dvh] aspect-square items-center justify-center rounded-2xl border-2 p-2 md:rounded-3xl ${
                      hiddenNow
                        ? 'border-dashed border-amber-400 bg-amber-50'
                        : 'border-sky-100 bg-sky-50/70'
                    }`}
                  >
                    {hiddenNow ? (
                      <HelpCircle className="h-10 w-10 animate-bounce text-amber-500 md:h-12 md:w-12" />
                    ) : (
                      <img
                        src={item.imagePath}
                        alt={item.word}
                        className="max-h-full w-auto object-contain p-2"
                      />
                    )}
                  </div>
                );
              })}
            </div>

            <AnimatePresence>
              {phase === 'curtain' && (
                <motion.div
                  initial={{ y: '-100%' }}
                  animate={{ y: 0 }}
                  exit={{ y: '-100%' }}
                  transition={{ duration: 0.35, ease: 'easeInOut' }}
                  className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-gradient-to-b from-indigo-500 to-sky-500 text-white"
                >
                  <Sparkles className="h-10 w-10 animate-spin" />
                  <p className="mt-1 text-lg font-extrabold md:text-2xl">
                    Úm ba la...
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Bottom 3 answer choices strictly h-[32dvh] */}
          <div className="grid h-[32dvh] w-full max-w-2xl shrink-0 grid-cols-3 gap-3">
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
                className={`flex h-full min-h-0 flex-col items-center justify-center rounded-3xl border-4 border-white bg-white p-2 shadow-lg transition ${
                  phase === 'guess'
                    ? 'hover:border-amber-300'
                    : 'cursor-not-allowed opacity-45'
                }`}
              >
                <img
                  src={opt.imagePath}
                  alt={opt.word}
                  className="min-h-0 flex-1 max-h-full w-auto object-contain p-1"
                />
                <span className="mt-1 shrink-0 truncate text-xs font-extrabold text-slate-800 md:text-sm">
                  {opt.word}
                </span>
              </motion.button>
            ))}
          </div>
        </div>
      )}
    </GameShell>
  );
}
