import { AnimatePresence, motion } from 'framer-motion';
import { Check, Music2, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { GameShell } from '../../components/ui/GameShell';
import { NormalizedItemCard } from '../../components/ui/NormalizedItemCard';
import { audioEngine } from '../../core/audioEngine';
import { pickDistractors, shuffleArray } from '../../core/gameUtils';
import { SmartDeck } from '../../core/smartDeck';
import type { Level, VocabItem } from '../../core/types';
import { VOCABULARY_ITEMS } from '../../data/vocabulary';
import { xylophoneSynth } from '../music/xylophoneSynth';

export interface MemoryModuleProps {
  level: Level;
  totalStars: number;
  isPaused?: boolean;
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
  roundUid: string;
  shownItems: VocabItem[];
  missingItem: VocabItem;
  options: VocabItem[];
}

type MissingPhase = 'IDLE_INTRO' | 'MEMORIZING' | 'GUESSING' | 'FEEDBACK';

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

function buildCardDeck(
  pairCount: number,
  vocabDeck: SmartDeck<VocabItem>,
): MemoryCard[] {
  const picked: VocabItem[] = [];
  const seenIds = new Set<string>();
  let guard = 0;
  while (picked.length < pairCount && guard < 40) {
    guard += 1;
    const candidate = vocabDeck.next();
    if (!seenIds.has(candidate.id)) {
      seenIds.add(candidate.id);
      picked.push(candidate);
    }
  }
  const doubled = picked.flatMap((item) => [
    { uid: `${item.id}-a`, item, flipped: false, matched: false },
    { uid: `${item.id}-b`, item, flipped: false, matched: false },
  ]);
  return shuffleArray(doubled);
}

function buildMissingRound(missingDeck: SmartDeck<VocabItem>): MissingRound {
  const count = Math.random() < 0.5 ? 3 : 4;
  const missingItem = missingDeck.next();
  const others = pickDistractors(
    VOCABULARY_ITEMS,
    missingItem.id,
    count - 1,
    (v) => v.id,
  );
  const shownItems = shuffleArray([missingItem, ...others]);
  const shownIdSet = new Set(shownItems.map((s) => s.id));

  // Strict guarantee: 2 distractors MUST NOT be among shownItems
  const hiddenDistractorPool = VOCABULARY_ITEMS.filter(
    (v) => !shownIdSet.has(v.id),
  );
  const distractors = pickDistractors(
    hiddenDistractorPool,
    missingItem.id,
    2,
    (v) => v.id,
  );
  const options = shuffleArray([missingItem, ...distractors]);

  return {
    roundUid: `${missingItem.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    shownItems,
    missingItem,
    options,
  };
}

/**
 * Module 3: Memory Training across Levels 1-3 with 4-phase Missing Object state machine
 * and pause-safe timer when reward/parent overlays are open.
 */
export function MemoryModule({
  level,
  totalStars,
  isPaused = false,
  onChangeLevel,
  onEarnStar,
  onBackHome,
}: MemoryModuleProps) {
  const [cardVocabDeck] = useState(
    () =>
      new SmartDeck(VOCABULARY_ITEMS, {
        getId: (v) => v.id,
        groupBy: (v) => v.category,
      }),
  );
  const [missingVocabDeck] = useState(
    () =>
      new SmartDeck(VOCABULARY_ITEMS, {
        getId: (v) => v.id,
        groupBy: (v) => v.category,
      }),
  );

  const [memoryGame, setMemoryGame] = useState<'classic' | 'simon'>('classic');
  const [gridMode, setGridMode] = useState<'2x3' | '3x4'>('2x3');
  const [cards, setCards] = useState<MemoryCard[]>(() =>
    buildCardDeck(level === 1 ? 2 : 3, cardVocabDeck),
  );
  const [lockedBoard, setLockedBoard] = useState(false);

  const [missingRound, setMissingRound] = useState<MissingRound>(() =>
    buildMissingRound(missingVocabDeck),
  );
  const [missingPhase, setMissingPhase] = useState<MissingPhase>('IDLE_INTRO');
  const [curtainVisible, setCurtainVisible] = useState(false);
  const [memorizeTotalMs, setMemorizeTotalMs] = useState(() =>
    missingRound.shownItems.length <= 3 ? 8000 : 10000,
  );
  const [memorizeRemainingMs, setMemorizeRemainingMs] = useState(() =>
    missingRound.shownItems.length <= 3 ? 8000 : 10000,
  );
  const [shakeId, setShakeId] = useState<string | null>(null);

  const [simonSeq, setSimonSeq] = useState<number[]>(() =>
    buildSimonSequence(level === 1 ? 2 : level === 2 ? 3 : 4),
  );
  const [simonPhase, setSimonPhase] = useState<'showing' | 'input'>('showing');
  const [simonInputIdx, setSimonInputIdx] = useState(0);
  const [litPadId, setLitPadId] = useState<number | null>(null);
  const [simonPlaybackToken, setSimonPlaybackToken] = useState(0);

  const guessLockRef = useRef(false);
  const mountedRef = useRef(true);
  const simonTimersRef = useRef<number[]>([]);
  const curtainTimerRef = useRef<number | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (curtainTimerRef.current !== null) {
        window.clearTimeout(curtainTimerRef.current);
      }
    };
  }, []);

  const resetCardRound = useCallback(
    (targetLevel: Level, targetGrid: '2x3' | '3x4') => {
      const pairs = targetLevel === 1 ? 2 : targetGrid === '2x3' ? 3 : 6;
      setCards(buildCardDeck(pairs, cardVocabDeck));
      setLockedBoard(false);
    },
    [cardVocabDeck],
  );

  const startMissingRound = useCallback(() => {
    if (curtainTimerRef.current !== null) {
      window.clearTimeout(curtainTimerRef.current);
      curtainTimerRef.current = null;
    }
    guessLockRef.current = false;
    const nextRound = buildMissingRound(missingVocabDeck);
    const totalMs = nextRound.shownItems.length <= 3 ? 8000 : 10000;
    setMissingRound(nextRound);
    setCurtainVisible(false);
    setMemorizeTotalMs(totalMs);
    setMemorizeRemainingMs(totalMs);
    setMissingPhase('IDLE_INTRO');
  }, [missingVocabDeck]);

  const enterGuessingPhase = useCallback(() => {
    if (curtainTimerRef.current !== null) {
      window.clearTimeout(curtainTimerRef.current);
    }
    audioEngine.stopVoice();
    audioEngine.playSfx('sfx/pop');
    setCurtainVisible(true);
    setMissingPhase('GUESSING');
    curtainTimerRef.current = window.setTimeout(() => {
      curtainTimerRef.current = null;
      if (!mountedRef.current) return;
      setCurtainVisible(false);
      void audioEngine.playVoiceAsync('instructions/memory_missing');
    }, 400);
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
    return missingPhase === 'GUESSING'
      ? ('instructions/memory_missing' as const)
      : ('instructions/memory_watch' as const);
  }, [memoryGame, level, missingPhase]);

  // Narration for Flip Cards (L1/L2) & Simon
  useEffect(() => {
    if (isPaused) {
      return;
    }
    if (memoryGame === 'classic' && level === 3) {
      return;
    }
    return audioEngine.scheduleAutoNarrate(getPromptKey(), 200);
  }, [isPaused, memoryGame, level, getPromptKey]);

  // Level 3 IDLE_INTRO Phase: wait for !isPaused, speak instruction cleanly, then transition to MEMORIZING
  useEffect(() => {
    if (
      isPaused ||
      memoryGame !== 'classic' ||
      level !== 3 ||
      missingPhase !== 'IDLE_INTRO'
    ) {
      return;
    }

    let cancelled = false;
    const delayTimer = window.setTimeout(() => {
      if (cancelled) return;
      const sessionAtStart = audioEngine.getPlaybackSessionId() + 1;
      void audioEngine.playVoiceAsync('instructions/memory_watch').then(() => {
        if (
          cancelled ||
          !mountedRef.current ||
          audioEngine.getPlaybackSessionId() !== sessionAtStart
        ) {
          return;
        }
        const totalMs = missingRound.shownItems.length <= 3 ? 8000 : 10000;
        setMemorizeTotalMs(totalMs);
        setMemorizeRemainingMs(totalMs);
        setMissingPhase('MEMORIZING');
      });
    }, 200);

    return () => {
      cancelled = true;
      window.clearTimeout(delayTimer);
      audioEngine.stopVoice();
    };
  }, [
    isPaused,
    memoryGame,
    level,
    missingPhase,
    missingRound.roundUid,
    missingRound.shownItems.length,
  ]);

  // Level 3 MEMORIZING Phase: smooth 100ms countdown frozen when isPaused === true
  useEffect(() => {
    if (
      isPaused ||
      memoryGame !== 'classic' ||
      level !== 3 ||
      missingPhase !== 'MEMORIZING'
    ) {
      return;
    }

    const tick = window.setInterval(() => {
      setMemorizeRemainingMs((prev) => {
        const next = prev - 100;
        if (next <= 0) {
          window.clearInterval(tick);
          window.setTimeout(enterGuessingPhase, 0);
          return 0;
        }
        return next;
      });
    }, 100);

    return () => {
      window.clearInterval(tick);
    };
  }, [isPaused, memoryGame, level, missingPhase, enterGuessingPhase]);

  // Simon Mini playback effect
  useEffect(() => {
    if (isPaused || memoryGame !== 'simon') {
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
  }, [isPaused, memoryGame, simonSeq, simonPlaybackToken, clearSimonTimers]);

  const handleSwitchLevel = (nextLevel: Level) => {
    onChangeLevel(nextLevel);
    if (memoryGame === 'simon') {
      resetSimonRound(nextLevel);
      return;
    }
    if (nextLevel === 1 || nextLevel === 2) {
      resetCardRound(nextLevel, gridMode);
    } else {
      startMissingRound();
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
      startMissingRound();
    }
  };

  const handleSwitchGridMode = (nextMode: '2x3' | '3x4') => {
    audioEngine.playSfx('sfx/click');
    setGridMode(nextMode);
    resetCardRound(level, nextMode);
  };

  const speakPrompt = useCallback(() => {
    void audioEngine.playVoiceAsync(getPromptKey());
  }, [getPromptKey]);

  const handleFlipCard = (uid: string) => {
    if (lockedBoard || isPaused) return;

    const target = cards.find((c) => c.uid === uid);
    if (!target || target.flipped || target.matched) return;

    audioEngine.playSfx('sfx/pop');
    void audioEngine.playVoiceAsync(target.item.audioKey);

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
          if (!mountedRef.current) return;
          resetCardRound(level, gridMode);
          onEarnStar(1);
        }, 600);
      }
    } else {
      setLockedBoard(true);
      window.setTimeout(() => {
        if (!mountedRef.current) return;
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

  const handleGuessMissing = async (item: VocabItem) => {
    if (
      missingPhase !== 'GUESSING' ||
      curtainVisible ||
      guessLockRef.current ||
      isPaused
    ) {
      return;
    }

    if (item.id === missingRound.missingItem.id) {
      guessLockRef.current = true;
      setMissingPhase('FEEDBACK');
      audioEngine.playSfx('sfx/correct');

      const praiseKey = audioEngine.getRandomPraiseKey();
      const sessionAtStart = audioEngine.getPlaybackSessionId() + 1;
      await audioEngine.playSequenceAsync([
        praiseKey,
        missingRound.missingItem.audioKey,
      ]);

      if (
        !mountedRef.current ||
        audioEngine.getPlaybackSessionId() !== sessionAtStart
      ) {
        return;
      }

      await new Promise<void>((resolve) => {
        window.setTimeout(resolve, 500);
      });

      if (
        !mountedRef.current ||
        audioEngine.getPlaybackSessionId() !== sessionAtStart
      ) {
        return;
      }

      // Advance round into IDLE_INTRO BEFORE opening reward modal so TC1 stays on IDLE_INTRO
      startMissingRound();
      onEarnStar(1);
      return;
    }

    audioEngine.playSfx('sfx/gentle-try');
    void audioEngine.playVoiceAsync('prompts/thu_lai');
    setShakeId(item.id);
    window.setTimeout(() => setShakeId(null), 500);
  };

  const handleTapSimonPad = (padId: number) => {
    if (memoryGame !== 'simon' || simonPhase !== 'input' || isPaused) return;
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
        window.setTimeout(() => {
          if (!mountedRef.current) return;
          resetSimonRound(level);
          onEarnStar(1);
        }, 700);
      } else {
        setSimonInputIdx(nextIdx);
      }
      return;
    }

    audioEngine.playSfx('sfx/gentle-try');
    void audioEngine.playVoiceAsync('prompts/thu_lai');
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

  const memorizePct = Math.max(
    0,
    Math.min(100, (memorizeRemainingMs / memorizeTotalMs) * 100),
  );
  const memorizeSec = Math.ceil(memorizeRemainingMs / 1000);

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
      <div className="mb-1 flex shrink-0 items-center justify-center gap-1.5 short:mb-0">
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
                      <div className="flex aspect-square min-h-0 w-full max-w-[78%] flex-1 items-center justify-center p-1 sm:p-1.5">
                        <img
                          src={card.item.imagePath}
                          alt={card.item.word}
                          className="h-full w-full object-contain select-none pointer-events-none drop-shadow-sm"
                        />
                      </div>
                      {!(gridMode === '3x4' && level === 2) && (
                        <span className="mt-0.5 w-full shrink-0 truncate text-center text-sm leading-tight font-bold text-slate-700 sm:text-base">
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

      {/* LEVEL 3: "MÓN NÀO BIẾN MẤT?" (4-PHASE STATE MACHINE + CSS GRID NO CLIP) */}
      {memoryGame === 'classic' && level === 3 && (
        <AnimatePresence mode="wait">
          <motion.div
            key={missingRound.roundUid}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22 }}
            data-phase={missingPhase}
            className="flex min-h-0 w-full flex-1 flex-col items-center justify-between gap-2"
          >
            <div className="flex shrink-0 flex-wrap items-center justify-center gap-2 rounded-2xl bg-white/95 px-3.5 py-1 shadow-xs md:px-4">
              {missingPhase === 'IDLE_INTRO' && (
                <span className="text-xs font-extrabold text-sky-900 sm:text-sm md:text-base">
                  Bé nhìn thật kỹ các hình trên màn hình nhé!
                </span>
              )}

              {missingPhase === 'MEMORIZING' && (
                <>
                  <span className="text-xs font-extrabold text-sky-900 sm:text-sm md:text-base">
                    Ghi nhớ nào:
                  </span>
                  <div className="h-3 w-24 overflow-hidden rounded-full bg-sky-100 md:w-36">
                    <div
                      className="h-full rounded-full bg-amber-400 transition-[width] duration-100"
                      style={{ width: `${memorizePct}%` }}
                    />
                  </div>
                  <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-amber-400 px-1.5 text-xs font-extrabold text-amber-950 md:h-7 md:text-sm">
                    {memorizeSec}s
                  </span>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    onClick={enterGuessingPhase}
                    className="flex items-center gap-1 rounded-2xl bg-emerald-500 px-3 py-1 text-xs font-extrabold text-white shadow-xs hover:bg-emerald-600 md:text-sm"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Con nhớ rồi!
                  </motion.button>
                </>
              )}

              {missingPhase === 'GUESSING' && (
                <span className="text-xs font-extrabold text-rose-700 sm:text-sm md:text-lg">
                  Úm ba la! Món nào vừa biến mất nhỉ?
                </span>
              )}

              {missingPhase === 'FEEDBACK' && (
                <span className="text-xs font-extrabold text-emerald-700 sm:text-sm md:text-lg">
                  Đúng rồi! Đó là {missingRound.missingItem.word}! ✨
                </span>
              )}
            </div>

            {/* Responsive CSS Grid Showcase Tray (3 or 4 items, zero horizontal clipping) */}
            <div className="relative mx-auto w-full max-w-[94vw] shrink-0 overflow-hidden rounded-3xl border-4 border-white bg-white/95 px-3 py-2.5 shadow-md md:max-w-4xl short:py-1.5">
              <div
                className={`grid place-items-center gap-2 sm:gap-3 md:gap-4 ${
                  missingRound.shownItems.length <= 3 ? 'grid-cols-3' : 'grid-cols-4'
                }`}
              >
                {missingRound.shownItems.map((item) => {
                  const isTarget = item.id === missingRound.missingItem.id;
                  const hiddenNow = missingPhase === 'GUESSING' && isTarget;
                  const revealedFeedback = missingPhase === 'FEEDBACK' && isTarget;
                  return (
                    <NormalizedItemCard
                      key={item.id}
                      imagePath={item.imagePath}
                      state={
                        hiddenNow
                          ? 'hidden'
                          : revealedFeedback
                            ? 'correct'
                            : 'default'
                      }
                      colorClass="border-sky-100 bg-sky-50/70 shadow-xs"
                      className="aspect-square max-h-[26dvh] w-full min-w-0 short:max-h-[23dvh]"
                    />
                  );
                })}
              </div>

              <AnimatePresence>
                {curtainVisible && (
                  <motion.div
                    initial={{ y: '-100%' }}
                    animate={{ y: 0 }}
                    exit={{ y: '-100%' }}
                    transition={{ duration: 0.25, ease: 'easeInOut' }}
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

            {/* Bottom 3 Answer Choices using NormalizedItemCard */}
            <div className="mx-auto grid w-full max-w-[90vw] shrink-0 grid-cols-3 gap-3 md:max-w-3xl">
              {missingRound.options.map((opt) => {
                const canPick = missingPhase === 'GUESSING' && !curtainVisible;
                const isRevealedCorrect =
                  missingPhase === 'FEEDBACK' &&
                  opt.id === missingRound.missingItem.id;
                const cardState = isRevealedCorrect
                  ? 'correct'
                  : shakeId === opt.id
                    ? 'wrong'
                    : !canPick
                      ? 'disabled'
                      : 'default';

                return (
                  <NormalizedItemCard
                    key={opt.id}
                    imagePath={opt.imagePath}
                    label={opt.word}
                    state={cardState}
                    disabled={!canPick}
                    onClick={() => void handleGuessMissing(opt)}
                    className="h-[min(30dvh,164px)] max-h-[30dvh] w-full short:h-[104px] short:max-h-[27dvh]"
                  />
                );
              })}
            </div>
          </motion.div>
        </AnimatePresence>
      )}
    </GameShell>
  );
}
