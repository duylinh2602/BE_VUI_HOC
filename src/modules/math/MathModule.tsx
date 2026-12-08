import { AnimatePresence, motion } from 'framer-motion';
import { useCallback, useEffect, useRef, useState } from 'react';
import { GameShell } from '../../components/ui/GameShell';
import { audioEngine } from '../../core/audioEngine';
import { pickDistractors, shuffleArray } from '../../core/gameUtils';
import { SmartDeck } from '../../core/smartDeck';
import type { Level } from '../../core/types';
import { getMathVisualItem, MATH_COUNTABLE_IDS } from '../../data/mathLevels';
import { xylophoneSynth } from '../music/xylophoneSynth';

export interface MathModuleProps {
  level: Level;
  totalStars: number;
  onChangeLevel: (level: Level) => void;
  onEarnStar: (stars?: number) => void;
  onBackHome: () => void;
}

type MathQuestion =
  | {
      kind: 'count';
      signature: string;
      itemId: string;
      targetCount: number;
      options: number[];
    }
  | {
      kind: 'compare-qty';
      signature: string;
      itemId: string;
      leftCount: number;
      rightCount: number;
      askMode: 'more' | 'less';
      correctSide: 'left' | 'right';
    }
  | {
      kind: 'compare-size';
      signature: string;
      itemId: string;
      askMode: 'bigger' | 'smaller';
      leftSize: 'big' | 'small';
      correctSide: 'left' | 'right';
    }
  | {
      kind: 'compare-height';
      signature: string;
      itemId: string;
      askMode: 'tall' | 'short';
      leftTall: boolean;
      correctSide: 'left' | 'right';
    }
  | {
      kind: 'compare-length';
      signature: string;
      itemId: string;
      askMode: 'long' | 'short_len';
      leftLong: boolean;
      correctSide: 'left' | 'right';
    }
  | {
      kind: 'train';
      signature: string;
      sequence: number[];
      missingIndex: number;
      answer: number;
      options: number[];
    }
  | {
      kind: 'visual-op';
      signature: string;
      op: 'add' | 'subtract';
      itemId: string;
      left: number;
      right: number;
      answer: number;
      options: number[];
    };

const MATH_OP_SPECS: ReadonlyArray<{
  op: 'add' | 'subtract';
  left: number;
  right: number;
  answer: number;
}> = [
  { op: 'add', left: 1, right: 1, answer: 2 },
  { op: 'add', left: 2, right: 1, answer: 3 },
  { op: 'add', left: 1, right: 3, answer: 4 },
  { op: 'add', left: 2, right: 2, answer: 4 },
  { op: 'add', left: 3, right: 2, answer: 5 },
  { op: 'add', left: 1, right: 4, answer: 5 },
  { op: 'subtract', left: 3, right: 1, answer: 2 },
  { op: 'subtract', left: 4, right: 1, answer: 3 },
  { op: 'subtract', left: 4, right: 2, answer: 2 },
  { op: 'subtract', left: 5, right: 2, answer: 3 },
  { op: 'subtract', left: 5, right: 1, answer: 4 },
  { op: 'subtract', left: 3, right: 2, answer: 1 },
];

interface MathDecks {
  countL1: SmartDeck<{ c: number; id: string; sig: string }>;
  trainL2: SmartDeck<{ seq: number[]; missingIndex: number; sig: string }>;
  trainL3: SmartDeck<{ seq: number[]; missingIndex: number; sig: string }>;
  level2Kind: SmartDeck<'count' | 'compare-qty' | 'compare-size' | 'compare-height' | 'compare-length'>;
  countL2: SmartDeck<{ c: number; id: string; sig: string }>;
  qtyPair: SmartDeck<{ l: number; r: number; askMode: 'more' | 'less'; sig: string }>;
  item: SmartDeck<string>;
  opSpec: SmartDeck<(typeof MATH_OP_SPECS)[number]>;
}

