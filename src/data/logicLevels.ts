import type { LogicLevelConfig } from '../core/types';

/** Logic & pattern module level configurations (Levels 1-3). */
export const LOGIC_LEVELS: ReadonlyArray<LogicLevelConfig> = [
  {
    level: 1,
    title: 'Ghép bóng hình ảnh',
    activityType: 'matching',
    itemCount: 3,
  },
  {
    level: 2,
    title: 'Tìm điểm khác biệt & Phân loại',
    activityType: 'odd-one-out',
    itemCount: 4,
  },
  {
    level: 3,
    title: 'Hoàn thành chuỗi quy luật',
    activityType: 'pattern',
    itemCount: 6,
  },
];

export const SHADOW_MATCH_POOL = [
  'con-meo',
  'con-cho',
  'con-vit',
  'con-voi',
  'con-buom',
  'qua-tao',
  'qua-chuoi',
  'qua-dua',
  'o-to',
  'may-bay',
  'ten-lua',
  'ngoi-nha',
  'cai-o',
  'dong-ho',
] as const;

export interface ClassificationGroup {
  id: string;
  label: string;
  itemIds: ReadonlyArray<string>;
}

export const CLASSIFICATION_GROUPS: ReadonlyArray<ClassificationGroup> = [
  {
    id: 'animals',
    label: 'Động vật',
    itemIds: [
      'con-meo',
      'con-cho',
      'con-vit',
      'con-voi',
      'con-tho',
      'con-su-tu',
      'con-ech',
      'con-ong',
      'con-cuu',
      'con-gau',
    ],
  },
  {
    id: 'vehicles',
    label: 'Phương tiện',
    itemIds: [
      'o-to',
      'xe-buyt',
      'tau-hoa',
      'may-bay',
      'xe-dap',
      'ten-lua',
      'truc-thang',
      'xe-may',
    ],
  },
  {
    id: 'fruits',
    label: 'Hoa quả & Đồ ăn',
    itemIds: [
      'qua-tao',
      'qua-chuoi',
      'qua-cam',
      'qua-dua-hau',
      'qua-nho',
      'qua-dau-tay',
      'qua-dua',
      'banh-mi',
      'qua-le',
    ],
  },
  {
    id: 'nature',
    label: 'Thiên nhiên',
    itemIds: [
      'mat-troi',
      'mat-trang',
      'ngoi-sao',
      'dam-may',
      'cau-vong',
      'bong-hoa',
      'cai-cay',
      'ngon-nui',
      'song-bien',
    ],
  },
];

export const PATTERN_ITEM_POOL = [
  'qua-tao',
  'qua-chuoi',
  'ngoi-sao',
  'mat-troi',
  'con-meo',
  'con-vit',
  'o-to',
  'bong-hoa',
  'qua-bong',
  'con-buom',
] as const;
