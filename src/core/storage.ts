import { del, get, set } from 'idb-keyval';
import type {
  ArtworkRecord,
  AudioSettings,
  ChildProfile,
  Level,
  ModuleId,
  ModuleProgress,
  ProgressState,
} from './types';

const KEYS = {
  PROFILE: 'bvh:profile',
  PROGRESS: 'bvh:progress',
  ARTWORKS: 'bvh:artworks',
  AUDIO_SETTINGS: 'bvh:audio-settings',
  STICKER_BOOK: 'bvh:stickers',
} as const;

export function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function createDefaultModuleProgress(): ModuleProgress {
  return {
    currentLevel: 1,
    unlockedLevel: 1,
    starsEarned: 0,
    completedActivities: 0,
    lastPlayedAt: null,
  };
}

export function createDefaultProfile(): ChildProfile {
  const now = Date.now();
  return {
    id: 'default-child',
    name: 'Bé Yêu',
    ageYears: 4,
    avatarId: 'mascot',
    dailyLimitMinutes: 20,
    createdAt: now,
    updatedAt: now,
  };
}

export function createDefaultProgress(profileId = 'default-child'): ProgressState {
  return {
    profileId,
    totalStars: 0,
    streakDays: 1,
    dailyMinutesUsed: 0,
    lastSessionDate: getTodayIsoDate(),
    masteredLetters: [],
    masteredNumbers: [],
    completedColoringIds: [],
    modules: {
      alphabet: createDefaultModuleProgress(),
      math: createDefaultModuleProgress(),
      memory: createDefaultModuleProgress(),
      logic: createDefaultModuleProgress(),
      coloring: createDefaultModuleProgress(),
      music: createDefaultModuleProgress(),
      lifeskills: createDefaultModuleProgress(),
      stories: createDefaultModuleProgress(),
    },
  };
}

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  voiceVolume: 1,
  sfxVolume: 0.85,
};

export async function loadChildProfile(): Promise<ChildProfile> {
  const stored = await get<ChildProfile>(KEYS.PROFILE);
  if (stored) {
    return stored;
  }
  const initial = createDefaultProfile();
  await set(KEYS.PROFILE, initial);
  return initial;
}

export async function saveChildProfile(profile: ChildProfile): Promise<void> {
  await set(KEYS.PROFILE, { ...profile, updatedAt: Date.now() });
}

export async function loadProgressState(profileId = 'default-child'): Promise<ProgressState> {
  const stored = await get<ProgressState>(KEYS.PROGRESS);
  if (!stored) {
    const initial = createDefaultProgress(profileId);
    await set(KEYS.PROGRESS, initial);
    return initial;
  }

  const baseModules = createDefaultProgress(profileId).modules;
  const mergedModules = {
    ...baseModules,
    ...stored.modules,
  };

  const today = getTodayIsoDate();
  if (stored.lastSessionDate !== today) {
    const rolled: ProgressState = {
      ...stored,
      modules: mergedModules,
      dailyMinutesUsed: 0,
      lastSessionDate: today,
      streakDays: stored.streakDays + 1,
    };
    await set(KEYS.PROGRESS, rolled);
    return rolled;
  }

  const hydrated: ProgressState = {
    ...stored,
    modules: mergedModules,
  };
  return hydrated;
}

export async function saveProgressState(progress: ProgressState): Promise<void> {
  await set(KEYS.PROGRESS, progress);
}

export function applyModuleCompletion(
  progress: ProgressState,
  moduleId: ModuleId,
  starsEarned: number,
  levelPlayed: Level,
): ProgressState {
  const prev = progress.modules[moduleId];
  const nextUnlocked = Math.min(3, Math.max(prev.unlockedLevel, levelPlayed)) as Level;

  return {
    ...progress,
    totalStars: progress.totalStars + starsEarned,
    modules: {
      ...progress.modules,
      [moduleId]: {
        currentLevel: levelPlayed,
        unlockedLevel: nextUnlocked,
        starsEarned: prev.starsEarned + starsEarned,
        completedActivities: prev.completedActivities + 1,
        lastPlayedAt: Date.now(),
      },
    },
  };
}

export async function loadAudioSettings(): Promise<AudioSettings> {
  const stored = await get<AudioSettings>(KEYS.AUDIO_SETTINGS);
  return stored ?? DEFAULT_AUDIO_SETTINGS;
}

export async function saveAudioSettings(settings: AudioSettings): Promise<void> {
  await set(KEYS.AUDIO_SETTINGS, settings);
}

export async function loadArtworks(): Promise<ArtworkRecord[]> {
  return (await get<ArtworkRecord[]>(KEYS.ARTWORKS)) ?? [];
}

export async function saveArtwork(artwork: ArtworkRecord): Promise<void> {
  const existing = await loadArtworks();
  const next = existing.filter((item) => item.id !== artwork.id);
  next.push(artwork);
  await set(KEYS.ARTWORKS, next);
}

export interface PlacedSticker {
  uid: string;
  stickerId: string;
  xPct: number;
  yPct: number;
}

export interface StickerBookState {
  openedBoxes: number;
  unlockedStickerIds: string[];
  placedStickers: PlacedSticker[];
}

export function createDefaultStickerBookState(): StickerBookState {
  return {
    openedBoxes: 0,
    unlockedStickerIds: [],
    placedStickers: [],
  };
}

export async function loadStickerBookState(): Promise<StickerBookState> {
  const stored = await get<StickerBookState>(KEYS.STICKER_BOOK);
  if (stored) {
    return {
      openedBoxes: stored.openedBoxes ?? 0,
      unlockedStickerIds: stored.unlockedStickerIds ?? [],
      placedStickers: stored.placedStickers ?? [],
    };
  }
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(KEYS.STICKER_BOOK);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StickerBookState>;
        return {
          openedBoxes: parsed.openedBoxes ?? 0,
          unlockedStickerIds: parsed.unlockedStickerIds ?? [],
          placedStickers: parsed.placedStickers ?? [],
        };
      }
    } catch {
      // ignore invalid storage payload
    }
  }
  return createDefaultStickerBookState();
}

export async function saveStickerBookState(state: StickerBookState): Promise<void> {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(KEYS.STICKER_BOOK, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
  }
  await set(KEYS.STICKER_BOOK, state);
}

export async function clearAllOfflineData(): Promise<{
  profile: ChildProfile;
  progress: ProgressState;
}> {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(KEYS.STICKER_BOOK);
  }
  await Promise.all([
    del(KEYS.PROFILE),
    del(KEYS.PROGRESS),
    del(KEYS.ARTWORKS),
    del(KEYS.STICKER_BOOK),
  ]);
  const profile = createDefaultProfile();
  const progress = createDefaultProgress(profile.id);
  await Promise.all([set(KEYS.PROFILE, profile), set(KEYS.PROGRESS, progress)]);
  return { profile, progress };
}