function createMathDecks(): MathDecks {
  const l1Candidates = [1, 2, 3, 4, 5].flatMap((c) =>
    MATH_COUNTABLE_IDS.map((id) => ({ c, id, sig: `count-${c}-${id}` })),
  );
  const l2CountCandidates = [5, 6, 7, 8, 9, 10].flatMap((c) =>
    MATH_COUNTABLE_IDS.map((id) => ({ c, id, sig: `count-${c}-${id}` })),
  );
  const trainL2Specs = [
    [1, 2, 3, 4],
    [2, 3, 4, 5],
    [3, 4, 5, 6],
  ].flatMap((seq) =>
    [1, 2].map((missingIndex) => ({
      seq,
      missingIndex,
      sig: `train-${seq[0]}-${missingIndex}`,
    })),
  );
  const trainL3Specs = [
    [4, 5, 6, 7],
    [5, 6, 7, 8],
    [6, 7, 8, 9],
    [7, 8, 9, 10],
  ].flatMap((seq) =>
    [1, 2].map((missingIndex) => ({
      seq,
      missingIndex,
      sig: `train-${seq[0]}-${missingIndex}`,
    })),
  );
  const qtyPairs = (
    [
      [2, 5],
      [3, 7],
      [4, 8],
      [6, 3],
      [8, 4],
      [5, 2],
    ] as const
  ).flatMap(([l, r]) => [
    { l, r, askMode: 'more' as const, sig: `qty-more-${l}-${r}` },
    { l, r, askMode: 'less' as const, sig: `qty-less-${l}-${r}` },
  ]);

  return {
    countL1: new SmartDeck<{ c: number; id: string; sig: string }>(l1Candidates, {
      getId: (x) => x.sig,
      groupBy: (x) => String(x.c),
    }),
    trainL2: new SmartDeck(trainL2Specs, { getId: (x) => x.sig }),
    trainL3: new SmartDeck(trainL3Specs, { getId: (x) => x.sig }),
    level2Kind: new SmartDeck(
      [
        'count',
        'compare-qty',
        'compare-size',
        'compare-height',
        'compare-length',
      ] as const,
      { getId: (x) => x },
    ),
    countL2: new SmartDeck<{ c: number; id: string; sig: string }>(
      l2CountCandidates,
      {
        getId: (x) => x.sig,
        groupBy: (x) => String(x.c),
      },
    ),
    qtyPair: new SmartDeck<{
      l: number;
      r: number;
      askMode: 'more' | 'less';
      sig: string;
    }>(qtyPairs, {
      getId: (x) => x.sig,
      groupBy: (x) => x.askMode,
    }),
    item: new SmartDeck<string>(MATH_COUNTABLE_IDS, { getId: (x) => x }),
    opSpec: new SmartDeck(MATH_OP_SPECS, {
      getId: (s) => `${s.op}-${s.left}-${s.right}`,
      groupBy: (s) => s.op,
    }),
  };
}

function buildTrainQuestion(level: Level, decks: MathDecks): MathQuestion {
  const picked = level === 2 ? decks.trainL2.next() : decks.trainL3.next();
  const answer = picked.seq[picked.missingIndex];
  const pool = level === 2 ? [1, 2, 3, 4, 5, 6] : [4, 5, 6, 7, 8, 9, 10];
  const distractors = pickDistractors(pool, String(answer), 2, String);
  return {
    kind: 'train',
    signature: picked.sig,
    sequence: picked.seq,
    missingIndex: picked.missingIndex,
    answer,
    options: shuffleArray([answer, ...distractors]),
  };
}

function buildLevel2Question(decks: MathDecks): MathQuestion {
  const kind = decks.level2Kind.next();
  if (kind === 'count') {
    const picked = decks.countL2.next();
    const counts = [5, 6, 7, 8, 9, 10];
    const distractors = pickDistractors(counts, String(picked.c), 2, String);
    return {
      kind: 'count',
      signature: picked.sig,
      itemId: picked.id,
      targetCount: picked.c,
      options: shuffleArray([picked.c, ...distractors]),
    };
  }
  if (kind === 'compare-qty') {
    const itemId = decks.item.next();
    const picked = decks.qtyPair.next();
    const correctSide =
      picked.askMode === 'more'
        ? picked.l > picked.r
          ? 'left'
          : 'right'
        : picked.l < picked.r
          ? 'left'
          : 'right';
    return {
      kind: 'compare-qty',
      signature: picked.sig,
      itemId,
      leftCount: picked.l,
      rightCount: picked.r,
      askMode: picked.askMode,
      correctSide,
    };
  }
  if (kind === 'compare-size') {
    const itemId = decks.item.next();
    const askMode: 'bigger' | 'smaller' = Math.random() < 0.5 ? 'bigger' : 'smaller';
    const leftSize: 'big' | 'small' = Math.random() < 0.5 ? 'big' : 'small';
    const correctSide =
      askMode === 'bigger'
        ? leftSize === 'big'
          ? 'left'
          : 'right'
        : leftSize === 'small'
          ? 'left'
          : 'right';

    return {
      kind: 'compare-size',
      signature: `size-${itemId}-${askMode}-${leftSize}`,
      itemId,
      askMode,
      leftSize,
      correctSide,
    };
  }
  if (kind === 'compare-height') {
    const heightItems = ['cai-cay', 'ngoi-nha', 'ten-lua', 'con-gau'] as const;
    const itemId = heightItems[Math.floor(Math.random() * heightItems.length)];
    const askMode: 'tall' | 'short' = Math.random() < 0.5 ? 'tall' : 'short';
    const leftTall = Math.random() < 0.5;
    const correctSide =
      askMode === 'tall'
        ? leftTall
          ? 'left'
          : 'right'
        : !leftTall
          ? 'left'
          : 'right';
    return {
      kind: 'compare-height',
      signature: `height-${itemId}-${askMode}-${leftTall}`,
      itemId,
      askMode,
      leftTall,
      correctSide,
    };
  }

  const lengthItems = ['but-chi', 'tau-hoa', 'ca-rot', 'con-thuyen'] as const;
  const itemId = lengthItems[Math.floor(Math.random() * lengthItems.length)];
  const askMode: 'long' | 'short_len' = Math.random() < 0.5 ? 'long' : 'short_len';
  const leftLong = Math.random() < 0.5;
  const correctSide =
    askMode === 'long'
      ? leftLong
        ? 'left'
        : 'right'
      : !leftLong
        ? 'left'
        : 'right';
  return {
    kind: 'compare-length',
    signature: `len-${itemId}-${askMode}-${leftLong}`,
    itemId,
    askMode,
    leftLong,
    correctSide,
  };
}

