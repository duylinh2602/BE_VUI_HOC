import type { Level, VocabCategory, VocabItem } from '../core/types';
import { ASSET_MANIFEST } from './assetManifest';

export interface VocabThemeMeta {
  id: 'all' | 'animal' | 'fruit_food' | 'vehicle' | 'nature_object';
  label: string;
}

export const VOCAB_THEMES: ReadonlyArray<VocabThemeMeta> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'animal', label: 'Động vật' },
  { id: 'fruit_food', label: 'Hoa quả & Đồ ăn' },
  { id: 'vehicle', label: 'Phương tiện' },
  { id: 'nature_object', label: 'Thiên nhiên & Đồ vật' },
];

const LEVEL_ONE_IDS = new Set([
  'con-meo',
  'con-cho',
  'con-vit',
  'con-ga',
  'con-voi',
  'con-ca',
  'qua-tao',
  'qua-chuoi',
  'qua-cam',
  'hop-sua',
  'o-to',
  'xe-buyt',
  'may-bay',
  'mat-troi',
  'ngoi-sao',
  'bong-hoa',
  'ngoi-nha',
  'qua-bong',
]);

function inferLevel(id: string, category: VocabCategory): Level {
  if (LEVEL_ONE_IDS.has(id)) {
    return 1;
  }
  if (category === 'vehicle' || category === 'nature' || category === 'object') {
    return 3;
  }
  return 2;
}

/**
 * Full 50-item offline Vietnamese vocabulary list backed by real PNGs & MP3s.
 */
export const VOCABULARY_ITEMS: ReadonlyArray<VocabItem> = Object.values(ASSET_MANIFEST)
  .filter((entry) => entry.category !== 'custom')
  .map((entry) => {
    const category = entry.category as VocabCategory;
    return {
      id: entry.id,
      word: entry.word,
      category,
      level: inferLevel(entry.id, category),
      imagePath: entry.imagePath,
      audioKey: `items/${entry.id}`,
    };
  });

export function filterVocabByTheme(
  items: ReadonlyArray<VocabItem>,
  theme: VocabThemeMeta['id'],
): ReadonlyArray<VocabItem> {
  if (theme === 'all') {
    return items;
  }
  if (theme === 'animal') {
    return items.filter((i) => i.category === 'animal');
  }
  if (theme === 'fruit_food') {
    return items.filter((i) => i.category === 'fruit' || i.category === 'food');
  }
  if (theme === 'vehicle') {
    return items.filter((i) => i.category === 'vehicle');
  }
  return items.filter((i) => i.category === 'nature' || i.category === 'object');
}
