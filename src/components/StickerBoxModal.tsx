import { AnimatePresence, motion } from 'framer-motion';
import { Gift, Lock, Sparkles, Star, X } from 'lucide-react';
import { audioEngine } from '../core/audioEngine';
import { ASSET_MANIFEST } from '../data/assetManifest';

export interface StickerBoxModalProps {
  open: boolean;
  totalStars: number;
  onClose: () => void;
}

const STICKER_IDS = [
  'con-meo',
  'con-cho',
  'con-tho',
  'con-voi',
  'con-su-tu',
  'con-buom',
  'qua-tao',
  'banh-kem',
  'o-to',
  'ten-lua',
  'cau-vong',
  'ngoi-sao',
] as const;

const STARS_PER_STICKER = 2;

/**
 * "Hộp Quà Nhãn Dán" modal displaying collectible offline stickers unlocked by earned stars.
 */
export function StickerBoxModal({ open, totalStars, onClose }: StickerBoxModalProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Hộp Quà Nhãn Dán"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs"
        >
          <motion.div
            initial={{ scale: 0.9, y: 16 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.92, opacity: 0 }}
            className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-[2rem] border-4 border-amber-200 bg-amber-50 shadow-2xl"
          >
            <header className="flex items-center justify-between border-b-2 border-amber-200/80 bg-white/80 px-6 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-400 text-amber-950">
                  <Gift className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="text-xl font-extrabold text-amber-900 sm:text-2xl">
                    Hộp Quà Nhãn Dán
                  </h2>
                  <p className="text-xs font-semibold text-amber-700 sm:text-sm">
                    Mỗi {STARS_PER_STICKER} sao mở khóa 1 nhãn dán mới! Hiện có {totalStars} sao.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  audioEngine.playSfx('sfx/click');
                  onClose();
                }}
                aria-label="Đóng hộp quà"
                className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-100 text-amber-900 hover:bg-amber-200"
              >
                <X className="h-6 w-6" />
              </button>
            </header>

            <div className="grid flex-1 grid-cols-3 gap-3 overflow-y-auto p-5 sm:grid-cols-4 sm:gap-4">
              {STICKER_IDS.map((id, index) => {
                const entry = ASSET_MANIFEST[id];
                const requiredStars = index * STARS_PER_STICKER;
                const unlocked = totalStars >= requiredStars;

                if (!entry) {
                  return null;
                }

                return (
                  <motion.button
                    key={id}
                    type="button"
                    whileTap={unlocked ? { scale: 0.93 } : undefined}
                    onClick={() => {
                      if (unlocked) {
                        audioEngine.playSfx('sfx/pop');
                        void audioEngine.playVoice(`items/${id}`);
                      } else {
                        audioEngine.playSfx('sfx/gentle-try');
                      }
                    }}
                    className={`relative flex flex-col items-center justify-center rounded-3xl border-2 p-3 transition ${
                      unlocked
                        ? 'border-amber-300 bg-white shadow-sm hover:border-amber-400'
                        : 'border-slate-200 bg-slate-100/80 opacity-80'
                    }`}
                  >
                    <div className="relative flex h-16 w-16 items-center justify-center sm:h-20 sm:w-20">
                      <img
                        src={entry.imagePath}
                        alt={entry.word}
                        className={`h-full w-full object-contain ${
                          unlocked ? '' : 'brightness-50 grayscale opacity-40'
                        }`}
                      />
                      {!unlocked && (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <div className="rounded-full bg-slate-700/80 p-2 text-white">
                            <Lock className="h-4 w-4" />
                          </div>
                        </div>
                      )}
                      {unlocked && (
                        <Sparkles className="absolute -top-1 -right-1 h-4 w-4 text-amber-400" />
                      )}
                    </div>

                    <p className="mt-2 text-sm font-bold text-slate-800">
                      {unlocked ? entry.word : `Cần ${requiredStars} ★`}
                    </p>
                    {!unlocked && (
                      <span className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-amber-700">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                        +{Math.max(0, requiredStars - totalStars)} nữa
                      </span>
                    )}
                  </motion.button>
                );
              })}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
