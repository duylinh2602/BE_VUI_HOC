import type { MathLevelConfig, VocabItem } from '../core/types';
import { getVocabItemById, VOCABULARY_ITEMS } from './vocabulary';

/** Math module level configurations (Levels 1-3). */
export const MATH_LEVELS: ReadonlyArray<MathLevelConfig> = [
  {
    level: 1,
    title: 'Tập đếm 1 – 5',
    minNumber: 1,
    maxNumber: 5,
    operations: ['count'],
  },
  {
    level: 2,
    title: 'Đếm 1 – 10 & So sánh',
    minNumber: 1,
    maxNumber: 10,
    operations: ['count', 'compare'],
  },
  {
    level: 3,
    title: 'Cộng trừ trực quan phạm vi 5',
    minNumber: 1,
    maxNumber: 5,
    operations: ['add', 'subtract'],
  },
];

export const MATH_COUNTABLE_IDS = [
  'qua-tao',
  'qua-chuoi',
  'qua-cam',
  'qua-dau-tay',
  'con-meo',
  'con-vit',
  'con-tho',
  'con-buom',
  'ngoi-sao',
  'bong-hoa',
  'qua-bong',
  'o-to',
] as const;

export function getMathVisualItem(id: string): VocabItem {
  return getVocabItemById(id) ?? VOCABULARY_ITEMS[0];
}
