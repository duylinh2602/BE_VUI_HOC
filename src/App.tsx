import { Capacitor } from '@capacitor/core';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import { AnimatePresence } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { ParentGateModal } from './components/ParentGateModal';
import { SleepLockOverlay } from './components/SleepLockOverlay';
import { StarRewardOverlay } from './components/StarRewardOverlay';
import { audioEngine } from './core/audioEngine';
import {
  createParentalTimerState,
  tickParentalTimer,
  type TimerLimitOption,
} from './core/parentalTimer';
import {
  applyModuleCompletion,
  clearAllOfflineData,
  createDefaultProfile,
  createDefaultProgress,
  createDefaultStickerBookState,
  DEFAULT_AUDIO_SETTINGS,
  getTodayIsoDate,
  loadAudioSettings,
  loadChildProfile,
  loadProgressState,
  loadStickerBookState,
  saveAudioSettings,
  saveChildProfile,
  saveProgressState,
  saveStickerBookState,
  type StickerBookState,
} from './core/storage';
import type {
  AudioSettings,
  ChildProfile,
  Level,
  ModuleId,
  ParentalTimerState,
  ProgressState,
} from './core/types';
import { AlphabetModule } from './modules/alphabet/AlphabetModule';
import { ColoringModule } from './modules/coloring/ColoringModule';
import { LifeSkillsModule } from './modules/lifeskills/LifeSkillsModule';
import { LogicModule } from './modules/logic/LogicModule';
import { MathModule } from './modules/math/MathModule';
import { MemoryModule } from './modules/memory/MemoryModule';
import { MusicModule } from './modules/music/MusicModule';
import { xylophoneSynth } from './modules/music/xylophoneSynth';
import { STARS_PER_GIFT_BOX } from './data/stickers';
import { ParentDashboard } from './modules/parents/ParentDashboard';
import { StickerBook } from './modules/rewards/StickerBook';
import { StoriesModule } from './modules/stories/StoriesModule';
import { AudioTestPage } from './pages/AudioTestPage';
import { HomeScreen } from './pages/HomeScreen';

type ActiveRoute =
  | { kind: 'home' }
  | { kind: 'parents' }
  | { kind: 'module'; moduleId: ModuleId };
type GatePurpose = 'open-parents' | 'unlock-sleep';

