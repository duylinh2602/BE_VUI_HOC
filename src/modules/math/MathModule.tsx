import { motion } from 'framer-motion';
import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHeader } from '../../components/ui/GameHeader';
import { audioEngine } from '../../core/audioEngine';
import {
  pickDistractors,
  pickNonRepeating,
  shuffleArray,
} from '../../core/gameUtils';
import type { Level } from '../../core/types';
import { getMathVisualItem, MATH_COUNTABLE_IDS } from '../../data/mathLevels';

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
      kind: 'visual-op';
      signature: string;
      op: 'add' | 'subtract';
      itemId: string;
      left: number;
      right: number;
      answer: number;
      options: number[];
    };

function buildCountQuestion(
  minN: number,
  maxN: number,
  lastSig: string | null,
): MathQuestion {
  const counts = Array.from({ length: maxN - minN + 1 }, (_, i) => minN + i);
  const candidates = counts.flatMap((c) =>
    MATH_COUNTABLE_IDS.map((id) => ({ c, id, sig: `count-${c}-${id}` })),
  );
  const picked = pickNonRepeating(candidates, lastSig, (x) => x.sig);
  const distractors = pickDistractors(counts, String(picked.c), 2, String);
  return {
    kind: 'count',
    signature: picked.sig,
    itemId: picked.id,
    targetCount: picked.c,
    options: shuffleArray([picked.c, ...distractors]),
  };
}

