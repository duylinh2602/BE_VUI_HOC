import { AnimatePresence, motion } from 'framer-motion';
import { BookOpen, RefreshCw, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GameShell } from '../../components/ui/GameShell';
import { NormalizedItemCard } from '../../components/ui/NormalizedItemCard';
import { audioEngine } from '../../core/audioEngine';
import { pickDistractors, shuffleArray } from '../../core/gameUtils';
import { SmartDeck } from '../../core/smartDeck';
import type {
  AlphabetItem,
  Level,
  TraceableCharacter,
  VocabItem,
} from '../../core/types';
import {
  ALPHABET_ITEMS,
  TRACEABLE_DIGITS,
  TRACEABLE_LETTERS,
} from '../../data/alphabet';
import { ASSET_MANIFEST } from '../../data/assetManifest';
import {
  filterVocabByTheme,
  VOCAB_THEMES,
  VOCABULARY_ITEMS,
  type VocabThemeMeta,
} from '../../data/vocabulary';
import { LetterTraceCanvas } from './LetterTraceCanvas';

export interface AlphabetModuleProps {
  level: Level;
  totalStars: number;
  onChangeLevel: (level: Level) => void;
  onEarnStar: (stars?: number) => void;
  onBackHome: () => void;
}

type ExploreTab = 'letters' | 'vocab';
type QuizMode = 'find' | 'initial';

const LEADING_CLASSIFIERS = [
  'con ',
  'quả ',
  'cái ',
  'chiếc ',
  'bông ',
  'đôi ',
  'ngôi ',
  'đám ',
  'chùm ',
  'hộp ',
  'que ',
  'củ ',
  'ổ ',
  'chú ',
  'cô ',
  'bạn ',
  'ông ',
  'vầng ',
  'tia ',
  'ngọn ',
  'cây ',
  'quyển ',
];

function stripVietnameseToneOnly(ch: string): string {
  return ch
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300\u0301\u0303\u0309\u0323]/g, '')
    .normalize('NFC');
}

function getInitialAlphabetForVocab(item: VocabItem): AlphabetItem | null {
  let core = item.word.trim().toLowerCase();
  for (const prefix of LEADING_CLASSIFIERS) {
    if (core.startsWith(prefix)) {
      core = core.slice(prefix.length).trim();
      break;
    }
  }
  if (!core) return null;
  const firstLetter = stripVietnameseToneOnly(core[0]);
  return ALPHABET_ITEMS.find((letter) => letter.lowercase === firstLetter) ?? null;
}

const INITIAL_LETTER_CANDIDATES: ReadonlyArray<{
  vocab: VocabItem;
  letter: AlphabetItem;
}> = VOCABULARY_ITEMS.map((vocab) => ({
  vocab,
  letter: getInitialAlphabetForVocab(vocab),
})).filter(
  (pair): pair is { vocab: VocabItem; letter: AlphabetItem } =>
    pair.letter !== null,
);

interface InitialQuestion {
  targetVocab: VocabItem;
  targetLetter: AlphabetItem;
  options: ReadonlyArray<AlphabetItem>;
}

function buildInitialQuestion(
  picked: { vocab: VocabItem; letter: AlphabetItem },
): InitialQuestion {
  const distractors = pickDistractors(
    ALPHABET_ITEMS,
    picked.letter.id,
    2,
    (l) => l.id,
  );
  return {
    targetVocab: picked.vocab,
    targetLetter: picked.letter,
    options: shuffleArray([picked.letter, ...distractors]),
  };
}

interface FindQuestion {
  kind: 'letter' | 'vocab';
  targetId: string;
  label: string;
  audioKey: string;
  options: ReadonlyArray<{
    id: string;
    label: string;
    sublabel?: string;
    imagePath?: string;
    colorClass: string;
  }>;
}