function buildLevel3Question(decks: MathDecks): MathQuestion {
  const picked = decks.opSpec.next();
  const itemId = decks.item.next();
  const pool = [1, 2, 3, 4, 5];
  const distractors = pickDistractors(pool, String(picked.answer), 2, String);

  return {
    kind: 'visual-op',
    signature: `${picked.op}-${picked.left}-${picked.right}`,
    op: picked.op,
    itemId,
    left: picked.left,
    right: picked.right,
    answer: picked.answer,
    options: shuffleArray([picked.answer, ...distractors]),
  };
}

function buildMathQuestion(
  level: Level,
  decks: MathDecks,
  subMode: 'standard' | 'train' = 'standard',
): MathQuestion {
  if (level === 1) {
    const picked = decks.countL1.next();
    const distractors = pickDistractors([1, 2, 3, 4, 5], String(picked.c), 2, String);
    return {
      kind: 'count',
      signature: picked.sig,
      itemId: picked.id,
      targetCount: picked.c,
      options: shuffleArray([picked.c, ...distractors]),
    };
  }
  if (subMode === 'train') return buildTrainQuestion(level, decks);
  if (level === 2) return buildLevel2Question(decks);
  return buildLevel3Question(decks);
}

/**
 * Module 2: Math & Counting across Levels 1-3, engineered to never clip bottom answer keys
 * even on 360px-420px tall 20:9 landscape phones.
 */
