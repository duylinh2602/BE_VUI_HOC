import { motion } from 'framer-motion';
import { BookOpen, RefreshCw, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GameHeader } from '../../components/ui/GameHeader';
import { audioEngine } from '../../core/audioEngine';
import {
  pickDistractors,
  pickNonRepeating,
  shuffleArray,
} from '../../core/gameUtils';
import type { AlphabetItem, Level, VocabItem } from '../../core/types';
import { ALPHABET_ITEMS } from '../../data/alphabet';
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

function buildFindQuestion(lastTargetId: string | null): FindQuestion {
  const useLetter = Math.random() < 0.55;
  if (useLetter) {
    const target = pickNonRepeating(ALPHABET_ITEMS, lastTargetId, (i) => i.id);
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

  const target = pickNonRepeating(VOCABULARY_ITEMS, lastTargetId, (i) => i.id);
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
 * Module 1: Alphabet & Vocabulary across Levels 1-3:
 * - Level 1: Explore 29 Vietnamese letters + 5 vocabulary themes
 * - Level 2: Listen & Find among 4 large cards
 * - Level 3: Canvas letter tracing with 75% path completion
 */
export function AlphabetModule({
  level,
  totalStars,
  onChangeLevel,
  onEarnStar,
  onBackHome,
}: AlphabetModuleProps) {
  // Level 1 state
  const [exploreTab, setExploreTab] = useState<ExploreTab>('letters');
  const [themeFilter, setThemeFilter] = useState<VocabThemeMeta['id']>('all');
  const [activeExploreId, setActiveExploreId] = useState<string>('a');

  // Level 2 state
  const [findQuestion, setFindQuestion] = useState<FindQuestion>(() =>
    buildFindQuestion(null),
  );
  const [shakeId, setShakeId] = useState<string | null>(null);
  const [correctStreak, setCorrectStreak] = useState(0);
  const findLockRef = useRef(false);

  // Level 3 state
  const [traceLetter, setTraceLetter] = useState<AlphabetItem>(ALPHABET_ITEMS[0]);
  const [traceSolved, setTraceSolved] = useState(false);

  const visibleVocab = useMemo(
    () => filterVocabByTheme(VOCABULARY_ITEMS, themeFilter),
    [themeFilter],
  );

  const playCurrentPrompt = useCallback(() => {
    if (level === 1) {
      if (exploreTab === 'letters') {
        const found = ALPHABET_ITEMS.find((l) => l.id === activeExploreId) ?? ALPHABET_ITEMS[0];
        void audioEngine.playVoice(found.exampleAudioKey);
      } else {
        const found = VOCABULARY_ITEMS.find((v) => v.id === activeExploreId) ?? VOCABULARY_ITEMS[0];
        void audioEngine.playVoice(found.audioKey);
      }
      return;
    }

    if (level === 2) {
      const lead =
        findQuestion.kind === 'letter' ? 'prompts/tim_chu' : 'prompts/nghe_va_chon';
      void audioEngine.playSequence([lead, findQuestion.audioKey]);
      return;
    }

    void audioEngine.playVoice(traceLetter.audioKey);
  }, [level, exploreTab, activeExploreId, findQuestion, traceLetter]);

  // Auto-speak prompt when entering Level 2 or changing question/trace letter
  useEffect(() => {
    if (level === 2) {
      const lead =
        findQuestion.kind === 'letter' ? 'prompts/tim_chu' : 'prompts/nghe_va_chon';
      void audioEngine.playSequence([lead, findQuestion.audioKey]);
    } else if (level === 3) {
      void audioEngine.playVoice(traceLetter.audioKey);
    }
  }, [level, findQuestion, traceLetter]);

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
    if (findLockRef.current) {
      return;
    }

    if (optionId === findQuestion.targetId) {
      findLockRef.current = true;
      audioEngine.playSfx('sfx/correct');
      const nextStreak = correctStreak + 1;
      if (nextStreak >= 3) {
        setCorrectStreak(0);
        onEarnStar(1);
      } else {
        setCorrectStreak(nextStreak);
        void audioEngine.playRandomPraise();
      }
      window.setTimeout(() => {
        setFindQuestion((prev) => buildFindQuestion(prev.targetId));
        findLockRef.current = false;
      }, 650);
      return;
    }

    audioEngine.playSfx('sfx/gentle-try');
    void audioEngine.playVoice('prompts/thu_lai');
    setShakeId(optionId);
    window.setTimeout(() => setShakeId(null), 500);
  };

  const handleNextTraceLetter = () => {
    setTraceSolved(false);
    setTraceLetter((prev) =>
      pickNonRepeating(ALPHABET_ITEMS, prev.id, (item) => item.id),
    );
  };

  const activeLetterObj =
    ALPHABET_ITEMS.find((l) => l.id === activeExploreId) ?? ALPHABET_ITEMS[0];
  const activeLetterVocab = ASSET_MANIFEST[activeLetterObj.exampleVocabId];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="relative flex h-full w-full flex-col overflow-hidden bg-gradient-to-br from-rose-50 via-amber-50 to-sky-50"
    >
      <GameHeader
        title="Chữ Cái & Từ Vựng"
        titleColorClass="text-rose-800"
        level={level}
        totalStars={totalStars}
        onChangeLevel={onChangeLevel}
        onRepeatPrompt={playCurrentPrompt}
        onBackHome={onBackHome}
      />

      {/* LEVEL 1: EXPLORE 29 LETTERS & 5 VOCABULARY THEMES */}
      {level === 1 && (
        <div className="flex min-h-0 flex-1 flex-col gap-2 px-3 pb-3 sm:px-6 sm:pb-4">
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  audioEngine.playSfx('sfx/click');
                  setExploreTab('letters');
                }}
                className={`rounded-2xl px-4 py-2 text-sm font-extrabold shadow-xs sm:text-base ${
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
                className={`flex items-center gap-1.5 rounded-2xl px-4 py-2 text-sm font-extrabold shadow-xs sm:text-base ${
                  exploreTab === 'vocab'
                    ? 'bg-sky-500 text-white'
                    : 'bg-white text-slate-700'
                }`}
              >
                <BookOpen className="h-4 w-4" />
                Thẻ Từ Vựng ({VOCABULARY_ITEMS.length})
              </button>
            </div>

            {exploreTab === 'vocab' && (
              <div className="flex flex-wrap gap-1.5">
                {VOCAB_THEMES.map((theme) => (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => {
                      audioEngine.playSfx('sfx/click');
                      setThemeFilter(theme.id);
                    }}
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold sm:text-sm ${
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
            <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-12">
              {/* Spotlight card */}
              <div className="hidden flex-col items-center justify-center rounded-3xl border-4 border-white bg-white/90 p-4 text-center shadow-lg lg:col-span-4 lg:flex">
                <motion.div
                  key={activeLetterObj.id}
                  initial={{ scale: 0.85 }}
                  animate={{ scale: 1 }}
                  className={`flex h-32 w-32 items-center justify-center rounded-3xl border-4 text-6xl font-extrabold shadow-md ${activeLetterObj.colorClass}`}
                >
                  {activeLetterObj.uppercase} {activeLetterObj.lowercase}
                </motion.div>
                <p className="mt-3 text-xl font-extrabold text-slate-800">
                  Chữ “{activeLetterObj.phoneticName}”
                </p>
                {activeLetterVocab && (
                  <div className="mt-3 flex items-center gap-3 rounded-2xl bg-amber-50 px-4 py-2">
                    <img
                      src={activeLetterVocab.imagePath}
                      alt={activeLetterVocab.word}
                      className="h-12 w-12 object-contain"
                    />
                    <span className="text-base font-bold text-amber-900">
                      {activeLetterVocab.word}
                    </span>
                  </div>
                )}
              </div>

              {/* 29 letters grid */}
              <div className="grid min-h-0 flex-1 grid-cols-6 gap-2 overflow-y-auto rounded-3xl bg-white/60 p-2.5 sm:grid-cols-8 lg:col-span-8 lg:grid-cols-6">
                {ALPHABET_ITEMS.map((item) => {
                  const selected = activeExploreId === item.id;
                  return (
                    <motion.button
                      key={item.id}
                      type="button"
                      whileTap={{ scale: 0.9 }}
                      animate={selected ? { scale: 1.07 } : { scale: 1 }}
                      onClick={() => handleSelectLetter(item)}
                      className={`flex flex-col items-center justify-center rounded-2xl border-2 py-2 shadow-sm transition ${item.colorClass} ${
                        selected ? 'ring-4 ring-rose-400' : ''
                      }`}
                    >
                      <span className="text-2xl leading-none font-extrabold sm:text-3xl">
                        {item.uppercase}
                      </span>
                      <span className="mt-0.5 text-xs font-bold opacity-80">
                        {item.lowercase}
                      </span>
                    </motion.button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="grid min-h-0 flex-1 grid-cols-4 gap-2.5 overflow-y-auto rounded-3xl bg-white/60 p-3 sm:grid-cols-5 lg:grid-cols-7">
              {visibleVocab.map((item) => {
                const selected = activeExploreId === item.id;
                return (
                  <motion.button
                    key={item.id}
                    type="button"
                    whileTap={{ scale: 0.92 }}
                    animate={selected ? { scale: 1.08, y: -4 } : { scale: 1, y: 0 }}
                    onClick={() => handleSelectVocab(item)}
                    className={`flex flex-col items-center justify-center rounded-2xl border-2 border-white bg-white p-2 text-center shadow-sm ${
                      selected ? 'ring-4 ring-sky-400' : ''
                    }`}
                  >
                    <img
                      src={item.imagePath}
                      alt={item.word}
                      className="h-14 w-14 object-contain sm:h-16 sm:w-16"
                    />
                    <span className="mt-1.5 line-clamp-1 text-xs font-extrabold text-slate-800 sm:text-sm">
                      {item.word}
                    </span>
                  </motion.button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* LEVEL 2: LISTEN & FIND */}
      {level === 2 && (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 px-4 pb-5">
          <div className="flex items-center gap-3 rounded-3xl border-2 border-white bg-white/90 px-5 py-2.5 shadow-md">
            <img
              src="/assets/mascot.png"
              alt="Gấu Con"
              className="h-12 w-12 object-contain"
            />
            <div>
              <p className="text-lg font-extrabold text-rose-800 sm:text-xl">
                {findQuestion.label}
              </p>
              <div className="mt-1 flex items-center gap-1.5">
                {[0, 1, 2].map((dot) => (
                  <span
                    key={dot}
                    className={`h-2.5 w-8 rounded-full ${
                      dot < correctStreak ? 'bg-emerald-400' : 'bg-slate-200'
                    }`}
                  />
                ))}
                <span className="ml-1 text-xs font-bold text-slate-500">
                  {correctStreak}/3 câu để nhận 1 ★
                </span>
              </div>
            </div>
          </div>

          <div className="grid w-full max-w-3xl grid-cols-2 gap-4 sm:grid-cols-4">
            {findQuestion.options.map((opt) => (
              <motion.button
                key={opt.id}
                type="button"
                whileTap={{ scale: 0.93 }}
                animate={
                  shakeId === opt.id ? { x: [0, -10, 10, -8, 8, 0] } : { x: 0 }
                }
                transition={{ duration: 0.4 }}
                onClick={() => handleAnswerFind(opt.id)}
                className={`flex h-40 flex-col items-center justify-center rounded-[2rem] border-4 p-4 shadow-lg sm:h-48 ${opt.colorClass}`}
              >
                {opt.imagePath ? (
                  <>
                    <img
                      src={opt.imagePath}
                      alt={opt.label}
                      className="h-24 w-24 object-contain sm:h-28 sm:w-28"
                    />
                    <span className="mt-2 text-base font-extrabold text-slate-800">
                      {opt.label}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-6xl font-extrabold sm:text-7xl">
                      {opt.label}
                    </span>
                    <span className="mt-1 text-lg font-bold opacity-75">
                      {opt.sublabel}
                    </span>
                  </>
                )}
              </motion.button>
            ))}
          </div>
        </div>
      )}

      {/* LEVEL 3: LETTER TRACING CANVAS */}
      {level === 3 && (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 px-4 pb-4 sm:flex-row sm:gap-8">
          <div className="flex flex-col items-center gap-3 text-center">
            <div
              className={`flex h-24 w-24 items-center justify-center rounded-3xl border-4 text-5xl font-extrabold shadow-md sm:h-28 sm:w-28 ${traceLetter.colorClass}`}
            >
              {traceLetter.uppercase}
            </div>
            <p className="text-base font-extrabold text-slate-700 sm:text-lg">
              Bé hãy di ngón tay theo chấm bi nhé!
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  audioEngine.playSfx('sfx/click');
                  handleNextTraceLetter();
                }}
                className="flex items-center gap-1.5 rounded-2xl bg-white px-4 py-2 text-sm font-extrabold text-slate-700 shadow-sm hover:bg-slate-50"
              >
                <RefreshCw className="h-4 w-4" />
                Đổi chữ khác
              </button>
              {traceSolved && (
                <button
                  type="button"
                  onClick={handleNextTraceLetter}
                  className="flex items-center gap-1.5 rounded-2xl bg-emerald-500 px-4 py-2 text-sm font-extrabold text-white shadow-sm"
                >
                  <Sparkles className="h-4 w-4" />
                  Chữ tiếp theo
                </button>
              )}
            </div>
          </div>

          <LetterTraceCanvas
            key={traceLetter.id}
            letterItem={traceLetter}
            onCompleted={() => {
              setTraceSolved(true);
              onEarnStar(1);
            }}
          />
        </div>
      )}
    </motion.div>
  );
}