function buildFindQuestionFromDecks(
  letterDeck: SmartDeck<AlphabetItem>,
  vocabDeck: SmartDeck<VocabItem>,
): FindQuestion {
  const useLetter = Math.random() < 0.55;
  if (useLetter) {
    const target = letterDeck.next();
    const distractors = pickDistractors(ALPHABET_ITEMS, target.id, 3, (i) => i.id);
    const options = shuffleArray([target, ...distractors]).map((item) => ({
      id: item.id,
      label: item.uppercase,
      sublabel: item.lowercase,
      colorClass: item.colorClass,
    }));
    return {
      kind: 'letter',
      targetId: target.id,
      label: `Tìm chữ "${target.uppercase}"`,
      audioKey: target.audioKey,
      options,
    };
  }

  const target = vocabDeck.next();
  const distractors = pickDistractors(VOCABULARY_ITEMS, target.id, 3, (i) => i.id);
  const options = shuffleArray([target, ...distractors]).map((item) => ({
    id: item.id,
    label: item.word,
    imagePath: item.imagePath,
    colorClass: 'bg-white border-amber-200 text-slate-800',
  }));
  return {
    kind: 'vocab',
    targetId: target.id,
    label: `Tìm "${target.word}"`,
    audioKey: target.audioKey,
    options,
  };
}

/**
 * Module 1: Alphabet & Vocabulary across Levels 1-3, single-viewport responsive.
 */
