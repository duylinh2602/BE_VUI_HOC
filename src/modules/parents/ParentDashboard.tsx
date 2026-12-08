import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  BarChart3,
  Clock,
  Moon,
  Star,
  Trash2,
  Volume2,
} from 'lucide-react';
import { useState } from 'react';
import { BackHomeButton } from '../../components/ui/BackHomeButton';
import { audioEngine } from '../../core/audioEngine';
import {
  formatMinutesSeconds,
  getRemainingSeconds,
  TIMER_LIMIT_OPTIONS,
  type TimerLimitOption,
} from '../../core/parentalTimer';
import type {
  AudioSettings,
  ParentalTimerState,
  ProgressState,
} from '../../core/types';
import { LEARNING_MODULES } from '../../data/modules';

export interface ParentDashboardProps {
  progress: ProgressState;
  timerState: ParentalTimerState;
  audioSettings: AudioSettings;
  onChangeTimerLimit: (minutes: TimerLimitOption) => void;
  onChangeAudioSettings: (next: AudioSettings) => void;
  onPreviewSleepLock: () => void;
  onResetAllData: () => Promise<void>;
  onBackHome: () => void;
}

/**
 * Parent Dashboard ("Góc Phụ Huynh") for eye-protection timer, 6-skill progress stats,
 * voice/SFX volume sliders, and confirmed data reset.
 */
