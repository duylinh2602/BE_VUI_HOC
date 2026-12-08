/**
 * Core domain types for "Bé Vui Học" (ages 3-5, offline-first Android tablet).
 */

/** Learning difficulty tier aligned with ages 3, 4, and 5. */
export type Level = 1 | 2 | 3;

/** Learning module identifiers across the application. */
export type ModuleId =
  | 'alphabet'
  | 'math'
  | 'memory'
  | 'logic'
  | 'coloring'
  | 'music'
  | 'lifeskills'
  | 'stories';

/** Built-in sound effect keys mapped to local files under /assets/audio/sfx/. */
export type SfxKey =
  | 'sfx/click'
  | 'sfx/pop'
  | 'sfx/correct'
  | 'sfx/gentle-try'
  | 'sfx/celebrate';

/** Vietnamese voiceover keys mapped to local files under /assets/audio/vi/. */
export type VoiceKey =
  | `letters/${string}`
  | `numbers/${number}`
  | `items/${string}`
  | `colors_shapes/${string}`
  | `praises/${string}`
  | `prompts/${string}`
  | `instructions/${string}`
  | `pairs/${string}`
  | `animals/${string}`
  | `lifeskills/${string}`
  | `stories/${string}`
  | `songs/${string}`;

/** Unified audio identifier consumed by the offline audio engine. */
export type AudioKey = SfxKey | VoiceKey;

/** Profile metadata for a child learner stored locally in IndexedDB. */
export interface ChildProfile {
  id: string;
  name: string;
  ageYears: 3 | 4 | 5;
  avatarId: string;
  dailyLimitMinutes: number;
  createdAt: number;
  updatedAt: number;
}

/** Per-module learning progress metrics. */
export interface ModuleProgress {
  currentLevel: Level;
  unlockedLevel: Level;
  starsEarned: number;
  completedActivities: number;
  lastPlayedAt: number | null;
}

/** Aggregate learning progress state persisted offline for a child profile. */
export interface ProgressState {
  profileId: string;
  totalStars: number;
  streakDays: number;
  dailyMinutesUsed: number;
  /** ISO calendar date string (YYYY-MM-DD) for daily playtime tracking. */
  lastSessionDate: string;
  masteredLetters: string[];
  masteredNumbers: number[];
  completedColoringIds: string[];
  modules: Record<ModuleId, ModuleProgress>;
}

/** Semantic category for visual vocabulary items. */
export type VocabCategory =
  | 'animal'
  | 'fruit'
  | 'food'
  | 'vehicle'
  | 'nature'
  | 'object'
  | 'household'
  | 'body_cloth'
  | 'profession'
  | 'color'
  | 'shape';

/** Bilingual-ready visual vocabulary card definition (Vietnamese offline audio + illustration). */
export interface VocabItem {
  id: string;
  word: string;
  /** Natural Vietnamese classifier (e.g. 'bạn' for animals, 'quả' for fruits, 'chiếc' for vehicles). */
  classifier: string;
  /** Natural spoken/displayed noun phrase (e.g. 'bạn mèo', 'quả táo', 'chiếc ô tô'). */
  spokenPhrase: string;
  category: VocabCategory;
  level: Level;
  /** Relative asset path under /assets/items/. */
  imagePath: string;
  audioKey: AudioKey;
  letterFocus?: string;
  syllables?: string[];
}

/** Normalized polyline stroke point (0..100) for toddler letter tracing canvas. */
export type TracePoint = readonly [number, number];

/** Named ordered stroke polyline for sequential stroke-by-stroke validation. */
export interface StrokePath {
  id: string;
  points: ReadonlyArray<TracePoint>;
}

/** Unified traceable character contract supporting both 29 letters and digits 0-9. */
export interface TraceableCharacter {
  id: string;
  label: string;
  sublabel?: string;
  phoneticName: string;
  kind: 'letter' | 'digit';
  audioKey: VoiceKey;
  colorClass: string;
  strokes: ReadonlyArray<StrokePath>;
}

/** Vietnamese alphabet letter definition for phonics, recognition & tracing activities. */
export interface AlphabetItem {
  id: string;
  letter: string;
  uppercase: string;
  lowercase: string;
  phoneticName: string;
  level: Level;
  audioKey: VoiceKey;
  exampleAudioKey: VoiceKey;
  exampleVocabId: string;
  colorClass: string;
  traceStrokes: ReadonlyArray<StrokePath>;
}

/** Configuration metadata for a math level. */
export interface MathLevelConfig {
  level: Level;
  title: string;
  minNumber: number;
  maxNumber: number;
  operations: ReadonlyArray<'count' | 'compare' | 'add' | 'subtract'>;
}

/** Configuration metadata for a logic & pattern level. */
export interface LogicLevelConfig {
  level: Level;
  title: string;
  activityType: 'pattern' | 'matching' | 'sorting' | 'odd-one-out';
  itemCount: number;
}

/** Offline children's song metadata for the music module. */
export interface SongItem {
  id: string;
  title: string;
  durationSeconds: number;
  audioKey: AudioKey;
  coverImagePath: string;
  /** Guided Xylophone note indices (0=Đồ .. 7=Đố). */
  notes: ReadonlyArray<number>;
}

/** SVG coloring template metadata for the coloring module. */
export interface ColoringTemplate {
  id: string;
  title: string;
  level: Level;
  svgPath: string;
  thumbnailPath: string;
}

/** Persisted child artwork saved offline via IndexedDB. */
export interface ArtworkRecord {
  id: string;
  profileId: string;
  templateId: string;
  dataUrl: string;
  updatedAt: number;
}

/** Parental screen-time timer status. */
export interface ParentalTimerState {
  limitMinutes: 0 | 15 | 20 | 30;
  elapsedSecondsToday: number;
  isLocked: boolean;
  lastUpdatedAt: number;
}

/** Persistent audio volume settings (0.0 to 1.0). */
export interface AudioSettings {
  voiceVolume: number;
  sfxVolume: number;
}

/** Static metadata describing each of the 6 learning modules. */
export interface ModuleMeta {
  id: ModuleId;
  title: string;
  subtitle: string;
  cardBgClass: string;
  borderClass: string;
  badgeBgClass: string;
  textColorClass: string;
  previewImage: string;
}

