import { AnimatePresence, motion } from 'framer-motion';
import { BookOpen, ChevronLeft, ChevronRight, PlayCircle } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { GameShell } from '../../components/ui/GameShell';
import { audioEngine } from '../../core/audioEngine';
import { STORIES, type StoryActor } from '../../data/stories';
import { xylophoneSynth } from '../music/xylophoneSynth';

export interface StoriesModuleProps {
  totalStars: number;
  isPaused?: boolean;
  onEarnStar: (stars?: number) => void;
  onBackHome: () => void;
}

const AUTO_FLIP_WAIT_MS = 1800;

/**
 * Module 8: Interactive Picture Stories ("Góc Kể Chuyện")
 * Strict audio-end (`onend`) driven narration with cancelable 1.8s auto-flip ring.
 */
export function StoriesModule({
  totalStars,
  isPaused = false,
  onEarnStar,
  onBackHome,
}: StoriesModuleProps) {
  const [storyId, setStoryId] = useState(STORIES[0].id);
  const [pageIndex, setPageIndex] = useState(0);
  const [autoFlip, setAutoFlip] = useState(true);
  const [isNarrating, setIsNarrating] = useState(true);
  const [autoFlipProgress, setAutoFlipProgress] = useState(0);
  const [bouncingActorId, setBouncingActorId] = useState<string | null>(null);
  const [completedStoryIds, setCompletedStoryIds] = useState<string[]>([]);

  const autoFlipRef = useRef(autoFlip);
  const mountedRef = useRef(true);
  const autoFlipIntervalRef = useRef<number | null>(null);
  const completedRef = useRef(completedStoryIds);
  const onEarnStarRef = useRef(onEarnStar);

  useEffect(() => {
    autoFlipRef.current = autoFlip;
  }, [autoFlip]);

  useEffect(() => {
    completedRef.current = completedStoryIds;
  }, [completedStoryIds]);

  useEffect(() => {
    onEarnStarRef.current = onEarnStar;
  }, [onEarnStar]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (autoFlipIntervalRef.current !== null) {
        window.clearInterval(autoFlipIntervalRef.current);
      }
    };
  }, []);

  const story = STORIES.find((s) => s.id === storyId) ?? STORIES[0];
  const page = story.pages[pageIndex] ?? story.pages[0];
  const isFirstPage = pageIndex === 0;
  const isLastPage = pageIndex === story.pages.length - 1;

  const cancelAutoFlipCountdown = useCallback(() => {
    if (autoFlipIntervalRef.current !== null) {
      window.clearInterval(autoFlipIntervalRef.current);
      autoFlipIntervalRef.current = null;
    }
    setAutoFlipProgress(0);
  }, []);

  const speakCurrentPage = useCallback(() => {
    cancelAutoFlipCountdown();
    setIsNarrating(true);
    const sessionAtStart = audioEngine.getPlaybackSessionId() + 1;
    void audioEngine.playVoiceAsync(page.voiceKey).then(() => {
      if (
        !mountedRef.current ||
        audioEngine.getPlaybackSessionId() !== sessionAtStart
      ) {
        return;
      }
      setIsNarrating(false);
    });
  }, [page.voiceKey, cancelAutoFlipCountdown]);

  useEffect(() => {
    if (isPaused) {
      if (autoFlipIntervalRef.current !== null) {
        window.clearInterval(autoFlipIntervalRef.current);
        autoFlipIntervalRef.current = null;
      }
      audioEngine.stopVoice();
      return;
    }

    let cancelled = false;
    if (autoFlipIntervalRef.current !== null) {
      window.clearInterval(autoFlipIntervalRef.current);
      autoFlipIntervalRef.current = null;
    }

    const startTimer = window.setTimeout(() => {
      if (cancelled) return;
      setIsNarrating(true);
      setAutoFlipProgress(0);
      const sessionAtStart = audioEngine.getPlaybackSessionId() + 1;

      void audioEngine.playVoiceAsync(page.voiceKey).then(() => {
        if (
          cancelled ||
          !mountedRef.current ||
          audioEngine.getPlaybackSessionId() !== sessionAtStart
        ) {
          return;
        }

        setIsNarrating(false);

        if (!autoFlipRef.current) {
          return;
        }

        // Narration finished completely: wait 1.8s with visible ring before turning page
        const waitStartedAt = Date.now();
        setAutoFlipProgress(0.01);

        autoFlipIntervalRef.current = window.setInterval(() => {
          if (cancelled || !mountedRef.current || !autoFlipRef.current) {
            cancelAutoFlipCountdown();
            return;
          }

          const elapsed = Date.now() - waitStartedAt;
          const ratio = Math.min(1, elapsed / AUTO_FLIP_WAIT_MS);
          setAutoFlipProgress(ratio);

          if (ratio >= 1) {
            cancelAutoFlipCountdown();
            if (pageIndex < story.pages.length - 1) {
              setPageIndex((curr) => Math.min(story.pages.length - 1, curr + 1));
            } else if (!completedRef.current.includes(story.id)) {
              setCompletedStoryIds((prev) => [...prev, story.id]);
              onEarnStarRef.current(1);
            }
          }
        }, 50);
      });
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(startTimer);
      if (autoFlipIntervalRef.current !== null) {
        window.clearInterval(autoFlipIntervalRef.current);
        autoFlipIntervalRef.current = null;
      }
      audioEngine.stopVoice();
    };
  }, [
    isPaused,
    story.id,
    story.pages.length,
    page.voiceKey,
    pageIndex,
    cancelAutoFlipCountdown,
  ]);

  const handleSelectStory = (nextId: string) => {
    cancelAutoFlipCountdown();
    audioEngine.stopVoice();
    audioEngine.playSfx('sfx/click');
    setStoryId(nextId);
    setPageIndex(0);
  };

  const handleTapActor = (actor: StoryActor) => {
    cancelAutoFlipCountdown();
    setBouncingActorId(actor.id);
    window.setTimeout(() => {
      if (mountedRef.current) {
        setBouncingActorId((curr) => (curr === actor.id ? null : curr));
      }
    }, 480);

    if (actor.soundType === 'animal' && actor.soundKey) {
      audioEngine.stopVoice();
      setIsNarrating(false);
      xylophoneSynth.playAnimalMotif(actor.soundKey, audioEngine.getSfxVolume());
    } else if (actor.soundType === 'voice' && actor.soundKey) {
      audioEngine.playSfx('sfx/pop');
      setIsNarrating(false);
      void audioEngine.playVoiceAsync(actor.soundKey);
    } else {
      audioEngine.stopVoice();
      setIsNarrating(false);
      audioEngine.playSfx('sfx/pop');
    }
  };

  const handleGoPrev = () => {
    if (isFirstPage) return;
    cancelAutoFlipCountdown();
    audioEngine.stopVoice();
    audioEngine.playSfx('sfx/click');
    setPageIndex((i) => Math.max(0, i - 1));
  };

  const handleGoNext = () => {
    cancelAutoFlipCountdown();
    audioEngine.stopVoice();
    audioEngine.playSfx('sfx/click');
    if (!isLastPage) {
      setPageIndex((i) => Math.min(story.pages.length - 1, i + 1));
      return;
    }
    if (!completedStoryIds.includes(story.id)) {
      setCompletedStoryIds((prev) => [...prev, story.id]);
    }
    audioEngine.playSfx('sfx/correct');
    onEarnStar(1);
  };

  const storyTabs = (
    <div className="flex w-full max-w-5xl shrink-0 items-center justify-start gap-1.5 overflow-x-auto rounded-2xl bg-white/85 p-1 shadow-xs sm:justify-center">
      {STORIES.map((s) => {
        const active = s.id === storyId;
        return (
          <button
            key={s.id}
            type="button"
            onClick={() => handleSelectStory(s.id)}
            className={`flex shrink-0 items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-extrabold whitespace-nowrap md:px-3.5 md:text-xs ${
              active
                ? `${s.badgeColor} text-white shadow-2xs`
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5 shrink-0" />
            {s.title}
          </button>
        );
      })}
    </div>
  );

  const rightControl = (
    <button
      type="button"
      onClick={() => {
        audioEngine.playSfx('sfx/click');
        setAutoFlip((v) => {
          const next = !v;
          if (!next) {
            cancelAutoFlipCountdown();
          }
          return next;
        });
      }}
      aria-label="Bật tắt tự động lật trang"
      className={`flex h-9 items-center gap-1 rounded-2xl border-2 border-white px-2.5 text-[11px] font-extrabold shadow-sm md:h-11 md:px-3 md:text-xs short:h-9 ${
        autoFlip ? 'bg-emerald-500 text-white' : 'bg-white text-slate-600'
      }`}
    >
      <PlayCircle className="h-4 w-4 shrink-0" />
      <span className="hidden sm:inline">
        {autoFlip ? 'Tự lật: BẬT' : 'Tự lật: TẮT'}
      </span>
    </button>
  );

  const ringRadius = 18;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - autoFlipProgress);

  return (
    <GameShell
      title="Kể Chuyện"
      titleColorClass="text-pink-900"
      bgClassName="bg-gradient-to-br from-pink-50 via-rose-50 to-amber-50"
      totalStars={totalStars}
      progressText={`Trang ${pageIndex + 1}/${story.pages.length}`}
      rightSlot={rightControl}
      onRepeatPrompt={speakCurrentPage}
      onBackHome={onBackHome}
    >
      <div
        data-narrating={String(isNarrating)}
        className="flex min-h-0 w-full max-w-5xl flex-1 flex-col items-center justify-between gap-1.5 md:gap-2.5"
      >
        {storyTabs}

        <div className="flex min-h-0 w-full flex-1 items-center justify-between gap-2 md:gap-4">
          {/* Big Left Previous Button */}
          <motion.button
            type="button"
            disabled={isFirstPage}
            whileTap={!isFirstPage ? { scale: 0.9 } : undefined}
            onClick={handleGoPrev}
            aria-label="Trang trước"
            className="flex h-16 w-11 shrink-0 items-center justify-center rounded-2xl border-4 border-white bg-white/95 text-pink-700 shadow-lg disabled:opacity-35 md:h-24 md:w-14 md:rounded-3xl"
          >
            <ChevronLeft className="h-7 w-7 md:h-9 md:w-9" />
          </motion.button>

          {/* Center Interactive Storybook Card */}
          <AnimatePresence mode="wait">
            <motion.div
              key={page.id}
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.22 }}
              className="flex h-full min-h-0 flex-1 flex-col overflow-hidden rounded-3xl border-4 border-white bg-white shadow-xl"
            >
            <div
              className={`relative flex min-h-0 flex-1 flex-col items-center justify-end overflow-hidden bg-gradient-to-b ${page.skyClass}`}
            >
              {page.topDecorImage && (
                <img
                  src={page.topDecorImage}
                  alt="Cảnh nền"
                  className="pointer-events-none absolute top-2 right-4 h-[min(14dvh,64px)] w-auto object-contain opacity-90"
                />
              )}

              <span className="pointer-events-none absolute top-2 left-3 rounded-full bg-white/85 px-2.5 py-0.5 text-[10px] font-extrabold text-pink-800 md:text-xs">
                {isNarrating
                  ? 'Gấu Con đang đọc... (Chạm nhân vật để chơi)'
                  : 'Chạm vào nhân vật nhé! ✨'}
              </span>

              <div className="relative z-10 flex w-full flex-1 items-end justify-center gap-4 px-4 pb-2 md:gap-10">
                {page.actors.map((actor) => {
                  const bouncing = bouncingActorId === actor.id;
                  return (
                    <motion.button
                      key={actor.id}
                      type="button"
                      whileTap={{ scale: 0.9 }}
                      animate={
                        bouncing
                          ? { y: [0, -18, 0], rotate: [0, -8, 8, 0] }
                          : { y: 0, rotate: 0 }
                      }
                      transition={{ duration: 0.45 }}
                      onClick={() => handleTapActor(actor)}
                      className="flex flex-col items-center focus:outline-hidden"
                    >
                      <img
                        src={actor.imagePath}
                        alt={actor.label}
                        className={`${actor.sizeClass} w-auto object-contain drop-shadow-md`}
                      />
                    </motion.button>
                  );
                })}
              </div>

              <div className={`h-4 w-full shrink-0 md:h-6 ${page.groundClass}`} />
            </div>

            <div className="flex shrink-0 flex-col items-center justify-center bg-amber-50/90 px-4 py-2 text-center md:py-3">
              <p className="text-sm leading-snug font-extrabold text-slate-800 md:text-xl">
                {page.subtitle}
              </p>
              {isLastPage && (
                <span className="mt-1 rounded-full bg-pink-100 px-3 py-0.5 text-[11px] font-extrabold text-pink-800 md:text-xs">
                  Bài học: {story.moral}
                </span>
              )}
            </div>
            </motion.div>
          </AnimatePresence>

          {/* Big Right Next / Finish Button with 1.8s Auto-Flip Progress Ring */}
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={handleGoNext}
            aria-label={isLastPage ? 'Hoàn thành truyện' : 'Trang tiếp theo'}
            className={`relative flex h-16 w-11 shrink-0 flex-col items-center justify-center rounded-2xl border-4 border-white shadow-lg md:h-24 md:w-14 md:rounded-3xl ${
              isLastPage
                ? 'bg-emerald-500 text-white'
                : 'bg-pink-500 text-white'
            }`}
          >
            {autoFlipProgress > 0 && (
              <svg
                viewBox="0 0 44 44"
                className="pointer-events-none absolute inset-0 m-auto h-10 w-10 -rotate-90 md:h-12 md:w-12"
              >
                <circle
                  cx="22"
                  cy="22"
                  r={ringRadius}
                  fill="none"
                  stroke="rgba(255,255,255,0.35)"
                  strokeWidth="3.5"
                />
                <circle
                  cx="22"
                  cy="22"
                  r={ringRadius}
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringDashOffset}
                />
              </svg>
            )}
            <ChevronRight className="relative z-10 h-7 w-7 md:h-9 md:w-9" />
          </motion.button>
        </div>
      </div>
    </GameShell>
  );
}
