import { AnimatePresence, motion } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { GameShell } from '../../components/ui/GameShell';
import { NormalizedItemCard } from '../../components/ui/NormalizedItemCard';
import { audioEngine } from '../../core/audioEngine';
import { shuffleArray } from '../../core/gameUtils';
import { SmartDeck } from '../../core/smartDeck';
import type { Level } from '../../core/types';
import {
  getLifeSkillScenariosByLevel,
  type LifeSkillScenario,
} from '../../data/lifeSkillsData';

export interface LifeSkillsModuleProps {
  totalStars: number;
  onEarnStar: (stars?: number) => void;
  onBackHome: () => void;
}

function createLevelDecks(): Record<Level, SmartDeck<LifeSkillScenario>> {
  return {
    1: new SmartDeck(getLifeSkillScenariosByLevel(1), {
      getId: (s) => s.id,
      groupBy: (s) => s.category,
    }),
    2: new SmartDeck(getLifeSkillScenariosByLevel(2), {
      getId: (s) => s.id,
      groupBy: (s) => s.category,
    }),
    3: new SmartDeck(getLifeSkillScenariosByLevel(3), {
      getId: (s) => s.id,
      groupBy: (s) => s.category,
    }),
  };
}

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

/**
 * Module 7: Kỹ Năng Sống ("Bé Học Kỹ Năng Sống" — 30 thực hành chia 3 cấp độ 1★/2★/3★)
 * - SmartDeck per level prevents duplicate scenarios across full 10-card cycles.
 * - Strict audio sync & interaction lock (`isTransitioning`): wrong answers replay warm hints
 *   before unlocking; correct answers play random praise + full educational explanation
 *   completely + 700ms buffer before advancing to the next question.
 */