export function ParentDashboard({
  progress,
  timerState,
  audioSettings,
  onChangeTimerLimit,
  onChangeAudioSettings,
  onPreviewSleepLock,
  onResetAllData,
  onBackHome,
}: ParentDashboardProps) {
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const remainingSeconds = getRemainingSeconds(timerState);
  const totalActivities = Object.values(progress.modules).reduce(
    (sum, mod) => sum + mod.completedActivities,
    0,
  );

  const handleConfirmReset = async () => {
    setResetting(true);
    try {
      await onResetAllData();
      audioEngine.playSfx('sfx/correct');
      setConfirmResetOpen(false);
    } finally {
      setResetting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      className="flex h-full w-full flex-col overflow-hidden bg-slate-100"
    >
      {/* Top Bar */}
      <header className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 py-3 shadow-xs sm:px-6">
        <BackHomeButton onClick={onBackHome} />

        <div className="text-center">
          <h1 className="text-xl font-extrabold text-slate-800 sm:text-2xl">
            Góc Phụ Huynh
          </h1>
          <p className="hidden text-xs font-semibold text-slate-500 sm:block">
            Quản lý thời gian học, tiến độ 8 kỹ năng & âm thanh
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-2xl bg-amber-100 px-3.5 py-2 text-amber-900">
          <Star className="h-5 w-5 fill-amber-400 text-amber-500" />
          <span className="text-base font-extrabold">{progress.totalStars}</span>
        </div>
      </header>

      {/* Main 3-column Landscape Dashboard */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 lg:grid-cols-12 lg:overflow-hidden lg:p-5">
        {/* Left Column: Eye-protection Timer + Audio Settings */}
        <div className="flex flex-col gap-4 lg:col-span-5">
          {/* Eye-protection timer */}
          <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600">
                  <Clock className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-slate-800 sm:text-lg">
                    Hẹn giờ bảo vệ mắt
                  </h2>
                  <p className="text-xs font-semibold text-slate-500">
                    {remainingSeconds === null
                      ? 'Đang tắt giới hạn thời gian'
                      : `Còn lại hôm nay: ${formatMinutesSeconds(remainingSeconds)}`}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  audioEngine.playSfx('sfx/click');
                  onPreviewSleepLock();
                }}
                className="flex items-center gap-1.5 rounded-xl bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
              >
                <Moon className="h-3.5 w-3.5" />
                Ngủ thử
              </button>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {TIMER_LIMIT_OPTIONS.map((opt) => {
                const active = timerState.limitMinutes === opt.minutes;
                return (
                  <button
                    key={opt.minutes}
                    type="button"
                    onClick={() => {
                      audioEngine.playSfx('sfx/click');
                      onChangeTimerLimit(opt.minutes);
                    }}
                    className={`rounded-2xl border-2 py-2.5 text-sm font-extrabold transition ${
                      active
                        ? 'border-indigo-500 bg-indigo-500 text-white shadow-sm'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Audio Volume Controls */}
          <section className="flex flex-1 flex-col justify-between rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
            <div>
              <div className="mb-3 flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-100 text-sky-600">
                  <Volume2 className="h-5 w-5" />
                </div>
                <h2 className="text-base font-extrabold text-slate-800 sm:text-lg">
                  Âm lượng
                </h2>
              </div>

              <div className="space-y-4">
                <div>
                  <div className="mb-1 flex items-center justify-between text-sm font-bold text-slate-700">
                    <span>Giọng đọc tiếng Việt</span>
                    <span>{Math.round(audioSettings.voiceVolume * 100)}%</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(audioSettings.voiceVolume * 100)}
                      onChange={(e) => {
                        const voiceVolume = Number(e.target.value) / 100;
                        onChangeAudioSettings({ ...audioSettings, voiceVolume });
                      }}
                      className="h-2.5 flex-1 accent-sky-500"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        void audioEngine.playVoice('praises/praise-01');
                      }}
                      className="rounded-xl bg-sky-100 px-3 py-1.5 text-xs font-bold text-sky-800 hover:bg-sky-200"
                    >
                      Nghe thử
                    </button>
                  </div>
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between text-sm font-bold text-slate-700">
                    <span>Hiệu ứng âm thanh (SFX)</span>
                    <span>{Math.round(audioSettings.sfxVolume * 100)}%</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(audioSettings.sfxVolume * 100)}
                      onChange={(e) => {
                        const sfxVolume = Number(e.target.value) / 100;
                        onChangeAudioSettings({ ...audioSettings, sfxVolume });
                      }}
                      className="h-2.5 flex-1 accent-amber-500"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        audioEngine.playSfx('sfx/correct');
                      }}
                      className="rounded-xl bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-200"
                    >
                      Nghe thử
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-4 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => {
                  audioEngine.playSfx('sfx/click');
                  setConfirmResetOpen(true);
                }}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-rose-200 bg-rose-50 py-2.5 text-sm font-extrabold text-rose-700 hover:bg-rose-100"
              >
                <Trash2 className="h-4 w-4" />
                Xóa dữ liệu học tập
              </button>
            </div>
          </section>
        </div>

        {/* Right Column: Progress across 6 skills */}
        <section className="flex min-h-0 flex-col rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600">
                <BarChart3 className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-slate-800 sm:text-lg">
                  Thống kê tiến độ 8 nhóm kỹ năng
                </h2>
                <p className="text-xs font-semibold text-slate-500">
                  Tổng bài đã hoàn thành: {totalActivities} • Chuỗi ngày học: {progress.streakDays} ngày
                </p>
              </div>
            </div>
          </div>

          <div className="grid min-h-0 flex-1 grid-cols-1 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2">
            {LEARNING_MODULES.map((mod) => {
              const stat = progress.modules[mod.id];
              const pct = Math.min(100, stat.completedActivities * 10);

              return (
                <div
                  key={mod.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-100 bg-slate-50/80 p-3.5"
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={mod.previewImage}
                      alt={mod.title}
                      className="h-11 w-11 shrink-0 rounded-xl bg-white p-1 object-contain shadow-2xs"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-extrabold text-slate-800">
                        {mod.title}
                      </p>
                      <p className="text-xs font-semibold text-slate-500">
                        Cấp {stat.currentLevel} ★ • {stat.completedActivities} bài hoàn thành
                      </p>
                    </div>
                    <span className="flex items-center gap-1 rounded-xl bg-amber-100 px-2 py-1 text-xs font-extrabold text-amber-800">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                      {stat.starsEarned}
                    </span>
                  </div>

                  <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={`h-full rounded-full transition-all ${mod.badgeBgClass}`}
                      style={{ width: `${Math.max(pct, stat.completedActivities > 0 ? 12 : 0)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Confirmation dialog for resetting offline learning data */}
      <AnimatePresence>
        {confirmResetOpen && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Xác nhận xóa dữ liệu"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          >
            <motion.div
              initial={{ scale: 0.92 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              className="w-full max-w-md rounded-3xl border-2 border-rose-200 bg-white p-6 text-center shadow-2xl"
            >
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
                <AlertTriangle className="h-8 w-8" />
              </div>
              <h3 className="text-xl font-extrabold text-slate-800">
                Xóa toàn bộ dữ liệu học tập?
              </h3>
              <p className="mt-2 text-sm font-semibold text-slate-600">
                Số sao, tiến độ 6 kỹ năng và tranh bé đã tô sẽ bị đặt lại về 0 và không thể hoàn tác.
              </p>

              <div className="mt-6 flex gap-3">
                <button
                  type="button"
                  disabled={resetting}
                  onClick={() => {
                    audioEngine.playSfx('sfx/click');
                    setConfirmResetOpen(false);
                  }}
                  className="flex-1 rounded-2xl bg-slate-100 py-3 font-bold text-slate-700 hover:bg-slate-200"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={resetting}
                  onClick={() => void handleConfirmReset()}
                  className="flex-1 rounded-2xl bg-rose-600 py-3 font-extrabold text-white hover:bg-rose-700"
                >
                  {resetting ? 'Đang xóa...' : 'Xác nhận xóa'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
