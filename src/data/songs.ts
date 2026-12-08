import type { SongItem } from '../core/types';

/** 6 familiar children's songs mapped to Xylophone keys 0 (Đồ) .. 7 (Đố). */
export const SONGS: ReadonlyArray<SongItem> = [
  {
    id: 'mot-con-vit',
    title: 'Một con vịt',
    durationSeconds: 18,
    audioKey: 'items/con-vit',
    coverImagePath: '/assets/items/con-vit.png',
    notes: [0, 1, 2, 2, 4, 4, 2, 0, 1, 2, 2, 4, 4, 2, 5, 5, 4, 2, 1, 1, 0],
  },
  {
    id: 'chau-len-ba',
    title: 'Cháu lên ba',
    durationSeconds: 14,
    audioKey: 'numbers/3',
    coverImagePath: '/assets/items/ngoi-nha.png',
    notes: [4, 5, 4, 2, 4, 5, 4, 2, 1, 2, 4, 2, 1, 0],
  },
  {
    id: 'kia-con-buom-vang',
    title: 'Kìa con bướm vàng',
    durationSeconds: 15,
    audioKey: 'items/con-buom',
    coverImagePath: '/assets/items/con-buom.png',
    notes: [0, 1, 2, 0, 0, 1, 2, 0, 2, 3, 4, 2, 3, 4],
  },
  {
    id: 'ngoi-sao-lap-lanh',
    title: 'Ngôi sao lấp lánh',
    durationSeconds: 16,
    audioKey: 'items/ngoi-sao',
    coverImagePath: '/assets/items/ngoi-sao.png',
    notes: [0, 0, 4, 4, 5, 5, 4, 3, 3, 2, 2, 1, 1, 0],
  },
  {
    id: 'chuc-mung-sinh-nhat',
    title: 'Chúc mừng sinh nhật',
    durationSeconds: 14,
    audioKey: 'items/banh-kem',
    coverImagePath: '/assets/items/banh-kem.png',
    notes: [0, 0, 1, 0, 3, 2, 0, 0, 1, 0, 4, 3],
  },
  {
    id: 'ca-nha-thuong-nhau',
    title: 'Cả nhà thương nhau',
    durationSeconds: 15,
    audioKey: 'prompts/chao_be',
    coverImagePath: '/assets/items/bong-hoa.png',
    notes: [2, 4, 5, 4, 2, 1, 0, 2, 4, 5, 4, 2, 1, 0],
  },
];