export function MathModule({
  level,
  totalStars,
  onChangeLevel,
  onEarnStar,
  onBackHome,
}: MathModuleProps) {
  const [mathDecks] = useState(createMathDecks);
  const [mathSubMode, setMathSubMode] = useState<'standard' | 'train'>('standard');
  const [question, setQuestion] = useState<MathQuestion>(() =>
    buildMathQuestion(level, mathDecks, 'standard'),
  );
  const [tappedIndices, setTappedIndices] = useState<number[]>([]);
  const [trainFilled, setTrainFilled] = useState(false);
  const [shakeKey, setShakeKey] = useState<string | null>(null);
  const [roundCount, setRoundCount] = useState(0);
  const answerLockRef = useRef(false);

  const handleLevelSwitch = (nextLevel: Level) => {
    answerLockRef.current = false;
    onChangeLevel(nextLevel);
    const nextSubMode = nextLevel === 1 ? 'standard' : mathSubMode;
    if (nextLevel === 1) {
      setMathSubMode('standard');
    }
    setQuestion(buildMathQuestion(nextLevel, mathDecks, nextSubMode));
    setTappedIndices([]);
    setTrainFilled(false);
    setRoundCount(0);
  };

  const handleSwitchSubMode = (nextMode: 'standard' | 'train') => {
    if (level === 1) return;
    audioEngine.playSfx('sfx/click');
    answerLockRef.current = false;
    setMathSubMode(nextMode);
    setTappedIndices([]);
    setTrainFilled(false);
    setQuestion(buildMathQuestion(level, mathDecks, nextMode));
  };

  const getPromptVoiceKey = useCallback(() => {
    if (question.kind === 'count') {
      return 'instructions/math_count' as const;
    }
    if (question.kind === 'train') {
      return 'instructions/math_train' as const;
    }
    if (question.kind === 'compare-qty') {
      return question.askMode === 'more'
        ? ('instructions/math_more' as const)
        : ('instructions/math_less' as const);
    }
    if (question.kind === 'compare-size') {
      return question.askMode === 'bigger'
        ? ('instructions/math_bigger' as const)
        : ('instructions/math_smaller' as const);
    }
    if (question.kind === 'compare-height') {
      return question.askMode === 'tall'
        ? ('instructions/math_tall' as const)
        : ('instructions/math_short' as const);
    }
    if (question.kind === 'compare-length') {
      return question.askMode === 'long'
        ? ('instructions/math_long' as const)
        : ('instructions/math_short_len' as const);
    }
    return question.op === 'add'
      ? ('instructions/math_add' as const)
      : ('instructions/math_sub' as const);
  }, [question]);

  const speakQuestionPrompt = useCallback(() => {
    void audioEngine.playVoice(getPromptVoiceKey());
  }, [getPromptVoiceKey]);

  useEffect(() => {
    return audioEngine.scheduleAutoNarrate(getPromptVoiceKey(), 200);
  }, [level, question.signature, getPromptVoiceKey]);

  const advanceQuestion = () => {
    setTappedIndices([]);
    setTrainFilled(false);
    setQuestion(buildMathQuestion(level, mathDecks, mathSubMode));
    answerLockRef.current = false;
  };

  const handleTapCountable = (idx: number) => {
    if (tappedIndices.includes(idx)) {
      const order = tappedIndices.indexOf(idx) + 1;
      audioEngine.playSfx('sfx/pop');
      void audioEngine.playVoice(`numbers/${order}`);
      return;
    }

    const next = [...tappedIndices, idx];
    setTappedIndices(next);
    audioEngine.playSfx('sfx/pop');
    void audioEngine.playVoice(`numbers/${next.length}`);
  };

  const handleCorrect = () => {
    if (answerLockRef.current) return;
    answerLockRef.current = true;
    audioEngine.playSfx('sfx/correct');
    const nextRound = roundCount + 1;
    if (nextRound >= 3) {
      setRoundCount(0);
      onEarnStar(1);
    } else {
      setRoundCount(nextRound);
      void audioEngine.playRandomPraise();
    }
    window.setTimeout(advanceQuestion, 650);
  };

  const handleWrong = (key: string) => {
    if (answerLockRef.current) return;
    audioEngine.playSfx('sfx/gentle-try');
    void audioEngine.playVoice('prompts/thu_lai');
    setShakeKey(key);
    window.setTimeout(() => setShakeKey(null), 500);
  };

  const itemAsset = getMathVisualItem(
    question.kind === 'train' ? 'tau-hoa' : question.itemId,
  );
  const countableBoxStyle = {
    width: 'clamp(48px, 14dvh, 96px)',
    height: 'clamp(48px, 14dvh, 96px)',
  };

  const handleTrainCorrect = () => {
    if (answerLockRef.current) return;
    answerLockRef.current = true;
    setTrainFilled(true);
    xylophoneSynth.playTrainWhistle(0.85);
    audioEngine.playSfx('sfx/correct');
    const nextRound = roundCount + 1;
    if (nextRound >= 3) {
      setRoundCount(0);
      onEarnStar(1);
    } else {
      setRoundCount(nextRound);
      void audioEngine.playRandomPraise();
    }
    window.setTimeout(advanceQuestion, 1050);
  };

  return (
    <GameShell
      title="Toán & Tập Đếm"
      titleColorClass="text-amber-900"
      bgClassName="bg-gradient-to-br from-amber-50 via-yellow-50 to-orange-50"
      level={level}
      totalStars={totalStars}
      progressText={`${roundCount}/3`}
      onChangeLevel={handleLevelSwitch}
      onRepeatPrompt={speakQuestionPrompt}
      onBackHome={onBackHome}
    >
      {level >= 2 && (
        <div className="mb-1 flex shrink-0 items-center justify-center gap-1.5">
          <button
            type="button"
            onClick={() => handleSwitchSubMode('standard')}
            className={`rounded-2xl px-3 py-1 text-xs font-extrabold shadow-xs md:text-sm ${
              mathSubMode === 'standard'
                ? 'bg-amber-500 text-white'
                : 'bg-white text-slate-700'
            }`}
          >
            {level === 2 ? 'Đếm & So Sánh' : 'Phép Tính'}
          </button>
          <button
            type="button"
            onClick={() => handleSwitchSubMode('train')}
            className={`rounded-2xl px-3 py-1 text-xs font-extrabold shadow-xs md:text-sm ${
              mathSubMode === 'train'
                ? 'bg-emerald-500 text-white'
                : 'bg-white text-slate-700'
            }`}
          >
            Đoàn Tàu Số
          </button>
        </div>
      )}
      {/* COUNTING QUESTION (Level 1 & Level 2) */}
      <AnimatePresence mode="wait">
        <motion.div
          key={question.signature}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.22 }}
          className="flex min-h-0 w-full flex-1 flex-col items-center justify-between"
        >
      {question.kind === 'count' && (
        <div className="flex min-h-0 w-full max-w-4xl flex-1 flex-col items-center justify-between gap-2">
          <p className="shrink-0 text-center text-sm font-extrabold text-amber-900 md:text-xl">
            Bé chạm từng {itemAsset.spokenPhrase} để đếm nhé!
          </p>

          <div className="flex min-h-0 w-full flex-1 items-center justify-center rounded-3xl border-4 border-white bg-white/85 px-4 py-2 shadow-md">
            <div
              className={
                question.targetCount <= 5
                  ? 'flex flex-nowrap items-center justify-center gap-2.5 md:gap-5'
                  : 'grid grid-cols-5 grid-rows-2 place-items-center gap-2 md:gap-4'
              }
            >
              {Array.from({ length: question.targetCount }).map((_, idx) => {
                const order = tappedIndices.indexOf(idx) + 1;
                const counted = order > 0;
                return (
                  <motion.button
                    key={idx}
                    type="button"
                    whileTap={{ scale: 0.9 }}
                    onClick={() => handleTapCountable(idx)}
                    style={countableBoxStyle}
                    className={`relative flex items-center justify-center rounded-2xl border-2 p-1.5 transition md:rounded-3xl md:border-4 ${
                      counted
                        ? 'border-emerald-400 bg-emerald-50 shadow-sm'
                        : 'border-amber-100 bg-amber-50/70'
                    }`}
                  >
                    <img
                      src={itemAsset.imagePath}
                      alt={itemAsset.word}
                      className="h-full w-full object-contain"
                    />
                    {counted && (
                      <span className="absolute -top-1.5 -right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-xs font-extrabold text-white shadow-sm md:h-7 md:w-7 md:text-sm">
                        {order}
                      </span>
                    )}
                  </motion.button>
                );
              })}
            </div>
          </div>

          {/* Reserved >= 28% height row for 3 number answer buttons */}
          <div className="flex h-[min(28dvh,92px)] shrink-0 items-center justify-center gap-4">
            {question.options.map((opt) => (
              <motion.button
                key={opt}
                type="button"
                whileTap={{ scale: 0.92 }}
                animate={
                  shakeKey === String(opt)
                    ? { x: [0, -10, 10, -8, 8, 0] }
                    : { x: 0 }
                }
                onClick={() =>
                  opt === question.targetCount
                    ? handleCorrect()
                    : handleWrong(String(opt))
                }
                className="flex h-full aspect-[4/3] items-center justify-center rounded-3xl border-4 border-white bg-amber-400 text-3xl font-extrabold text-amber-950 shadow-lg hover:bg-amber-300 md:text-5xl"
              >
                {opt}
              </motion.button>
            ))}
          </div>
        </div>
      )}

      {/* COMPARE QUANTITY (Level 2) */}
      {question.kind === 'compare-qty' && (
        <div className="flex min-h-0 w-full max-w-4xl flex-1 flex-col items-center justify-between gap-2">
          <p className="shrink-0 text-base font-extrabold text-amber-900 md:text-2xl">
            {question.askMode === 'more'
              ? 'Bên nào có NHIỀU HƠN?'
              : 'Bên nào có ÍT HƠN?'}
          </p>

          <div className="grid min-h-0 w-full flex-1 grid-cols-2 gap-3 md:gap-6">
            {(['left', 'right'] as const).map((side) => {
              const count =
                side === 'left' ? question.leftCount : question.rightCount;
              return (
                <motion.button
                  key={side}
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  animate={
                    shakeKey === side ? { x: [0, -10, 10, -8, 8, 0] } : { x: 0 }
                  }
                  onClick={() =>
                    side === question.correctSide
                      ? handleCorrect()
                      : handleWrong(side)
                  }
                  className="flex min-h-0 flex-wrap content-center items-center justify-center gap-1.5 rounded-3xl border-4 border-white bg-white/90 p-3 shadow-lg hover:border-amber-300 md:gap-3 md:p-5"
                >
                  {Array.from({ length: count }).map((_, i) => (
                    <img
                      key={i}
                      src={itemAsset.imagePath}
                      alt={itemAsset.word}
                      style={{
                        width: 'clamp(40px, 12dvh, 72px)',
                        height: 'clamp(40px, 12dvh, 72px)',
                      }}
                      className="object-contain"
                    />
                  ))}
                </motion.button>
              );
            })}
          </div>
        </div>
      )}

      {/* COMPARE SIZE (Level 2) */}
      {question.kind === 'compare-size' && (
        <div className="flex min-h-0 w-full max-w-3xl flex-1 flex-col items-center justify-between gap-2">
          <p className="shrink-0 text-base font-extrabold text-amber-900 md:text-2xl">
            {question.askMode === 'bigger'
              ? 'Hình nào TO HƠN?'
              : 'Hình nào NHỎ HƠN?'}
          </p>

          <div className="grid min-h-0 w-full flex-1 grid-cols-2 gap-4">
            {(['left', 'right'] as const).map((side) => {
              const isBig =
                (side === 'left' && question.leftSize === 'big') ||
                (side === 'right' && question.leftSize === 'small');
              return (
                <motion.button
                  key={side}
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  animate={
                    shakeKey === side ? { x: [0, -10, 10, -8, 8, 0] } : { x: 0 }
                  }
                  onClick={() =>
                    side === question.correctSide
                      ? handleCorrect()
                      : handleWrong(side)
                  }
                  className="flex min-h-0 items-center justify-center rounded-3xl border-4 border-white bg-white/90 p-4 shadow-lg hover:border-amber-300"
                >
                  <img
                    src={itemAsset.imagePath}
                    alt={itemAsset.word}
                    className={`object-contain ${
                      isBig
                        ? 'h-[min(42dvh,180px)] w-auto'
                        : 'h-[min(18dvh,76px)] w-auto'
                    }`}
                  />
                </motion.button>
              );
            })}
          </div>
        </div>
      )}

      {/* COMPARE HEIGHT (Level 2: Cao / Thấp) */}
      {question.kind === 'compare-height' && (
        <div className="flex min-h-0 w-full max-w-3xl flex-1 flex-col items-center justify-between gap-2">
          <p className="shrink-0 text-base font-extrabold text-amber-900 md:text-2xl">
            {question.askMode === 'tall'
              ? 'Hình nào CAO HƠN?'
              : 'Hình nào THẤP HƠN?'}
          </p>

          <div className="grid min-h-0 w-full flex-1 grid-cols-2 gap-4">
            {(['left', 'right'] as const).map((side) => {
              const isTall =
                (side === 'left' && question.leftTall) ||
                (side === 'right' && !question.leftTall);
              return (
                <motion.button
                  key={side}
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  animate={
                    shakeKey === side ? { x: [0, -10, 10, -8, 8, 0] } : { x: 0 }
                  }
                  onClick={() =>
                    side === question.correctSide
                      ? handleCorrect()
                      : handleWrong(side)
                  }
                  className="flex min-h-0 flex-col items-center justify-end rounded-3xl border-4 border-white bg-white/90 px-4 pt-3 pb-2 shadow-lg hover:border-amber-300"
                >
                  <div
                    className={`flex w-20 flex-col items-center justify-end rounded-t-2xl border-2 border-sky-200 bg-sky-50/80 p-1.5 transition md:w-28 ${
                      isTall ? 'h-[min(40dvh,185px)]' : 'h-[min(17dvh,78px)]'
                    }`}
                  >
                    <img
                      src={itemAsset.imagePath}
                      alt={itemAsset.word}
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-amber-300" />
                </motion.button>
              );
            })}
          </div>
        </div>
      )}

      {/* COMPARE LENGTH (Level 2: Dài / Ngắn) */}
      {question.kind === 'compare-length' && (
        <div className="flex min-h-0 w-full max-w-3xl flex-1 flex-col items-center justify-between gap-2">
          <p className="shrink-0 text-base font-extrabold text-amber-900 md:text-2xl">
            {question.askMode === 'long'
              ? 'Đồ vật nào DÀI HƠN?'
              : 'Đồ vật nào NGẮN HƠN?'}
          </p>

          <div className="grid min-h-0 w-full flex-1 grid-rows-2 gap-3">
            {(['left', 'right'] as const).map((side) => {
              const isLong =
                (side === 'left' && question.leftLong) ||
                (side === 'right' && !question.leftLong);
              return (
                <motion.button
                  key={side}
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  animate={
                    shakeKey === side ? { x: [0, -10, 10, -8, 8, 0] } : { x: 0 }
                  }
                  onClick={() =>
                    side === question.correctSide
                      ? handleCorrect()
                      : handleWrong(side)
                  }
                  className="flex min-h-0 items-center justify-start rounded-3xl border-4 border-white bg-white/90 px-4 py-2 shadow-lg hover:border-amber-300 md:px-6"
                >
                  <div
                    className={`flex h-14 items-center justify-between rounded-2xl border-2 border-amber-300 bg-amber-100/90 px-3 shadow-xs md:h-20 ${
                      isLong ? 'w-[86%]' : 'w-[38%]'
                    }`}
                  >
                    <img
                      src={itemAsset.imagePath}
                      alt={itemAsset.word}
                      className="h-10 w-10 object-contain md:h-14 md:w-14"
                    />
                    <div className="mx-2 h-2 flex-1 rounded-full bg-amber-400/70" />
                    <span className="text-xs font-extrabold text-amber-900 md:text-base">
                      {isLong ? '═══' : '═'}
                    </span>
                  </div>
                </motion.button>
              );
            })}
          </div>
        </div>
      )}

      {/* MISSING NUMBER TRAIN (Level 2 & Level 3) */}
      {question.kind === 'train' && (
        <div className="flex min-h-0 w-full max-w-4xl flex-1 flex-col items-center justify-between gap-2">
          <p className="shrink-0 text-center text-sm font-extrabold text-amber-900 md:text-xl">
            Toa tàu nào bị thiếu số rồi? Bé hãy chọn số điền vào nhé!
          </p>

          <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-center overflow-hidden rounded-3xl border-4 border-white bg-sky-50/90 px-3 py-2 shadow-md">
            <motion.div
              animate={trainFilled ? { x: [0, 36, 0] } : { x: 0 }}
              transition={{ duration: 0.9, ease: 'easeInOut' }}
              className="flex items-end justify-center gap-1.5 md:gap-3"
            >
              {/* Locomotive head */}
              <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl border-4 border-rose-400 bg-rose-500 text-white shadow-md md:h-24 md:w-24">
                <img
                  src="/assets/items/tau-hoa.png"
                  alt="Đầu tàu"
                  className="h-11 w-11 object-contain md:h-16 md:w-16"
                />
              </div>

              {question.sequence.map((num, idx) => {
                const isMissing = idx === question.missingIndex;
                const displayValue = isMissing
                  ? trainFilled
                    ? String(question.answer)
                    : '?'
                  : String(num);
                return (
                  <div
                    key={idx}
                    className={`relative flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-4 text-3xl font-extrabold shadow-md md:h-24 md:w-24 md:text-4xl ${
                      isMissing && !trainFilled
                        ? 'animate-pulse border-dashed border-amber-500 bg-amber-100 text-amber-700'
                        : isMissing && trainFilled
                          ? 'border-emerald-500 bg-emerald-400 text-white'
                          : 'border-sky-300 bg-white text-sky-900'
                    }`}
                  >
                    {displayValue}
                    <span className="absolute -bottom-2 left-2 h-3 w-3 rounded-full bg-slate-700 md:h-4 md:w-4" />
                    <span className="absolute right-2 -bottom-2 h-3 w-3 rounded-full bg-slate-700 md:h-4 md:w-4" />
                  </div>
                );
              })}
            </motion.div>
            <div className="mt-3 h-1.5 w-[90%] rounded-full bg-slate-300" />
          </div>

          <div className="flex h-[min(28dvh,92px)] shrink-0 items-center justify-center gap-4">
            {question.options.map((opt) => (
              <motion.button
                key={opt}
                type="button"
                whileTap={{ scale: 0.92 }}
                animate={
                  shakeKey === String(opt)
                    ? { x: [0, -10, 10, -8, 8, 0] }
                    : { x: 0 }
                }
                onClick={() =>
                  opt === question.answer
                    ? handleTrainCorrect()
                    : handleWrong(String(opt))
                }
                className="flex h-full aspect-[4/3] items-center justify-center rounded-3xl border-4 border-white bg-amber-400 text-3xl font-extrabold text-amber-950 shadow-lg hover:bg-amber-300 md:text-5xl"
              >
                {opt}
              </motion.button>
            ))}
          </div>
        </div>
      )}

      {/* VISUAL ADDITION & SUBTRACTION WITHIN 5 (Level 3) */}
      {question.kind === 'visual-op' && (
        <div className="flex min-h-0 w-full max-w-3xl flex-1 flex-col items-center justify-between gap-2">
          <div className="shrink-0 rounded-2xl bg-white/90 px-5 py-1 shadow-xs">
            <p className="text-xl font-extrabold text-amber-900 md:text-3xl">
              {question.left} {question.op === 'add' ? '+' : '−'} {question.right} = ?
            </p>
          </div>

          <div className="flex min-h-0 w-full flex-1 items-center justify-center gap-2 rounded-3xl border-4 border-white bg-white/85 px-4 py-2 shadow-md md:gap-5">
            {question.op === 'add' ? (
              <>
                <motion.div
                  initial={{ x: -24 }}
                  animate={{ x: 0 }}
                  transition={{ duration: 0.6 }}
                  className="flex flex-wrap justify-center gap-1.5"
                >
                  {Array.from({ length: question.left }).map((_, idx) => {
                    const order = tappedIndices.indexOf(idx) + 1;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleTapCountable(idx)}
                        style={countableBoxStyle}
                        className={`relative rounded-2xl border-2 p-1.5 ${
                          order > 0
                            ? 'border-emerald-400 bg-emerald-50'
                            : 'border-amber-200 bg-amber-50'
                        }`}
                      >
                        <img
                          src={itemAsset.imagePath}
                          alt={itemAsset.word}
                          className="h-full w-full object-contain"
                        />
                        {order > 0 && (
                          <span className="absolute -top-1.5 -right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-xs font-extrabold text-white">
                            {order}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </motion.div>

                <span className="text-2xl font-extrabold text-amber-600 md:text-3xl">
                  +
                </span>

                <motion.div
                  initial={{ x: 24 }}
                  animate={{ x: 0 }}
                  transition={{ duration: 0.6 }}
                  className="flex flex-wrap justify-center gap-1.5"
                >
                  {Array.from({ length: question.right }).map((_, i) => {
                    const idx = question.left + i;
                    const order = tappedIndices.indexOf(idx) + 1;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleTapCountable(idx)}
                        style={countableBoxStyle}
                        className={`relative rounded-2xl border-2 p-1.5 ${
                          order > 0
                            ? 'border-emerald-400 bg-emerald-50'
                            : 'border-sky-200 bg-sky-50'
                        }`}
                      >
                        <img
                          src={itemAsset.imagePath}
                          alt={itemAsset.word}
                          className="h-full w-full object-contain"
                        />
                        {order > 0 && (
                          <span className="absolute -top-1.5 -right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-xs font-extrabold text-white">
                            {order}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </motion.div>
              </>
            ) : (
              <div className="flex flex-wrap justify-center gap-2">
                {Array.from({ length: question.left }).map((_, idx) => {
                  const removed = idx >= question.answer;
                  const order = tappedIndices.indexOf(idx) + 1;
                  return (
                    <motion.button
                      key={idx}
                      type="button"
                      disabled={removed}
                      initial={{ opacity: 1, y: 0 }}
                      animate={
                        removed
                          ? { opacity: 0.25, y: -10, scale: 0.85 }
                          : { opacity: 1, y: 0, scale: 1 }
                      }
                      transition={{ duration: 0.7, delay: removed ? 0.3 : 0 }}
                      onClick={() => handleTapCountable(idx)}
                      style={countableBoxStyle}
                      className={`relative rounded-2xl border-2 p-1.5 ${
                        removed
                          ? 'border-dashed border-slate-300 bg-slate-100'
                          : order > 0
                            ? 'border-emerald-400 bg-emerald-50'
                            : 'border-amber-200 bg-amber-50'
                      }`}
                    >
                      <img
                        src={itemAsset.imagePath}
                        alt={itemAsset.word}
                        className="h-full w-full object-contain"
                      />
                      {order > 0 && !removed && (
                        <span className="absolute -top-1.5 -right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-xs font-extrabold text-white">
                          {order}
                        </span>
                      )}
                    </motion.button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex h-[min(28dvh,92px)] shrink-0 items-center justify-center gap-4">
            {question.options.map((opt) => (
              <motion.button
                key={opt}
                type="button"
                whileTap={{ scale: 0.92 }}
                animate={
                  shakeKey === String(opt)
                    ? { x: [0, -10, 10, -8, 8, 0] }
                    : { x: 0 }
                }
                onClick={() =>
                  opt === question.answer
                    ? handleCorrect()
                    : handleWrong(String(opt))
                }
                className="flex h-full aspect-[4/3] items-center justify-center rounded-3xl border-4 border-white bg-amber-400 text-3xl font-extrabold text-amber-950 shadow-lg hover:bg-amber-300 md:text-5xl"
              >
                {opt}
              </motion.button>
            ))}
          </div>
        </div>
      )}
        </motion.div>
      </AnimatePresence>
    </GameShell>
  );
}
