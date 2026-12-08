import { Volume2, VolumeX } from 'lucide-react';
import { useState } from 'react';
import { audioEngine } from '../core/audioEngine';
import { SFX_MANIFEST, VOICE_MANIFEST } from '../data/audioManifest';

/**
 * Lightweight diagnostic page (#audio-test) for verifying dual-channel
 * offline AudioEngine playback, sequential clips, and safe fallback handling.
 */
export function AudioTestPage() {
  const [muted, setMuted] = useState(audioEngine.isMuted());
  const [lastPlayed, setLastPlayed] = useState<string>('Chưa phát');

  const toggleMute = () => {
    const next = !muted;
    audioEngine.setMuted(next);
    setMuted(next);
  };

  return (
    <main className="flex h-full w-full flex-col gap-4 overflow-y-auto bg-amber-50 p-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-amber-800">
            Kiểm tra hệ thống âm thanh Offline
          </h1>
          <p className="text-sm text-slate-600">
            Đã nạp {Object.keys(VOICE_MANIFEST).length} giọng đọc &{' '}
            {Object.keys(SFX_MANIFEST).length} hiệu ứng SFX • Trạng thái: {lastPlayed}
          </p>
        </div>

        <button
          type="button"
          onClick={toggleMute}
          className="flex items-center gap-2 rounded-2xl bg-white px-4 py-2 font-bold text-slate-700 shadow-sm"
        >
          {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
          {muted ? 'Đang tắt tiếng' : 'Đang bật tiếng'}
        </button>
      </header>

      <section className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => {
            audioEngine.unlockAudio();
            setLastPlayed('Đã mở khóa AudioContext');
          }}
          className="rounded-2xl bg-emerald-500 px-4 py-3 font-bold text-white shadow-sm"
        >
          Unlock Audio
        </button>

        <button
          type="button"
          onClick={() => {
            setLastPlayed('Chuỗi: prompts/tim_chu + letters/a');
            void audioEngine.playSequence(['prompts/tim_chu', 'letters/a']);
          }}
          className="rounded-2xl bg-amber-500 px-4 py-3 font-bold text-white shadow-sm"
        >
          Phát chuỗi: Tìm chữ A
        </button>

        <button
          type="button"
          onClick={() => {
            setLastPlayed('Ngẫu nhiên lời khen');
            void audioEngine.playRandomPraise();
          }}
          className="rounded-2xl bg-sky-500 px-4 py-3 font-bold text-white shadow-sm"
        >
          Khen ngợi ngẫu nhiên
        </button>

        <button
          type="button"
          onClick={() => {
            audioEngine.playSfx('sfx/correct');
            setLastPlayed('SFX: sfx/correct');
          }}
          className="rounded-2xl bg-violet-500 px-4 py-3 font-bold text-white shadow-sm"
        >
          SFX Đúng
        </button>

        <button
          type="button"
          onClick={() => {
            audioEngine.playSfx('sfx/gentle-try');
            setLastPlayed('SFX: sfx/gentle-try');
          }}
          className="rounded-2xl bg-orange-400 px-4 py-3 font-bold text-white shadow-sm"
        >
          SFX Thử lại nhẹ
        </button>

        <button
          type="button"
          onClick={() => {
            setLastPlayed('Test fallback key không tồn tại');
            void audioEngine.playVoice('prompts/missing_test_key');
          }}
          className="rounded-2xl bg-slate-200 px-4 py-3 font-bold text-slate-700 shadow-sm"
        >
          Test Fallback an toàn
        </button>
      </section>
    </main>
  );
}