export function AlphabetModule({
  level,
  totalStars,
  onChangeLevel,
  onEarnStar,
  onBackHome,
}: AlphabetModuleProps) {
  const [exploreTab, setExploreTab] = useState<ExploreTab>('letters');
  const [themeFilter, setThemeFilter] = useState<VocabThemeMeta['id']>('all');
  const [activeExploreId, setActiveExploreId] = useState<string>('a');

  const [letterDeck] = useState(
    () => new SmartDeck(ALPHABET_ITEMS, { getId: (i) => i.id }),
  );
  const [vocabDeck] = useState(
    () =>
      new SmartDeck(VOCABULARY_ITEMS, {
        getId: (i) => i.id,
        groupBy: (i) => i.category,
      }),
  );
  const [initialDeck] = useState(
    () =>
      new SmartDeck(INITIAL_LETTER_CANDIDATES, {
        getId: (p) => p.vocab.id,
        groupBy: (p) => p.vocab.category,
      }),
  );
  const [traceLetterDeck] = useState(
    () => new SmartDeck(TRACEABLE_LETTERS, { getId: (c) => c.id }),
  );
  const [traceDigitDeck] = useState(
    () => new SmartDeck(TRACEABLE_DIGITS, { getId: (c) => c.id }),
  );

  const [quizMode, setQuizMode] = useState<QuizMode>('find');
  const [findQuestion, setFindQuestion] = useState<FindQuestion>(() =>
    buildFindQuestionFromDecks(letterDeck, vocabDeck),
  );
  const [initialQuestion, setInitialQuestion] = useState<InitialQuestion>(() =>
    buildInitialQuestion(initialDeck.next()),
  );
  const [revealedInitial, setRevealedInitial] = useState(false);
  const [shakeId, setShakeId] = useState<string | null>(null);
  const [correctStreak, setCorrectStreak] = useState(0);
  const findLockRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const [traceMode, setTraceMode] = useState<'letters' | 'digits'>('letters');
  const [traceChar, setTraceChar] = useState<TraceableCharacter>(TRACEABLE_LETTERS[0]);
  const [traceSolved, setTraceSolved] = useState(false);

  const visibleVocab = useMemo(
    () => filterVocabByTheme(VOCABULARY_ITEMS, themeFilter),
    [themeFilter],
  );

  const getPromptSequence = useCallback((): string[] => {
    if (level === 1) {
      return ['instructions/alphabet_explore'];
    }
    if (level === 2) {
      if (quizMode === 'initial') {
        return [initialQuestion.targetVocab.audioKey, 'instructions/alphabet_initial'];
      }
      const lead =
        findQuestion.kind === 'letter'
          ? 'instructions/alphabet_quiz'
          : 'prompts/nghe_va_chon';
      return [lead, findQuestion.audioKey];
    }
    return ['instructions/alphabet_trace_prefix', traceChar.audioKey];
  }, [level, quizMode, findQuestion, initialQuestion, traceChar]);

  const playCurrentPrompt = useCallback(() => {
    const seq = getPromptSequence();
    if (seq.length === 1) {
      void audioEngine.playVoice(seq[0]);
    } else {
      void audioEngine.playSequence(seq);
    }
  }, [getPromptSequence]);

  useEffect(() => {
    return audioEngine.scheduleAutoNarrate(getPromptSequence(), 200);
  }, [getPromptSequence]);

  const handleSelectLetter = (item: AlphabetItem) => {
    setActiveExploreId(item.id);
    audioEngine.playSfx('sfx/pop');
    void audioEngine.playVoice(item.exampleAudioKey);
  };

  const handleSelectVocab = (item: VocabItem) => {
    setActiveExploreId(item.id);
    audioEngine.playSfx('sfx/pop');
    void audioEngine.playVoice(item.audioKey);
  };

  const handleAnswerFind = (optionId: string) => {
    if (findLockRef.current) return;

    const targetId =
      quizMode === 'initial'
        ? initialQuestion.targetLetter.id
        : findQuestion.targetId;

    if (optionId === targetId) {
      findLockRef.current = true;
      if (quizMode === 'initial') {
        setRevealedInitial(true);
      }
      audioEngine.playSfx('sfx/correct');
      const nextStreak = correctStreak + 1;
      const praiseKey = audioEngine.getRandomPraiseKey();
      const sessionId = audioEngine.getPlaybackSessionId() + 1;
      const playFeedback =
        nextStreak >= 3
          ? Promise.resolve()
          : quizMode === 'initial'
            ? audioEngine.playSequenceAsync([
                initialQuestion.targetLetter.audioKey,
                praiseKey,
              ])
            : audioEngine.playVoiceAsync(praiseKey);

      if (nextStreak >= 3) {
        setCorrectStreak(0);
        onEarnStar(1);
      } else {
        setCorrectStreak(nextStreak);
      }
      window.setTimeout(() => {
        void playFeedback.then(() => {
          if (
            !mountedRef.current ||
            (nextStreak < 3 && audioEngine.getPlaybackSessionId() !== sessionId)
          ) {
            return;
          }
          if (quizMode === 'initial') {
            setRevealedInitial(false);
            setInitialQuestion(buildInitialQuestion(initialDeck.next()));
          } else {
            setFindQuestion(buildFindQuestionFromDecks(letterDeck, vocabDeck));
          }
          findLockRef.current = false;
        });
      }, nextStreak >= 3 ? 650 : 120);
      return;
    }

    audioEngine.playSfx('sfx/gentle-try');
    void audioEngine.playVoice('prompts/thu_lai');
    setShakeId(optionId);
    window.setTimeout(() => setShakeId(null), 500);
  };

  const handleSwitchTraceMode = (nextMode: 'letters' | 'digits') => {
    audioEngine.playSfx('sfx/click');
    setTraceMode(nextMode);
    setTraceSolved(false);
    setTraceChar(nextMode === 'letters' ? TRACEABLE_LETTERS[0] : TRACEABLE_DIGITS[0]);
  };

  const handleNextTraceChar = () => {
    setTraceSolved(false);
    setTraceChar(
      traceMode === 'letters' ? traceLetterDeck.next() : traceDigitDeck.next(),
    );
  };

  const activeLetterObj =
    ALPHABET_ITEMS.find((l) => l.id === activeExploreId) ?? ALPHABET_ITEMS[0];
  const activeLetterVocab = ASSET_MANIFEST[activeLetterObj.exampleVocabId];

  return (
    <GameShell
      title="Chữ Cái & Từ Vựng"
      titleColorClass="text-rose-800"
      bgClassName="bg-gradient-to-br from-rose-50 via-amber-50 to-sky-50"
      level={level}
      totalStars={totalStars}
      progressText={level === 2 ? `${correctStreak}/3` : undefined}
      onChangeLevel={onChangeLevel}
      onRepeatPrompt={playCurrentPrompt}
      onBackHome={onBackHome}
    >
      {/* LEVEL 1: EXPLORE 29 LETTERS & 5 VOCABULARY THEMES */}
      {level === 1 && (
        <div className="flex min-h-0 w-full max-w-5xl flex-1 flex-col gap-1.5">
          <div className="flex shrink-0 items-center justify-between gap-2 overflow-x-auto">
            <div className="flex shrink-0 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  audioEngine.playSfx('sfx/click');
                  setExploreTab('letters');
                }}
                className={`rounded-2xl px-3 py-1.5 text-xs font-extrabold whitespace-nowrap shadow-xs md:text-sm ${
                  exploreTab === 'letters'
                    ? 'bg-rose-500 text-white'
                    : 'bg-white text-slate-700'
                }`}
              >
                29 Chữ Cái
              </button>
              <button
                type="button"
                onClick={() => {
                  audioEngine.playSfx('sfx/click');
                  setExploreTab('vocab');
                }}
                className={`flex items-center gap-1 rounded-2xl px-3 py-1.5 text-xs font-extrabold whitespace-nowrap shadow-xs md:text-sm ${
                  exploreTab === 'vocab'
                    ? 'bg-sky-500 text-white'
                    : 'bg-white text-slate-700'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" />
                Từ Vựng ({VOCABULARY_ITEMS.length})
              </button>
            </div>

            {exploreTab === 'vocab' && (
              <div className="flex shrink-0 gap-1">
                {VOCAB_THEMES.map((theme) => (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => {
                      audioEngine.playSfx('sfx/click');
                      setThemeFilter(theme.id);
                    }}
                    className={`rounded-xl px-2.5 py-1 text-xs font-bold whitespace-nowrap ${
                      themeFilter === theme.id
                        ? 'bg-amber-400 text-amber-950'
                        : 'bg-white/90 text-slate-600'
                    }`}
                  >
                    {theme.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {exploreTab === 'letters' ? (
            <div className="grid min-h-0 flex-1 grid-cols-1 gap-2.5 lg:grid-cols-12">
              <div className="hidden flex-col items-center justify-center rounded-3xl border-4 border-white bg-white/90 p-3 text-center shadow-lg lg:col-span-4 lg:flex">
                <motion.div
                  key={activeLetterObj.id}
                  initial={{ scale: 0.85 }}
                  animate={{ scale: 1 }}
                  className={`flex h-28 w-28 items-center justify-center rounded-3xl border-4 text-5xl font-extrabold shadow-md ${activeLetterObj.colorClass}`}
                >
                  {activeLetterObj.uppercase} {activeLetterObj.lowercase}
                </motion.div>
                <p className="mt-2 text-lg font-extrabold text-slate-800">
                  Chữ “{activeLetterObj.phoneticName}”
                </p>
                {activeLetterVocab && (
                  <div className="mt-2 flex items-center gap-2 rounded-2xl bg-amber-50 px-3 py-1.5">
                    <img
                      src={activeLetterVocab.imagePath}
                      alt={activeLetterVocab.word}
                      className="h-10 w-10 object-contain"
                    />
                    <span className="text-sm font-bold text-amber-900">
                      {activeLetterVocab.word}
                    </span>
                  </div>
                )}
              </div>

              <div className="grid min-h-0 flex-1 grid-cols-6 gap-1.5 overflow-y-auto rounded-3xl bg-white/60 p-2 sm:grid-cols-8 lg:col-span-8 lg:grid-cols-6">
                {ALPHABET_ITEMS.map((item) => {
                  const selected = activeExploreId === item.id;
                  return (
                    <motion.button
                      key={item.id}
                      type="button"
                      whileTap={{ scale: 0.9 }}
                      onClick={() => handleSelectLetter(item)}
                      className={`flex flex-col items-center justify-center rounded-2xl border-2 py-1.5 shadow-xs transition ${item.colorClass} ${
                        selected ? 'ring-3 ring-rose-400' : ''
                      }`}
                    >
                      <span className="text-xl leading-none font-extrabold md:text-2xl">
                        {item.uppercase}
                      </span>
                      <span className="mt-0.5 text-[11px] font-bold opacity-80">
                        {item.lowercase}
                      </span>
                    </motion.button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="grid min-h-0 flex-1 grid-cols-4 gap-2 overflow-y-auto rounded-3xl bg-white/60 p-2 sm:grid-cols-5 md:grid-cols-6">
              {visibleVocab.map((item) => {
                const selected = activeExploreId === item.id;
                return (
                  <NormalizedItemCard
                    key={item.id}
                    imagePath={item.imagePath}
                    label={item.word}
                    state={selected ? 'selected' : 'default'}
                    onClick={() => handleSelectVocab(item)}
                    className="min-h-[104px] md:min-h-[124px]"
                  />
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* LEVEL 2: LISTEN & FIND OR INITIAL LETTER */}
      {level === 2 && (
        <div className="flex min-h-0 w-full max-w-4xl flex-1 flex-col items-center justify-between gap-2">
          <div className="flex w-full shrink-0 flex-wrap items-center justify-between gap-2">
            <div className="flex shrink-0 gap-1 rounded-2xl bg-white/90 p-1 shadow-xs">
              <button
                type="button"
                onClick={() => {
                  audioEngine.playSfx('sfx/click');
                  findLockRef.current = false;
                  setQuizMode('find');
                }}
                className={`rounded-xl px-2.5 py-1 text-xs font-extrabold md:px-3 md:text-sm ${
                  quizMode === 'find'
                    ? 'bg-rose-500 text-white'
                    : 'text-slate-600'
                }`}
              >
                Nghe & Tìm
              </button>
              <button
                type="button"
                onClick={() => {
                  audioEngine.playSfx('sfx/click');
                  findLockRef.current = false;
                  setRevealedInitial(false);
                  setQuizMode('initial');
                }}
                className={`rounded-xl px-2.5 py-1 text-xs font-extrabold md:px-3 md:text-sm ${
                  quizMode === 'initial'
                    ? 'bg-sky-500 text-white'
                    : 'text-slate-600'
                }`}
              >
                Chữ Bắt Đầu
              </button>
            </div>

            <div className="flex shrink-0 items-center gap-2 rounded-2xl border-2 border-white bg-white/90 px-3 py-1 shadow-sm">
              <img
                src="/assets/mascot.png"
                alt="Gấu Con"
                className="h-7 w-7 object-contain md:h-9 md:w-9"
              />
              <p className="text-sm font-extrabold text-rose-800 md:text-lg">
                {quizMode === 'initial'
                  ? `${initialQuestion.targetVocab.word} bắt đầu bằng chữ gì?`
                  : findQuestion.label}
              </p>
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={
                quizMode === 'initial'
                  ? `init-${initialQuestion.targetVocab.id}`
                  : `find-${findQuestion.targetId}`
              }
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22 }}
              className="flex min-h-0 w-full flex-1 flex-col items-center justify-center"
            >
              {quizMode === 'find' ? (
                <div className="grid min-h-0 w-full flex-1 max-h-[56dvh] grid-cols-4 gap-2.5 md:gap-4">
                  {findQuestion.options.map((opt) =>
                    opt.imagePath ? (
                      <NormalizedItemCard
                        key={opt.id}
                        imagePath={opt.imagePath}
                        label={opt.label}
                        state={shakeId === opt.id ? 'wrong' : 'default'}
                        onClick={() => handleAnswerFind(opt.id)}
                        className="h-full"
                      />
                    ) : (
                      <motion.button
                        key={opt.id}
                        type="button"
                        whileTap={{ scale: 0.94 }}
                        animate={
                          shakeId === opt.id
                            ? { x: [0, -10, 10, -8, 8, 0] }
                            : { x: 0 }
                        }
                        transition={{ duration: 0.35 }}
                        onClick={() => handleAnswerFind(opt.id)}
                        className={`flex min-h-0 flex-col items-center justify-center rounded-3xl border-4 p-2 shadow-lg md:p-4 ${opt.colorClass}`}
                      >
                        <span className="text-5xl leading-none font-extrabold md:text-7xl">
                          {opt.label}
                        </span>
                        <span className="mt-1 text-sm font-bold opacity-75 md:text-lg">
                          {opt.sublabel}
                        </span>
                      </motion.button>
                    ),
                  )}
                </div>
              ) : (
                <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void audioEngine.playVoice(initialQuestion.targetVocab.audioKey)
                    }
                    className="flex min-h-0 w-full max-w-md flex-1 flex-col items-center justify-center rounded-3xl border-4 border-white bg-white/95 px-4 py-2 shadow-lg"
                  >
                    <div className="flex aspect-square min-h-0 w-full max-w-[78%] flex-1 items-center justify-center p-2">
                      <img
                        src={initialQuestion.targetVocab.imagePath}
                        alt={initialQuestion.targetVocab.word}
                        className="h-full w-full object-contain select-none pointer-events-none drop-shadow-sm"
                      />
                    </div>
                    <p className="mt-0.5 shrink-0 text-sm font-bold text-slate-700 sm:text-base md:text-lg">
                      {initialQuestion.targetVocab.word}
                      {revealedInitial && (
                        <span className="ml-2 rounded-xl bg-emerald-100 px-2 py-0.5 text-emerald-700">
                          → Chữ {initialQuestion.targetLetter.uppercase}
                        </span>
                      )}
                    </p>
                  </button>

                  <div className="grid h-[min(28dvh,96px)] w-full max-w-xl shrink-0 grid-cols-3 gap-3 md:gap-5">
                    {initialQuestion.options.map((opt) => (
                      <motion.button
                        key={opt.id}
                        type="button"
                        whileTap={{ scale: 0.94 }}
                        animate={
                          shakeId === opt.id
                            ? { x: [0, -10, 10, -8, 8, 0] }
                            : { x: 0 }
                        }
                        transition={{ duration: 0.35 }}
                        onClick={() => handleAnswerFind(opt.id)}
                        className={`flex flex-col items-center justify-center rounded-3xl border-4 shadow-lg ${opt.colorClass}`}
                      >
                        <span className="text-4xl leading-none font-extrabold md:text-6xl">
                          {opt.uppercase}
                        </span>
                      </motion.button>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      )}

      {/* LEVEL 3: SEQUENTIAL STROKE-BY-STROKE LETTER & DIGIT TRACING */}
      {level === 3 && (
        <LetterTraceCanvas
          key={traceChar.id}
          character={traceChar}
          onCompleted={() => {
            setTraceSolved(true);
            onEarnStar(1);
          }}
          leftHeaderSlot={
            <>
              <div className="flex gap-1 rounded-2xl bg-white/90 p-1 shadow-xs">
                <button
                  type="button"
                  onClick={() => handleSwitchTraceMode('letters')}
                  className={`rounded-xl px-2.5 py-1 text-xs font-extrabold md:px-3 md:text-sm ${
                    traceMode === 'letters'
                      ? 'bg-rose-500 text-white'
                      : 'text-slate-600'
                  }`}
                >
                  29 Chữ Cái
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchTraceMode('digits')}
                  className={`rounded-xl px-2.5 py-1 text-xs font-extrabold md:px-3 md:text-sm ${
                    traceMode === 'digits'
                      ? 'bg-amber-500 text-white'
                      : 'text-slate-600'
                  }`}
                >
                  Số 0 – 9
                </button>
              </div>

              <div className="flex items-center gap-3">
                <div
                  className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-4 text-4xl font-extrabold shadow-sm md:h-24 md:w-24 md:rounded-3xl md:text-5xl short:h-14 short:w-14 short:text-3xl ${traceChar.colorClass}`}
                >
                  {traceChar.label}
                </div>
                <p className="text-left text-xs font-extrabold text-slate-700 md:text-base">
                  Tô theo hạt sáng từ chấm xanh nhé! ({traceChar.strokes.length} nét)
                </p>
              </div>

              <div className="flex flex-wrap justify-center gap-1">
                {(traceMode === 'letters' ? TRACEABLE_LETTERS : TRACEABLE_DIGITS)
                  .slice(0, 8)
                  .map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        audioEngine.playSfx('sfx/click');
                        setTraceSolved(false);
                        setTraceChar(item);
                      }}
                      className={`h-6 min-w-6 rounded-lg px-1.5 text-xs font-extrabold md:h-7 md:min-w-7 ${
                        traceChar.id === item.id
                          ? 'bg-rose-500 text-white'
                          : 'bg-white/90 text-slate-700'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
              </div>
            </>
          }
          leftFooterSlot={
            <>
              <button
                type="button"
                onClick={() => {
                  audioEngine.playSfx('sfx/click');
                  handleNextTraceChar();
                }}
                className="flex items-center gap-1 rounded-2xl bg-white px-3 py-1.5 text-xs font-extrabold text-slate-700 shadow-sm hover:bg-slate-50 md:px-4 md:py-2 md:text-sm"
              >
                <RefreshCw className="h-4 w-4" />
                Đổi {traceMode === 'letters' ? 'chữ' : 'số'} khác
              </button>
              {traceSolved && (
                <button
                  type="button"
                  onClick={handleNextTraceChar}
                  className="flex items-center gap-1 rounded-2xl bg-emerald-500 px-3 py-1.5 text-xs font-extrabold text-white shadow-sm md:px-4 md:py-2 md:text-sm"
                >
                  <Sparkles className="h-4 w-4" />
                  Tiếp theo
                </button>
              )}
            </>
          }
        />
      )}
    </GameShell>
  );
}