function buildLevel2Question(lastSig: string | null): MathQuestion {
  const roll = Math.random();
  if (roll < 0.45) {
    return buildCountQuestion(5, 10, lastSig);
  }
  if (roll < 0.75) {
    const pairs = [
      [2, 5],
      [3, 7],
      [4, 8],
      [6, 3],
      [8, 4],
      [5, 2],
    ] as const;
    const itemId = pickNonRepeating(MATH_COUNTABLE_IDS, null, (x) => x);
    const candidates = pairs.flatMap(([l, r]) => [
      { l, r, askMode: 'more' as const, sig: `qty-more-${l}-${r}` },
      { l, r, askMode: 'less' as const, sig: `qty-less-${l}-${r}` },
    ]);
    const picked = pickNonRepeating(candidates, lastSig, (x) => x.sig);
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

  const itemId = pickNonRepeating(MATH_COUNTABLE_IDS, lastSig, (x) => `size-${x}`);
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

function buildLevel3Question(lastSig: string | null): MathQuestion {
  const specs: ReadonlyArray<{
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

  const picked = pickNonRepeating(
    specs,
    lastSig,
    (s) => `${s.op}-${s.left}-${s.right}`,
  );
  const itemId = pickNonRepeating(MATH_COUNTABLE_IDS, null, (x) => x);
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

function buildMathQuestion(level: Level, lastSig: string | null): MathQuestion {
  if (level === 1) return buildCountQuestion(1, 5, lastSig);
  if (level === 2) return buildLevel2Question(lastSig);
  return buildLevel3Question(lastSig);
}

/**
 * Module 2: Math & Counting across Levels 1-3:
 * - Level 1: Tap-to-count 1..5 with live sequential voiceover
 * - Level 2: Count 1..10 & visual More/Less + Bigger/Smaller comparisons
 * - Level 3: Animated visual addition & subtraction within 5
 */
export function MathModule({
  level,
  totalStars,
  onChangeLevel,
  onEarnStar,
  onBackHome,
}: MathModuleProps) {
  const [question, setQuestion] = useState<MathQuestion>(() =>
    buildMathQuestion(level, null),
  );
  const [tappedIndices, setTappedIndices] = useState<number[]>([]);
  const [shakeKey, setShakeKey] = useState<string | null>(null);
  const [roundCount, setRoundCount] = useState(0);
  const answerLockRef = useRef(false);

  const handleLevelSwitch = (nextLevel: Level) => {
    answerLockRef.current = false;
    onChangeLevel(nextLevel);
    setQuestion(buildMathQuestion(nextLevel, null));
    setTappedIndices([]);
    setRoundCount(0);
  };

  const speakQuestionPrompt = useCallback(() => {
    if (question.kind === 'count') {
      void audioEngine.playVoice('prompts/dem_ban');
    } else {
      void audioEngine.playVoice('prompts/nghe_va_chon');
    }
  }, [question.kind]);

  useEffect(() => {
    speakQuestionPrompt();
  }, [question.signature, speakQuestionPrompt]);

  const advanceQuestion = () => {
    setTappedIndices([]);
    setQuestion((prev) => buildMathQuestion(level, prev.signature));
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

  const itemAsset = getMathVisualItem(question.itemId);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="relative flex h-full w-full flex-col overflow-hidden bg-gradient-to-br from-amber-50 via-yellow-50 to-orange-50"
    >
      <GameHeader
        title="Toán & Tập Đếm"
        titleColorClass="text-amber-900"
        level={level}
        totalStars={totalStars}
        onChangeLevel={handleLevelSwitch}
        onRepeatPrompt={speakQuestionPrompt}
        onBackHome={onBackHome}
      />

      <div className="flex min-h-0 flex-1 flex-col items-center justify-between gap-3 px-4 pt-1 pb-4 sm:px-6 sm:pb-6">
        {/* Progress bar (3 questions per star) */}
        <div className="flex items-center gap-2 rounded-full bg-white/90 px-4 py-1.5 shadow-xs">
          {[0, 1, 2].map((dot) => (
            <span
              key={dot}
              className={`h-2.5 w-8 rounded-full ${
                dot < roundCount ? 'bg-emerald-400' : 'bg-amber-100'
              }`}
            />
          ))}
          <span className="text-xs font-extrabold text-amber-800">
            {roundCount}/3 câu → +1 ★
          </span>
        </div>

        {/* COUNTING QUESTION (Level 1 & Level 2) */}
        {question.kind === 'count' && (
          <>
            <div className="text-center">
              <p className="text-lg font-extrabold text-amber-900 sm:text-2xl">
                Bé chạm từng bạn {itemAsset.word.toLowerCase()} để đếm rồi chọn số đúng nhé!
              </p>
            </div>

            <div className="flex max-w-4xl flex-wrap items-center justify-center gap-3 rounded-[2rem] border-4 border-white bg-white/85 p-4 shadow-lg sm:gap-5 sm:p-6">
              {Array.from({ length: question.targetCount }).map((_, idx) => {
                const order = tappedIndices.indexOf(idx) + 1;
                const counted = order > 0;
                return (
                  <motion.button
                    key={idx}
                    type="button"
                    whileTap={{ scale: 0.9 }}
                    animate={counted ? { scale: 1.08, y: -4 } : { scale: 1, y: 0 }}
                    onClick={() => handleTapCountable(idx)}
                    className={`relative flex h-20 w-20 items-center justify-center rounded-3xl border-4 p-2 transition sm:h-24 sm:w-24 ${
                      counted
                        ? 'border-emerald-400 bg-emerald-50 shadow-md'
                        : 'border-amber-100 bg-amber-50/70'
                    }`}
                  >
                    <img
                      src={itemAsset.imagePath}
                      alt={itemAsset.word}
                      className="h-full w-full object-contain"
                    />
                    {counted && (
                      <span className="absolute -top-2 -right-2 flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500 text-base font-extrabold text-white shadow-sm">
                        {order}
                      </span>
                    )}
                  </motion.button>
                );
              })}
            </div>

            <div className="flex items-center justify-center gap-4">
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
                  className="flex h-20 w-24 items-center justify-center rounded-3xl border-4 border-white bg-amber-400 text-4xl font-extrabold text-amber-950 shadow-lg hover:bg-amber-300 sm:h-24 sm:w-28 sm:text-5xl"
                >
                  {opt}
                </motion.button>
              ))}
            </div>
          </>
        )}

        {/* COMPARE QUANTITY (Level 2) */}
        {question.kind === 'compare-qty' && (
          <>
            <p className="text-xl font-extrabold text-amber-900 sm:text-2xl">
              {question.askMode === 'more'
                ? 'Bên nào có NHIỀU HƠN?'
                : 'Bên nào có ÍT HƠN?'}
            </p>

            <div className="grid w-full max-w-4xl flex-1 grid-cols-2 gap-4 sm:gap-6">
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
                    className="flex flex-wrap content-center items-center justify-center gap-2 rounded-[2rem] border-4 border-white bg-white/90 p-4 shadow-xl hover:border-amber-300 sm:gap-3 sm:p-6"
                  >
                    {Array.from({ length: count }).map((_, i) => (
                      <img
                        key={i}
                        src={itemAsset.imagePath}
                        alt={itemAsset.word}
                        className="h-14 w-14 object-contain sm:h-16 sm:w-16"
                      />
                    ))}
                  </motion.button>
                );
              })}
            </div>
          </>
        )}

        {/* COMPARE SIZE (Level 2) */}
        {question.kind === 'compare-size' && (
          <>
            <p className="text-xl font-extrabold text-amber-900 sm:text-2xl">
              {question.askMode === 'bigger'
                ? 'Hình nào TO HƠN?'
                : 'Hình nào NHỎ HƠN?'}
            </p>

            <div className="grid w-full max-w-3xl flex-1 grid-cols-2 gap-5">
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
                    className="flex items-center justify-center rounded-[2rem] border-4 border-white bg-white/90 p-6 shadow-xl hover:border-amber-300"
                  >
                    <img
                      src={itemAsset.imagePath}
                      alt={itemAsset.word}
                      className={`object-contain ${
                        isBig ? 'h-36 w-36 sm:h-44 sm:w-44' : 'h-16 w-16 sm:h-20 sm:w-20'
                      }`}
                    />
                  </motion.button>
                );
              })}
            </div>
          </>
        )}

        {/* VISUAL ADDITION & SUBTRACTION WITHIN 5 (Level 3) */}
        {question.kind === 'visual-op' && (
          <>
            <div className="rounded-3xl bg-white/90 px-6 py-2 shadow-xs">
              <p className="text-2xl font-extrabold text-amber-900 sm:text-3xl">
                {question.left} {question.op === 'add' ? '+' : '−'} {question.right} = ?
              </p>
            </div>

            <div className="flex w-full max-w-3xl items-center justify-center gap-3 rounded-[2rem] border-4 border-white bg-white/85 p-4 shadow-lg sm:gap-6 sm:p-6">
              {question.op === 'add' ? (
                <>
                  <motion.div
                    initial={{ x: -30 }}
                    animate={{ x: 0 }}
                    transition={{ duration: 0.7, ease: 'easeOut' }}
                    className="flex flex-wrap justify-center gap-2"
                  >
                    {Array.from({ length: question.left }).map((_, idx) => {
                      const order = tappedIndices.indexOf(idx) + 1;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleTapCountable(idx)}
                          className={`relative h-16 w-16 rounded-2xl border-2 p-1.5 sm:h-20 sm:w-20 ${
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
                            <span className="absolute -top-2 -right-2 flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500 text-sm font-extrabold text-white">
                              {order}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </motion.div>

                  <span className="text-3xl font-extrabold text-amber-600">+</span>

                  <motion.div
                    initial={{ x: 30 }}
                    animate={{ x: 0 }}
                    transition={{ duration: 0.7, ease: 'easeOut' }}
                    className="flex flex-wrap justify-center gap-2"
                  >
                    {Array.from({ length: question.right }).map((_, i) => {
                      const idx = question.left + i;
                      const order = tappedIndices.indexOf(idx) + 1;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleTapCountable(idx)}
                          className={`relative h-16 w-16 rounded-2xl border-2 p-1.5 sm:h-20 sm:w-20 ${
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
                            <span className="absolute -top-2 -right-2 flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500 text-sm font-extrabold text-white">
                              {order}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </motion.div>
                </>
              ) : (
                <div className="flex flex-wrap justify-center gap-3">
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
                            ? { opacity: 0.25, y: -14, scale: 0.85 }
                            : { opacity: 1, y: 0, scale: 1 }
                        }
                        transition={{ duration: 0.8, delay: removed ? 0.35 : 0 }}
                        onClick={() => handleTapCountable(idx)}
                        className={`relative h-16 w-16 rounded-2xl border-2 p-1.5 sm:h-20 sm:w-20 ${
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
                          <span className="absolute -top-2 -right-2 flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500 text-sm font-extrabold text-white">
                            {order}
                          </span>
                        )}
                      </motion.button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex items-center justify-center gap-4">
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
                  className="flex h-20 w-24 items-center justify-center rounded-3xl border-4 border-white bg-amber-400 text-4xl font-extrabold text-amber-950 shadow-lg hover:bg-amber-300 sm:h-24 sm:w-28 sm:text-5xl"
                >
                  {opt}
                </motion.button>
              ))}
            </div>
          </>
        )}
      </div>
    </motion.div>
  );
}
