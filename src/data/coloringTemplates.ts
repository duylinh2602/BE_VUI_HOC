import type { ColoringTemplate } from '../core/types';

/** Coloring templates dataset (khung-long.png + 7 closed-region SVG templates). */
export const COLORING_TEMPLATES: ReadonlyArray<ColoringTemplate> = [
  {
    id: 'khung-long',
    title: 'Khủng long',
    level: 1,
    svgPath: '/assets/coloring/khung-long.png',
    thumbnailPath: '/assets/coloring/khung-long.png',
  },
  {
    id: 'ngoi-nha',
    title: 'Ngôi nhà',
    level: 1,
    svgPath: '/assets/coloring/ngoi-nha.svg',
    thumbnailPath: '/assets/coloring/ngoi-nha.svg',
  },
  {
    id: 'con-ca',
    title: 'Con cá',
    level: 1,
    svgPath: '/assets/coloring/con-ca.svg',
    thumbnailPath: '/assets/coloring/con-ca.svg',
  },
  {
    id: 'chiec-o-to',
    title: 'Chiếc ô tô',
    level: 2,
    svgPath: '/assets/coloring/chiec-o-to.svg',
    thumbnailPath: '/assets/coloring/chiec-o-to.svg',
  },
  {
    id: 'bong-hoa',
    title: 'Bông hoa',
    level: 1,
    svgPath: '/assets/coloring/bong-hoa.svg',
    thumbnailPath: '/assets/coloring/bong-hoa.svg',
  },
  {
    id: 'ten-lua',
    title: 'Tên lửa',
    level: 2,
    svgPath: '/assets/coloring/ten-lua.svg',
    thumbnailPath: '/assets/coloring/ten-lua.svg',
  },
  {
    id: 'con-buom',
    title: 'Con bướm',
    level: 3,
    svgPath: '/assets/coloring/con-buom.svg',
    thumbnailPath: '/assets/coloring/con-buom.svg',
  },
  {
    id: 'chu-gau',
    title: 'Chú gấu',
    level: 2,
    svgPath: '/assets/coloring/chu-gau.svg',
    thumbnailPath: '/assets/coloring/chu-gau.svg',
  },
];
