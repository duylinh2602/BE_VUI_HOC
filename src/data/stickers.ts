export interface StickerMeta {
  id: string;
  label: string;
  imagePath: string;
  voiceKey?: string;
}

export const STARS_PER_GIFT_BOX = 5;

export const COLLECTIBLE_STICKERS: ReadonlyArray<StickerMeta> = [
  { id: 'khung-long', label: 'Khủng long', imagePath: '/assets/coloring/khung-long.png' },
  { id: 'ten-lua', label: 'Tên lửa', imagePath: '/assets/items/ten-lua.png', voiceKey: 'items/ten-lua' },
  { id: 'vuong-mien', label: 'Vương miện', imagePath: '/assets/stories/vuong-mien.svg' },
  { id: 'cau-vong', label: 'Cầu vồng', imagePath: '/assets/items/cau-vong.png', voiceKey: 'items/cau-vong' },
  { id: 'con-meo', label: 'Mèo con', imagePath: '/assets/items/con-meo.png', voiceKey: 'items/con-meo' },
  { id: 'con-tho', label: 'Thỏ trắng', imagePath: '/assets/items/con-tho.png', voiceKey: 'items/con-tho' },
  { id: 'con-voi', label: 'Voi con', imagePath: '/assets/items/con-voi.png', voiceKey: 'items/con-voi' },
  { id: 'con-gau', label: 'Gấu con', imagePath: '/assets/items/con-gau.png', voiceKey: 'items/con-gau' },
  { id: 'con-buom', label: 'Bướm xinh', imagePath: '/assets/items/con-buom.png', voiceKey: 'items/con-buom' },
  { id: 'ngoi-sao', label: 'Ngôi sao', imagePath: '/assets/items/ngoi-sao.png', voiceKey: 'items/ngoi-sao' },
  { id: 'o-to', label: 'Ô tô đỏ', imagePath: '/assets/items/o-to.png', voiceKey: 'items/o-to' },
  { id: 'con-kien', label: 'Chú kiến', imagePath: '/assets/stories/con-kien.svg' },
];