export function LifeSkillsModule({
  totalStars,
  onEarnStar,
  onBackHome,
}: LifeSkillsModuleProps) {
  const [level, setLevel] = useState<Level>(1);
  const [decks] = useState<Record<Level, SmartDeck<LifeSkillScenario>>>(() =>
    createLevelDecks(),
  );

  const drawScenario = useCallback(
    (targetLevel: Level): LifeSkillScenario => {
      const raw = decks[targetLevel].next();
      return {
        ...raw,
        options: shuffleArray(raw.options),
      };
    },
    [decks],
  );

  const [scenario, setScenario] = useState<LifeSkillScenario>(() => {
    const raw = decks[1].next();
    return {
      ...raw,
      options: shuffleArray(raw.options),
    };
  });
  const [roundCount, setRoundCount] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [revealedCorrect, setRevealedCorrect] = useState(false);
  const [shakeId, setShakeId] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    kind: 'correct' | 'wrong';
    text: string;
  } | null>(null);

  const flowIdRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      flowIdRef.current += 1;
      audioEngine.stopVoice();
    };
  }, []);

  // Auto-narrate scenario question cleanly whenever scenario or level changes
  useEffect(() => {
    return audioEngine.scheduleAutoNarrate(scenario.questionAudioKey, 200);
  }, [level, scenario.id, scenario.questionAudioKey]);

  const speakPrompt = useCallback(() => {
    if (isTransitioning) {
      return;
    }
    void audioEngine.playVoiceAsync(scenario.questionAudioKey);
  }, [isTransitioning, scenario.questionAudioKey]);

  const handleChangeLevel = useCallback(
    (nextLevel: Level) => {
      audioEngine.stopVoice();
      flowIdRef.current += 1;
      setIsTransitioning(false);
      setRevealedCorrect(false);
      setShakeId(null);
      setFeedbackBanner(null);
      setRoundCount(0);
      setLevel(nextLevel);
      setScenario(drawScenario(nextLevel));
    },
    [drawScenario],
  );

  const handleSelectOption = async (optionId: string) => {
    if (isTransitioning) {
      return;
    }

    const myFlowId = flowIdRef.current;

    if (optionId !== scenario.correctId) {
      // Wrong choice: brief lock >= 600ms, gentle shake, gentle SFX + warm hint voice, keep same question
      setIsTransitioning(true);
      setShakeId(optionId);
      setFeedbackBanner({
        kind: 'wrong',
        text: scenario.wrongHintText,
      });
      audioEngine.playSfx('sfx/gentle-try');

      window.setTimeout(() => {
        if (mountedRef.current && flowIdRef.current === myFlowId) {
          setShakeId(null);
        }
      }, 550);

      await Promise.all([
        audioEngine.playVoiceAsync(scenario.wrongHintAudioKey),
        waitMs(600),
      ]);

      if (!mountedRef.current || flowIdRef.current !== myFlowId) {
        return;
      }

      setShakeId(null);
      setIsTransitioning(false);
      return;
    }

    // Correct choice: immediately lock buttons, highlight answer, play correct SFX + praise + full explanation
    setIsTransitioning(true);
    setRevealedCorrect(true);
    setShakeId(null);
    setFeedbackBanner({
      kind: 'correct',
      text: scenario.explainText,
    });
    audioEngine.playSfx('sfx/correct');

    const randomPraise = audioEngine.getRandomPraiseKey();
    await audioEngine.playSequenceAsync([randomPraise, scenario.explainAudioKey]);

    if (!mountedRef.current || flowIdRef.current !== myFlowId) {
      return;
    }

    // Hold 700ms after explanation completely finishes so child can absorb feedback before switching
    await waitMs(700);

    if (!mountedRef.current || flowIdRef.current !== myFlowId) {
      return;
    }

    const nextRound = roundCount + 1;
    if (nextRound >= 3) {
      setRoundCount(0);
      onEarnStar(1);
    } else {
      setRoundCount(nextRound);
    }

    flowIdRef.current += 1;
    setFeedbackBanner(null);
    setRevealedCorrect(false);
    setIsTransitioning(false);
    setScenario(drawScenario(level));
  };

  return (
    <GameShell
      title="Kỹ Năng Sống"
      titleColorClass="text-teal-900"
      bgClassName="bg-gradient-to-br from-teal-50 via-cyan-50 to-emerald-50"
      totalStars={totalStars}
      level={level}
      onChangeLevel={handleChangeLevel}
      progressText={`${roundCount}/3`}
      onRepeatPrompt={speakPrompt}
      onBackHome={onBackHome}
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={`${level}-${scenario.id}`}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.22 }}
          className="flex min-h-0 w-full max-w-4xl flex-1 flex-col items-center justify-between gap-2"
        >
          {/* Top Scenario Banner with Normalized Illustration */}
          <div
            className={`flex min-h-0 w-full flex-1 items-center justify-center gap-3 rounded-3xl border-4 border-white bg-gradient-to-r ${scenario.bannerGradient} px-4 py-2 shadow-md md:gap-7 md:px-6`}
          >
            {scenario.trafficLight && (
              <div
                aria-label={`Đèn giao thông ${scenario.trafficLight === 'red' ? 'đỏ' : 'xanh'}`}
                className="flex shrink-0 flex-col items-center gap-1 rounded-2xl border-4 border-slate-700 bg-slate-800 p-1.5 shadow-lg md:gap-1.5 md:p-2"
              >
                {(['red', 'yellow', 'green'] as const).map((color) => {
                  const active = scenario.trafficLight === color;
                  const cls =
                    color === 'red'
                      ? active
                        ? 'bg-rose-500 ring-4 ring-rose-300 shadow-[0_0_16px_#f43f5e]'
                        : 'bg-rose-950/60'
                      : color === 'yellow'
                        ? 'bg-amber-950/60'
                        : active
                          ? 'bg-emerald-400 ring-4 ring-emerald-200 shadow-[0_0_16px_#34d399]'
                          : 'bg-emerald-950/60';
                  return (
                    <div
                      key={color}
                      className={`h-5 w-5 rounded-full transition-all md:h-8 md:w-8 short:h-5 short:w-5 ${cls}`}
                    />
                  );
                })}
              </div>
            )}

            <div className="flex aspect-square h-[min(28dvh,136px)] max-h-full shrink-0 items-center justify-center rounded-2xl bg-white/85 p-2 shadow-xs md:p-3">
              <img
                src={scenario.sceneImage}
                alt={scenario.sceneTitle}
                className="h-full w-full select-none object-contain drop-shadow-sm pointer-events-none"
              />
            </div>

            <div className="flex min-w-0 max-w-lg flex-col gap-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-3 py-0.5 text-xs font-extrabold text-teal-800 shadow-2xs md:text-sm">
                  <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                  {scenario.sceneTitle}
                </span>
              </div>

              <p
                className={`rounded-2xl px-2.5 py-1 text-sm leading-snug font-extrabold md:text-lg lg:text-xl ${
                  feedbackBanner?.kind === 'correct'
                    ? 'bg-emerald-50/90 text-emerald-800 ring-2 ring-emerald-300'
                    : feedbackBanner?.kind === 'wrong'
                      ? 'bg-amber-50/90 text-amber-900 ring-2 ring-amber-300'
                      : 'text-slate-800'
                }`}
              >
                {feedbackBanner?.text ?? scenario.questionText}
              </p>
            </div>
          </div>

          {/* Bottom 3 Normalized Choices */}
          <div className="mx-auto grid h-[min(33dvh,164px)] max-h-[33dvh] w-full max-w-[90vw] shrink-0 grid-cols-3 gap-3 md:max-w-3xl md:gap-5">
            {scenario.options.map((opt) => {
              const isCorrectOption = opt.id === scenario.correctId;
              const isCorrectRevealed = revealedCorrect && isCorrectOption;
              const cardState = isCorrectRevealed
                ? 'correct'
                : shakeId === opt.id
                  ? 'wrong'
                  : isTransitioning
                    ? 'disabled'
                    : 'default';

              return (
                <NormalizedItemCard
                  key={opt.id}
                  imagePath={opt.imagePath}
                  label={opt.label}
                  state={cardState}
                  disabled={isTransitioning}
                  onClick={() => void handleSelectOption(opt.id)}
                  className="h-full w-full"
                />
              );
            })}
          </div>
        </motion.div>
      </AnimatePresence>
    </GameShell>
  );
}