export function App() {
  const isAudioTest =
    typeof window !== 'undefined' && window.location.hash === '#audio-test';

  const [route, setRoute] = useState<ActiveRoute>({ kind: 'home' });
  const [profile, setProfile] = useState<ChildProfile>(createDefaultProfile);
  const [progress, setProgress] = useState<ProgressState>(() =>
    createDefaultProgress('default-child'),
  );
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(
    DEFAULT_AUDIO_SETTINGS,
  );
  const [timerState, setTimerState] = useState<ParentalTimerState>(() =>
    createParentalTimerState(20, 0),
  );

  const [stickerBookState, setStickerBookState] = useState<StickerBookState>(
    createDefaultStickerBookState,
  );
  const [stickerBoxOpen, setStickerBoxOpen] = useState(false);
  const [gatePurpose, setGatePurpose] = useState<GatePurpose | null>(null);
  const [rewardState, setRewardState] = useState<{
    visible: boolean;
    starsEarned: number;
  }>({ visible: false, starsEarned: 1 });

  const lastRewardAtRef = useRef(0);

  // Bootstrap offline state from IndexedDB & setup Capacitor native UI
  useEffect(() => {
    const detachUnlock = audioEngine.attachAutoUnlock();

    if (Capacitor.isNativePlatform()) {
      void StatusBar.setStyle({ style: Style.Light });
      void StatusBar.hide();
      void SplashScreen.hide();
    }

    let cancelled = false;
    void (async () => {
      const [loadedProfile, loadedProgress, loadedAudio, loadedStickers] =
        await Promise.all([
          loadChildProfile(),
          loadProgressState(),
          loadAudioSettings(),
          loadStickerBookState(),
        ]);

      if (cancelled) {
        return;
      }

      setProfile(loadedProfile);
      setProgress(loadedProgress);
      setAudioSettings(loadedAudio);
      setStickerBookState(loadedStickers);
      audioEngine.setVoiceVolume(loadedAudio.voiceVolume);
      audioEngine.setSfxVolume(loadedAudio.sfxVolume);

      setTimerState(
        createParentalTimerState(
          loadedProfile.dailyLimitMinutes,
          loadedProgress.dailyMinutesUsed * 60,
        ),
      );
    })();

    return () => {
      cancelled = true;
      detachUnlock();
    };
  }, []);

  // Eye-protection timer tick every 5s ONLY while foregrounded, plus resume recovery
  useEffect(() => {
    if (
      isAudioTest ||
      timerState.limitMinutes <= 0 ||
      timerState.isLocked ||
      route.kind === 'parents'
    ) {
      return;
    }

    const interval = window.setInterval(() => {
      if (document.visibilityState !== 'visible') {
        return;
      }
      setTimerState((prev) => {
        const nextTimer = tickParentalTimer(prev, 5);
        const nextMinutes = Math.floor(nextTimer.elapsedSecondsToday / 60);
        if (nextMinutes > Math.floor(prev.elapsedSecondsToday / 60)) {
          setProgress((curr) => {
            if (nextMinutes <= curr.dailyMinutesUsed) {
              return curr;
            }
            const updated: ProgressState = {
              ...curr,
              dailyMinutesUsed: nextMinutes,
            };
            void saveProgressState(updated);
            return updated;
          });
        }
        return nextTimer;
      });
    }, 5000);

    return () => {
      window.clearInterval(interval);
    };
  }, [isAudioTest, timerState.limitMinutes, timerState.isLocked, route.kind]);

  // Recover audio & handle overnight calendar rollover when returning from background
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState !== 'visible') {
        return;
      }
      audioEngine.resumeAudioContext();
      xylophoneSynth.resume();

      const today = getTodayIsoDate();
      setProgress((curr) => {
        if (curr.lastSessionDate === today) {
          return curr;
        }
        const rolled: ProgressState = {
          ...curr,
          dailyMinutesUsed: 0,
          lastSessionDate: today,
          streakDays: curr.streakDays + 1,
        };
        void saveProgressState(rolled);
        setTimerState((prevTimer) =>
          createParentalTimerState(prevTimer.limitMinutes, 0),
        );
        return rolled;
      });
    };

    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  if (isAudioTest) {
    return <AudioTestPage />;
  }

  const handleChangeModuleLevel = (moduleId: ModuleId, level: Level) => {
    setProgress((prev) => {
      const next: ProgressState = {
        ...prev,
        modules: {
          ...prev.modules,
          [moduleId]: {
            ...prev.modules[moduleId],
            currentLevel: level,
          },
        },
      };
      void saveProgressState(next);
      return next;
    });
  };

  // Debounced star reward handler preventing duplicate grants from rapid tapping
  const handleEarnStar = (moduleId: ModuleId, starsEarned = 1) => {
    const now = Date.now();
    if (now - lastRewardAtRef.current < 800 || rewardState.visible) {
      return;
    }
    lastRewardAtRef.current = now;

    const levelPlayed = progress.modules[moduleId].currentLevel;
    setProgress((prev) => {
      const next = applyModuleCompletion(prev, moduleId, starsEarned, levelPlayed);
      void saveProgressState(next);
      return next;
    });
    setRewardState({ visible: true, starsEarned });
  };

  const handleChangeTimerLimit = (minutes: TimerLimitOption) => {
    const updatedProfile: ChildProfile = {
      ...profile,
      dailyLimitMinutes: minutes,
      updatedAt: Date.now(),
    };
    setProfile(updatedProfile);
    void saveChildProfile(updatedProfile);
    setTimerState(createParentalTimerState(minutes, 0));
  };

  const handleChangeAudioSettings = (next: AudioSettings) => {
    setAudioSettings(next);
    audioEngine.setVoiceVolume(next.voiceVolume);
    audioEngine.setSfxVolume(next.sfxVolume);
    void saveAudioSettings(next);
  };

  const handleResetAllData = async () => {
    const reset = await clearAllOfflineData();
    setProfile(reset.profile);
    setProgress(reset.progress);
    setStickerBookState(createDefaultStickerBookState());
    setTimerState(createParentalTimerState(reset.profile.dailyLimitMinutes, 0));
  };

  const handleUpdateStickerBook = (next: StickerBookState) => {
    setStickerBookState(next);
    void saveStickerBookState(next);
  };

  const availableGiftBoxes = Math.max(
    0,
    Math.floor(progress.totalStars / STARS_PER_GIFT_BOX) -
      stickerBookState.openedBoxes,
  );

  const handleGateUnlocked = () => {
    const purpose = gatePurpose;
    setGatePurpose(null);

    if (purpose === 'open-parents') {
      setRoute({ kind: 'parents' });
    } else if (purpose === 'unlock-sleep') {
      setTimerState((prev) => createParentalTimerState(prev.limitMinutes, 0));
    }
  };

  const isOverlayPaused =
    rewardState.visible ||
    stickerBoxOpen ||
    timerState.isLocked ||
    gatePurpose !== null;

  return (
    <div className="relative h-dvh w-screen overflow-hidden select-none">
      <AnimatePresence mode="wait">
        {route.kind === 'home' && (
          <HomeScreen
            key="home"
            progress={progress}
            availableGiftBoxes={availableGiftBoxes}
            onSelectModule={(moduleId) => setRoute({ kind: 'module', moduleId })}
            onOpenStickerBox={() => setStickerBoxOpen(true)}
            onOpenParentGate={() => setGatePurpose('open-parents')}
          />
        )}

        {route.kind === 'module' && route.moduleId === 'alphabet' && (
          <AlphabetModule
            key="module-alphabet"
            level={progress.modules.alphabet.currentLevel}
            totalStars={progress.totalStars}
            onChangeLevel={(lvl) => handleChangeModuleLevel('alphabet', lvl)}
            onEarnStar={(stars = 1) => handleEarnStar('alphabet', stars)}
            onBackHome={() => setRoute({ kind: 'home' })}
          />
        )}

        {route.kind === 'module' && route.moduleId === 'math' && (
          <MathModule
            key="module-math"
            level={progress.modules.math.currentLevel}
            totalStars={progress.totalStars}
            onChangeLevel={(lvl) => handleChangeModuleLevel('math', lvl)}
            onEarnStar={(stars = 1) => handleEarnStar('math', stars)}
            onBackHome={() => setRoute({ kind: 'home' })}
          />
        )}

        {route.kind === 'module' && route.moduleId === 'memory' && (
          <MemoryModule
            key="module-memory"
            level={progress.modules.memory.currentLevel}
            totalStars={progress.totalStars}
            isPaused={isOverlayPaused}
            onChangeLevel={(lvl) => handleChangeModuleLevel('memory', lvl)}
            onEarnStar={(stars = 1) => handleEarnStar('memory', stars)}
            onBackHome={() => setRoute({ kind: 'home' })}
          />
        )}

        {route.kind === 'module' && route.moduleId === 'logic' && (
          <LogicModule
            key="module-logic"
            level={progress.modules.logic.currentLevel}
            totalStars={progress.totalStars}
            onChangeLevel={(lvl) => handleChangeModuleLevel('logic', lvl)}
            onEarnStar={(stars = 1) => handleEarnStar('logic', stars)}
            onBackHome={() => setRoute({ kind: 'home' })}
          />
        )}

        {route.kind === 'module' && route.moduleId === 'coloring' && (
          <ColoringModule
            key="module-coloring"
            totalStars={progress.totalStars}
            onEarnStar={(stars = 1) => handleEarnStar('coloring', stars)}
            onBackHome={() => setRoute({ kind: 'home' })}
          />
        )}

        {route.kind === 'module' && route.moduleId === 'music' && (
          <MusicModule
            key="module-music"
            totalStars={progress.totalStars}
            onEarnStar={(stars = 1) => handleEarnStar('music', stars)}
            onBackHome={() => setRoute({ kind: 'home' })}
          />
        )}

        {route.kind === 'module' && route.moduleId === 'lifeskills' && (
          <LifeSkillsModule
            key="module-lifeskills"
            totalStars={progress.totalStars}
            onEarnStar={(stars = 1) => handleEarnStar('lifeskills', stars)}
            onBackHome={() => setRoute({ kind: 'home' })}
          />
        )}

        {route.kind === 'module' && route.moduleId === 'stories' && (
          <StoriesModule
            key="module-stories"
            totalStars={progress.totalStars}
            isPaused={isOverlayPaused}
            onEarnStar={(stars = 1) => handleEarnStar('stories', stars)}
            onBackHome={() => setRoute({ kind: 'home' })}
          />
        )}

        {route.kind === 'parents' && (
          <ParentDashboard
            key="parents"
            progress={progress}
            timerState={timerState}
            audioSettings={audioSettings}
            onChangeTimerLimit={handleChangeTimerLimit}
            onChangeAudioSettings={handleChangeAudioSettings}
            onPreviewSleepLock={() => {
              setRoute({ kind: 'home' });
              setTimerState((prev) => ({
                ...prev,
                limitMinutes: prev.limitMinutes === 0 ? 15 : prev.limitMinutes,
                isLocked: true,
              }));
            }}
            onResetAllData={handleResetAllData}
            onBackHome={() => setRoute({ kind: 'home' })}
          />
        )}
      </AnimatePresence>

      {/* Mystery Gift Box & Free-Placement Sticker Board */}
      <StickerBook
        open={stickerBoxOpen}
        totalStars={progress.totalStars}
        stickerState={stickerBookState}
        onUpdateStickerState={handleUpdateStickerBook}
        onClose={() => setStickerBoxOpen(false)}
      />

      {/* Celebratory Star Reward Overlay */}
      <StarRewardOverlay
        visible={rewardState.visible}
        starsEarned={rewardState.starsEarned}
        onDismiss={() => setRewardState((prev) => ({ ...prev, visible: false }))}
      />

      {/* Sleep Lock Overlay when eye-protection timer expires */}
      <SleepLockOverlay
        visible={timerState.isLocked}
        onRequestUnlock={() => setGatePurpose('unlock-sleep')}
      />

      {/* Parental Gate Modal (3-second hold or math problem) */}
      <ParentGateModal
        open={gatePurpose !== null}
        subtitle={
          gatePurpose === 'unlock-sleep'
            ? 'Xác nhận phụ huynh để mở khóa màn hình nghỉ mắt'
            : 'Dành riêng cho Ba Mẹ — giữ nút 3 giây hoặc trả lời phép tính'
        }
        onClose={() => setGatePurpose(null)}
        onUnlocked={handleGateUnlocked}
      />
    </div>
  );
}

export default App;
