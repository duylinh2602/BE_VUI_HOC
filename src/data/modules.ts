import type { ModuleId, ModuleMeta } from '../core/types';

/**
 * Single source of truth for the 8 learning modules shown on HomeScreen and ParentDashboard.
 */
export const LEARNING_MODULES: ReadonlyArray<ModuleMeta> = [
  {
    id: 'alphabet',
    title: 'Chữ Cái & Từ Vựng',
    subtitle: 'Nhận biết chữ cái & từ quen thuộc',
    cardBgClass: 'bg-rose-100/95 hover:bg-rose-200/95',
    borderClass: 'border-rose-300',
    badgeBgClass: 'bg-rose-500',
    textColorClass: 'text-rose-900',
    previewImage: '/assets/items/quyen-sach.png',
  },
  {
    id: 'math',
    title: 'Toán & Tập Đếm',
    subtitle: 'Đếm số, so sánh & phép cộng nhỏ',
    cardBgClass: 'bg-amber-100/95 hover:bg-amber-200/95',
    borderClass: 'border-amber-300',
    badgeBgClass: 'bg-amber-500',
    textColorClass: 'text-amber-900',
    previewImage: '/assets/items/qua-tao.png',
  },
  {
    id: 'memory',
    title: 'Luyện Trí Nhớ',
    subtitle: 'Lật thẻ tìm cặp hình giống nhau',
    cardBgClass: 'bg-sky-100/95 hover:bg-sky-200/95',
    borderClass: 'border-sky-300',
    badgeBgClass: 'bg-sky-500',
    textColorClass: 'text-sky-900',
    previewImage: '/assets/items/con-meo.png',
  },
  {
    id: 'logic',
    title: 'Tư Duy Logic',
    subtitle: 'Tìm quy luật, ghép bóng & phân loại',
    cardBgClass: 'bg-emerald-100/95 hover:bg-emerald-200/95',
    borderClass: 'border-emerald-300',
    badgeBgClass: 'bg-emerald-500',
    textColorClass: 'text-emerald-900',
    previewImage: '/assets/items/cau-vong.png',
  },
  {
    id: 'coloring',
    title: 'Bé Tập Tô Màu',
    subtitle: 'Tô màu sáng tạo theo nét vẽ',
    cardBgClass: 'bg-violet-100/95 hover:bg-violet-200/95',
    borderClass: 'border-violet-300',
    badgeBgClass: 'bg-violet-500',
    textColorClass: 'text-violet-900',
    previewImage: '/assets/items/but-chi.png',
  },
  {
    id: 'music',
    title: 'Đàn Nhạc Vui Nhộn',
    subtitle: 'Chơi đàn phím màu & nghe nhạc',
    cardBgClass: 'bg-orange-100/95 hover:bg-orange-200/95',
    borderClass: 'border-orange-300',
    badgeBgClass: 'bg-orange-500',
    textColorClass: 'text-orange-900',
    previewImage: '/assets/items/ngoi-sao.png',
  },
  {
    id: 'lifeskills',
    title: 'Kỹ Năng Sống',
    subtitle: 'Thời tiết, giao thông & thói quen tốt',
    cardBgClass: 'bg-teal-100/95 hover:bg-teal-200/95',
    borderClass: 'border-teal-300',
    badgeBgClass: 'bg-teal-500',
    textColorClass: 'text-teal-900',
    previewImage: '/assets/items/cai-o.png',
  },
  {
    id: 'stories',
    title: 'Góc Kể Chuyện',
    subtitle: 'Truyện tranh tương tác có giọng đọc',
    cardBgClass: 'bg-pink-100/95 hover:bg-pink-200/95',
    borderClass: 'border-pink-300',
    badgeBgClass: 'bg-pink-500',
    textColorClass: 'text-pink-900',
    previewImage: '/assets/items/con-tho.png',
  },
];

export function getModuleMeta(id: ModuleId): ModuleMeta {
  return LEARNING_MODULES.find((m) => m.id === id) ?? LEARNING_MODULES[0];
}
