import { motion } from 'framer-motion';
import { CloudRain, HeartHandshake, TrafficCone } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { GameShell } from '../../components/ui/GameShell';
import { audioEngine } from '../../core/audioEngine';
import { pickNonRepeating, shuffleArray } from '../../core/gameUtils';
import {
  HABIT_QUESTIONS,
  TRAFFIC_QUESTIONS,
  WEATHER_QUESTIONS,
  type HabitQuestion,
  type LifeSkillsTab,
  type TrafficQuestion,
  type WeatherQuestion,
} from '../../data/lifeskills';

export interface LifeSkillsModuleProps {
  totalStars: number;
  onEarnStar: (stars?: number) => void;
  onBackHome: () => void;
}

/**
 * Module 7: Life Skills & World Discovery ("Kỹ Năng Sống")
 * Single-viewport responsive across 844x390 landscape phones and 1280x800 tablets.
 */
export function LifeSkillsModule({
  totalStars,
  onEarnStar,
  onBackHome,
}: LifeSkillsModuleProps) {
  const [tab, setTab] = useState<LifeSkillsTab>('weather');
  const [weatherQ, setWeatherQ] = useState<WeatherQuestion>(() => ({
    ...WEATHER_QUESTIONS[0],
    options: shuffleArray(WEATHER_QUESTIONS[0].options),
  }));
  const [trafficQ, setTrafficQ] = useState<TrafficQuestion>(() => ({
    ...TRAFFIC_QUESTIONS[0],
    options: shuffleArray(TRAFFIC_QUESTIONS[0].options),
  }));
  const [habitQ, setHabitQ] = useState<HabitQuestion>(() => HABIT_QUESTIONS[0]);

  const [shakeId, setShakeId] = useState<string | null>(null);
  const [feedbackText, setFeedbackText] = useState<string | null>(null);
  const [roundCount, setRoundCount] = useState(0);
  const lockRef = useRef(false);

  const currentQuestion =
    tab === 'weather' ? weatherQ : tab === 'traffic' ? trafficQ : habitQ;

  const speakPrompt = useCallback(() => {
    void audioEngine.playVoice(currentQuestion.promptVoiceKey);
  }, [currentQuestion.promptVoiceKey]);

  useEffect(() => {
    return audioEngine.scheduleAutoNarrate(currentQuestion.promptVoiceKey, 200);
  }, [tab, currentQuestion.id, currentQuestion.promptVoiceKey]);

  const nextQuestion = useCallback(
    (targetTab: LifeSkillsTab) => {
      setFeedbackText(null);
      if (targetTab === 'weather') {
        const picked = pickNonRepeating(
          WEATHER_QUESTIONS,
          weatherQ.id,
          (q) => q.id,
        );
        setWeatherQ({ ...picked, options: shuffleArray(picked.options) });
      } else if (targetTab === 'traffic') {
        const picked = pickNonRepeating(
          TRAFFIC_QUESTIONS,
          trafficQ.id,
          (q) => q.id,
        );
        setTrafficQ({ ...picked, options: shuffleArray(picked.options) });
      } else {
        const picked = pickNonRepeating(HABIT_QUESTIONS, habitQ.id, (q) => q.id);
        setHabitQ(picked);
      }
      lockRef.current = false;
    },
    [weatherQ.id, trafficQ.id, habitQ.id],
  );

  const handleCorrectAnswer = (explainText: string, explainVoiceKey: string) => {
    if (lockRef.current) return;
    lockRef.current = true;
    setFeedbackText(explainText);
    audioEngine.playSfx('sfx/correct');
    void audioEngine.playVoice(explainVoiceKey);

    const nextRound = roundCount + 1;
    if (nextRound >= 3) {
      setRoundCount(0);
      window.setTimeout(() => {
        onEarnStar(1);
        nextQuestion(tab);
      }, 2200);
    } else {
      setRoundCount(nextRound);
      window.setTimeout(() => {
        nextQuestion(tab);
      }, 2400);
    }
  };

  const handleWrongAnswer = (id: string) => {
    if (lockRef.current) return;
    audioEngine.playSfx('sfx/gentle-try');
    void audioEngine.playVoice('prompts/thu_lai');
    setShakeId(id);
    window.setTimeout(() => setShakeId(null), 500);
  };

  const tabBar = (
    <div className="flex items-center gap-1 rounded-2xl bg-white/90 p-1 shadow-xs">
      <button
        type="button"
        onClick={() => {
          audioEngine.playSfx('sfx/click');
          lockRef.current = false;
          setFeedbackText(null);
          setTab('weather');
        }}
        className={`flex items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-extrabold whitespace-nowrap md:px-3.5 md:text-sm ${
          tab === 'weather'
            ? 'bg-sky-500 text-white'
            : 'text-slate-700 hover:bg-slate-100'
        }`}
      >
        <CloudRain className="h-3.5 w-3.5" />
        Thời tiết
      </button>
      <button
        type="button"
        onClick={() => {
          audioEngine.playSfx('sfx/click');
          lockRef.current = false;
          setFeedbackText(null);
          setTab('traffic');
        }}
        className={`flex items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-extrabold whitespace-nowrap md:px-3.5 md:text-sm ${
          tab === 'traffic'
            ? 'bg-emerald-500 text-white'
            : 'text-slate-700 hover:bg-slate-100'
        }`}
      >
        <TrafficCone className="h-3.5 w-3.5" />
        Giao thông
      </button>
      <button
        type="button"
        onClick={() => {
          audioEngine.playSfx('sfx/click');
          lockRef.current = false;
          setFeedbackText(null);
          setTab('habits');
        }}
        className={`flex items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-extrabold whitespace-nowrap md:px-3.5 md:text-sm ${
          tab === 'habits'
            ? 'bg-teal-500 text-white'
            : 'text-slate-700 hover:bg-slate-100'
        }`}
      >
        <HeartHandshake className="h-3.5 w-3.5" />
        Thói quen
      </button>
    </div>
  );

  const weatherSceneGradient =
    weatherQ.scene === 'rain'
      ? 'from-sky-200 via-slate-200 to-cyan-100'
      : weatherQ.scene === 'sun'
        ? 'from-amber-200 via-yellow-100 to-orange-100'
        : 'from-cyan-100 via-blue-100 to-indigo-100';

  return (
    <GameShell
      title="Kỹ Năng Sống"
      titleColorClass="text-teal-900"
      bgClassName="bg-gradient-to-br from-teal-50 via-cyan-50 to-emerald-50"
      totalStars={totalStars}
      progressText={`${roundCount}/3`}
      centerSlot={tabBar}
      onRepeatPrompt={speakPrompt}
      onBackHome={onBackHome}
    >
      {/* ACTIVITY 1: WEATHER DRESS & GEAR */}
      {tab === 'weather' && (
        <div className="flex min-h-0 w-full max-w-4xl flex-1 flex-col items-center justify-between gap-2">
          <div
            className={`flex min-h-0 w-full flex-1 items-center justify-center gap-4 rounded-3xl border-4 border-white bg-gradient-to-r ${weatherSceneGradient} px-4 py-2 shadow-md md:gap-8`}
          >
            <motion.img
              key={weatherQ.id}
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              src={weatherQ.sceneImage}
              alt={weatherQ.sceneTitle}
              className="h-[min(32dvh,136px)] w-auto shrink-0 object-contain drop-shadow-md"
            />
            <div className="flex max-w-md flex-col gap-1">
              <span className="inline-block w-fit rounded-full bg-white/85 px-3 py-0.5 text-xs font-extrabold text-teal-800 md:text-sm">
                {weatherQ.sceneTitle}
              </span>
              <p className="text-sm font-extrabold text-slate-800 md:text-xl">
                {feedbackText ?? weatherQ.promptText}
              </p>
            </div>
          </div>

          <div className="grid h-[min(32dvh,118px)] w-full max-w-3xl shrink-0 grid-cols-3 gap-3 md:gap-5">
            {weatherQ.options.map((opt) => {
              const isCorrectRevealed =
                Boolean(feedbackText) && opt.id === weatherQ.correctId;
              return (
                <motion.button
                  key={opt.id}
                  type="button"
                  whileTap={{ scale: 0.93 }}
                  animate={
                    shakeId === opt.id ? { x: [0, -10, 10, -8, 8, 0] } : { x: 0 }
                  }
                  onClick={() =>
                    opt.id === weatherQ.correctId
                      ? handleCorrectAnswer(
                          weatherQ.correctExplainText,
                          weatherQ.correctExplainKey,
                        )
                      : handleWrongAnswer(opt.id)
                  }
                  className={`flex h-full min-h-0 flex-col items-center justify-center rounded-3xl border-4 p-2 shadow-lg transition ${
                    isCorrectRevealed
                      ? 'border-emerald-400 bg-emerald-50 ring-4 ring-emerald-300'
                      : 'border-white bg-white hover:border-teal-300'
                  }`}
                >
                  <img
                    src={opt.imagePath}
                    alt={opt.label}
                    className="min-h-0 flex-1 max-h-[68%] w-auto object-contain"
                  />
                  <span className="mt-1 shrink-0 text-xs font-extrabold text-slate-800 md:text-base">
                    {opt.label}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </div>
      )}

      {/* ACTIVITY 2: TRAFFIC SAFETY */}
      {tab === 'traffic' && (
        <div className="flex min-h-0 w-full max-w-4xl flex-1 flex-col items-center justify-between gap-2">
          <div className="flex min-h-0 w-full flex-1 items-center justify-center gap-4 rounded-3xl border-4 border-white bg-gradient-to-r from-sky-100 via-emerald-50 to-amber-50 px-4 py-2 shadow-md md:gap-8">
            {/* Traffic Signal Housing */}
            <div className="flex shrink-0 flex-col items-center gap-1.5 rounded-2xl border-4 border-slate-700 bg-slate-800 p-2 shadow-lg md:p-2.5">
              {(['red', 'yellow', 'green'] as const).map((color) => {
                const active = trafficQ.light === color;
                const colorCls =
                  color === 'red'
                    ? active
                      ? 'bg-rose-500 ring-4 ring-rose-300 shadow-[0_0_16px_#f43f5e]'
                      : 'bg-rose-950/60'
                    : color === 'yellow'
                      ? active
                        ? 'bg-amber-400 ring-4 ring-amber-200 shadow-[0_0_16px_#fbbf24]'
                        : 'bg-amber-950/60'
                      : active
                        ? 'bg-emerald-400 ring-4 ring-emerald-200 shadow-[0_0_16px_#34d399]'
                        : 'bg-emerald-950/60';
                return (
                  <div
                    key={color}
                    className={`h-6 w-6 rounded-full transition-all md:h-9 md:w-9 short:h-6 short:w-6 ${colorCls}`}
                  />
                );
              })}
            </div>

            <div className="flex max-w-md flex-col gap-1.5">
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-white px-3 py-0.5 text-xs font-extrabold text-slate-800 shadow-2xs md:text-sm">
                  {trafficQ.lightTitle}
                </span>
                <motion.img
                  src="/assets/items/con-vit.png"
                  alt="Bạn nhỏ qua đường"
                  animate={
                    feedbackText && trafficQ.light === 'green'
                      ? { x: [0, 28, 0] }
                      : { x: 0 }
                  }
                  transition={{ duration: 0.9 }}
                  className="h-9 w-9 object-contain md:h-12 md:w-12"
                />
              </div>
              <p className="text-sm font-extrabold text-slate-800 md:text-xl">
                {feedbackText ?? trafficQ.promptText}
              </p>
            </div>
          </div>

          <div className="grid h-[min(32dvh,118px)] w-full max-w-3xl shrink-0 grid-cols-3 gap-3 md:gap-5">
            {trafficQ.options.map((opt) => {
              const isCorrectRevealed =
                Boolean(feedbackText) && opt.id === trafficQ.correctActionId;
              return (
                <motion.button
                  key={opt.id}
                  type="button"
                  whileTap={{ scale: 0.93 }}
                  animate={
                    shakeId === opt.id ? { x: [0, -10, 10, -8, 8, 0] } : { x: 0 }
                  }
                  onClick={() =>
                    opt.id === trafficQ.correctActionId
                      ? handleCorrectAnswer(
                          trafficQ.correctExplainText,
                          trafficQ.correctExplainKey,
                        )
                      : handleWrongAnswer(opt.id)
                  }
                  className={`flex h-full min-h-0 flex-col items-center justify-center rounded-3xl border-4 p-2 shadow-lg transition ${
                    isCorrectRevealed
                      ? 'border-emerald-400 bg-emerald-50 ring-4 ring-emerald-300'
                      : 'border-white bg-white hover:border-emerald-300'
                  }`}
                >
                  <span className="text-3xl leading-none md:text-5xl">
                    {opt.emoji}
                  </span>
                  <span className="mt-1.5 text-center text-xs font-extrabold text-slate-800 md:text-base">
                    {opt.label}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </div>
      )}

      {/* ACTIVITY 3: CLEANUP & DAY/NIGHT GOOD HABITS */}
      {tab === 'habits' && (
        <div className="flex min-h-0 w-full max-w-4xl flex-1 flex-col items-center justify-between gap-2">
          <div className="flex min-h-0 w-full flex-1 items-center justify-center gap-4 rounded-3xl border-4 border-white bg-white/90 px-4 py-2 shadow-md md:gap-8">
            <motion.div
              key={habitQ.id}
              initial={{ scale: 0.85 }}
              animate={{ scale: 1 }}
              className="flex aspect-square h-[min(30dvh,128px)] shrink-0 items-center justify-center rounded-2xl bg-teal-50 p-2"
            >
              {habitQ.itemImage ? (
                <img
                  src={habitQ.itemImage}
                  alt={habitQ.itemLabel}
                  className="max-h-full w-auto object-contain"
                />
              ) : (
                <span className="text-5xl md:text-7xl">{habitQ.itemEmoji}</span>
              )}
            </motion.div>
            <div className="flex max-w-md flex-col gap-1">
              <span className="inline-block w-fit rounded-full bg-teal-100 px-3 py-0.5 text-xs font-extrabold text-teal-800 md:text-sm">
                {habitQ.itemLabel}
              </span>
              <p className="text-sm font-extrabold text-slate-800 md:text-xl">
                {feedbackText ?? habitQ.promptText}
              </p>
            </div>
          </div>

          <div className="grid h-[min(32dvh,122px)] w-full max-w-2xl shrink-0 grid-cols-2 gap-4 md:gap-6">
            {habitQ.buckets.map((bucket) => {
              const isCorrectRevealed =
                Boolean(feedbackText) && bucket.id === habitQ.correctBucketId;
              return (
                <motion.button
                  key={bucket.id}
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  animate={
                    shakeId === bucket.id ? { x: [0, -10, 10, -8, 8, 0] } : { x: 0 }
                  }
                  onClick={() =>
                    bucket.id === habitQ.correctBucketId
                      ? handleCorrectAnswer(
                          habitQ.correctExplainText,
                          habitQ.correctExplainKey,
                        )
                      : handleWrongAnswer(bucket.id)
                  }
                  className={`flex h-full min-h-0 flex-col items-center justify-center rounded-3xl border-4 p-2 shadow-lg transition ${
                    isCorrectRevealed
                      ? 'border-emerald-400 bg-emerald-50 ring-4 ring-emerald-300'
                      : 'border-white bg-white hover:border-teal-300'
                  }`}
                >
                  {bucket.imagePath ? (
                    <img
                      src={bucket.imagePath}
                      alt={bucket.label}
                      className="min-h-0 flex-1 max-h-[65%] w-auto object-contain"
                    />
                  ) : (
                    <span className="text-4xl leading-none md:text-5xl">
                      {bucket.emoji}
                    </span>
                  )}
                  <span className="mt-1 shrink-0 text-sm font-extrabold text-slate-800 md:text-lg">
                    {bucket.label}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </div>
      )}
    </GameShell>
  );
}
