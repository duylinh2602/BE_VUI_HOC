import type { VoiceKey } from '../core/types';

export type LifeSkillsTab = 'weather' | 'traffic' | 'habits';

export interface WeatherQuestion {
  id: string;
  scene: 'rain' | 'sun' | 'cold';
  sceneTitle: string;
  sceneImage: string;
  promptText: string;
  promptVoiceKey: VoiceKey;
  correctExplainKey: VoiceKey;
  correctExplainText: string;
  correctId: string;
  options: ReadonlyArray<{
    id: string;
    label: string;
    imagePath: string;
  }>;
}

export const WEATHER_QUESTIONS: ReadonlyArray<WeatherQuestion> = [
  {
    id: 'w-rain',
    scene: 'rain',
    sceneTitle: 'Trời đang mưa to',
    sceneImage: '/assets/items/troi-mua.png',
    promptText: 'Trời đang mưa to rồi, bé chọn đồ gì để đi ra ngoài nhỉ?',
    promptVoiceKey: 'lifeskills/w_rain_q',
    correctExplainKey: 'lifeskills/w_rain_ok',
    correctExplainText: 'Đúng rồi! Trời mưa mình mang cái ô cho khỏi bị ướt nhé!',
    correctId: 'cai-o',
    options: [
      { id: 'cai-o', label: 'Chiếc ô', imagePath: '/assets/items/cai-o.png' },
      { id: 'kinh-mat', label: 'Kính mát', imagePath: '/assets/items/kinh-mat.png' },
      { id: 'que-kem', label: 'Que kem', imagePath: '/assets/items/que-kem.png' },
    ],
  },
  {
    id: 'w-sun-hat',
    scene: 'sun',
    sceneTitle: 'Trời nắng chói chang',
    sceneImage: '/assets/items/mat-troi.png',
    promptText: 'Trời nắng to rồi, bé chọn gì để che nắng nhé?',
    promptVoiceKey: 'lifeskills/w_sun_q',
    correctExplainKey: 'lifeskills/w_sun_ok',
    correctExplainText: 'Giỏi lắm! Đội chiếc mũ giúp che nắng bảo vệ đầu thật tốt!',
    correctId: 'cai-mu',
    options: [
      { id: 'cai-mu', label: 'Chiếc mũ', imagePath: '/assets/items/cai-mu.png' },
      { id: 'doi-tat', label: 'Đôi tất', imagePath: '/assets/items/doi-tat.png' },
      { id: 'bong-tuyet', label: 'Bông tuyết', imagePath: '/assets/items/bong-tuyet.png' },
    ],
  },
  {
    id: 'w-sun-glasses',
    scene: 'sun',
    sceneTitle: 'Trời nắng chói chang',
    sceneImage: '/assets/items/mat-troi.png',
    promptText: 'Ánh nắng chói quá, bé chọn gì để bảo vệ đôi mắt nào?',
    promptVoiceKey: 'lifeskills/w_sun2_q',
    correctExplainKey: 'lifeskills/w_sun2_ok',
    correctExplainText: 'Chính xác! Đeo kính mát giúp đôi mắt bé không bị chói nắng!',
    correctId: 'kinh-mat',
    options: [
      { id: 'kinh-mat', label: 'Kính mát', imagePath: '/assets/items/kinh-mat.png' },
      { id: 'den-pin', label: 'Đèn pin', imagePath: '/assets/items/den-pin.png' },
      { id: 'cai-bat', label: 'Cái bát', imagePath: '/assets/items/cai-bat.png' },
    ],
  },
  {
    id: 'w-cold',
    scene: 'cold',
    sceneTitle: 'Trời lạnh giá rét',
    sceneImage: '/assets/items/bong-tuyet.png',
    promptText: 'Trời lạnh quá rồi, bé mặc gì cho ấm áp nhỉ?',
    promptVoiceKey: 'lifeskills/w_cold_q',
    correctExplainKey: 'lifeskills/w_cold_ok',
    correctExplainText: 'Tuyệt vời! Mặc chiếc áo ấm giúp cơ thể bé luôn khỏe mạnh!',
    correctId: 'cai-ao',
    options: [
      { id: 'cai-ao', label: 'Áo ấm', imagePath: '/assets/items/cai-ao.png' },
      { id: 'que-kem', label: 'Que kem', imagePath: '/assets/items/que-kem.png' },
      { id: 'kinh-mat', label: 'Kính mát', imagePath: '/assets/items/kinh-mat.png' },
    ],
  },
];

export interface TrafficQuestion {
  id: string;
  light: 'red' | 'yellow' | 'green';
  lightTitle: string;
  promptText: string;
  promptVoiceKey: VoiceKey;
  correctExplainKey: VoiceKey;
  correctExplainText: string;
  correctActionId: string;
  options: ReadonlyArray<{
    id: string;
    emoji: string;
    label: string;
  }>;
}

export const TRAFFIC_QUESTIONS: ReadonlyArray<TrafficQuestion> = [
  {
    id: 't-red',
    light: 'red',
    lightTitle: 'Đèn Đỏ đang bật',
    promptText: 'Đèn đỏ bật rồi! Bạn nhỏ phải làm gì khi muốn qua đường?',
    promptVoiceKey: 'lifeskills/t_red_q',
    correctExplainKey: 'lifeskills/t_red_ok',
    correctExplainText: 'Đúng rồi! Đèn đỏ là phải dừng lại ngay để an toàn nhé!',
    correctActionId: 'stop',
    options: [
      { id: 'stop', emoji: '🛑', label: 'Dừng lại chờ' },
      { id: 'walk', emoji: '🚶', label: 'Đi sang đường' },
      { id: 'run', emoji: '🏃', label: 'Chạy thật nhanh' },
    ],
  },
  {
    id: 't-yellow',
    light: 'yellow',
    lightTitle: 'Đèn Vàng đang bật',
    promptText: 'Đèn vàng sáng rồi! Mình cần làm gì để thật an toàn nào?',
    promptVoiceKey: 'lifeskills/t_yellow_q',
    correctExplainKey: 'lifeskills/t_yellow_ok',
    correctExplainText: 'Giỏi lắm! Gặp đèn vàng mình đi chậm lại và chú ý quan sát!',
    correctActionId: 'slow',
    options: [
      { id: 'slow', emoji: '⚠️', label: 'Đi chậm quan sát' },
      { id: 'run', emoji: '🏃', label: 'Chạy vượt qua' },
      { id: 'play', emoji: '⚽', label: 'Chơi giữa đường' },
    ],
  },
  {
    id: 't-green',
    light: 'green',
    lightTitle: 'Đèn Xanh đang bật',
    promptText: 'Đèn xanh bật sáng rồi! Bây giờ bạn nhỏ được làm gì nhỉ?',
    promptVoiceKey: 'lifeskills/t_green_q',
    correctExplainKey: 'lifeskills/t_green_ok',
    correctExplainText: 'Hoan hô! Đèn xanh mình đi qua trên vạch kẻ đường nhé!',
    correctActionId: 'cross',
    options: [
      { id: 'cross', emoji: '🚶', label: 'Đi qua vạch kẻ' },
      { id: 'sit', emoji: '🪑', label: 'Ngồi giữa đường' },
      { id: 'back', emoji: '🙈', label: 'Nhắm mắt chạy' },
    ],
  },
];

export interface HabitQuestion {
  id: string;
  kind: 'cleanup' | 'daynight';
  itemLabel: string;
  itemImage?: string;
  itemEmoji?: string;
  promptText: string;
  promptVoiceKey: VoiceKey;
  correctExplainKey: VoiceKey;
  correctExplainText: string;
  correctBucketId: string;
  buckets: ReadonlyArray<{
    id: string;
    label: string;
    emoji?: string;
    imagePath?: string;
  }>;
}

export const HABIT_QUESTIONS: ReadonlyArray<HabitQuestion> = [
  {
    id: 'h-toy-ball',
    kind: 'cleanup',
    itemLabel: 'Quả bóng đồ chơi',
    itemImage: '/assets/items/qua-bong.png',
    promptText: 'Chơi xong rồi, quả bóng đồ chơi cất vào đâu cho gọn nhỉ?',
    promptVoiceKey: 'lifeskills/h_toy_q',
    correctExplainKey: 'lifeskills/h_toy_ok',
    correctExplainText: 'Đúng rồi! Chơi xong mình cất đồ chơi vào giỏ thật gọn gàng!',
    correctBucketId: 'basket',
    buckets: [
      { id: 'basket', label: 'Giỏ Đồ Chơi', emoji: '🧺' },
      { id: 'trash', label: 'Thùng Rác', emoji: '🗑️' },
    ],
  },
  {
    id: 'h-toy-car',
    kind: 'cleanup',
    itemLabel: 'Ô tô đồ chơi',
    itemImage: '/assets/items/o-to.png',
    promptText: 'Chiếc ô tô đồ chơi mình cất vào Giỏ Đồ Chơi hay Thùng Rác nhỉ?',
    promptVoiceKey: 'lifeskills/h_toy2_q',
    correctExplainKey: 'lifeskills/h_toy_ok',
    correctExplainText: 'Đúng rồi! Chơi xong mình cất đồ chơi vào giỏ thật gọn gàng!',
    correctBucketId: 'basket',
    buckets: [
      { id: 'basket', label: 'Giỏ Đồ Chơi', emoji: '🧺' },
      { id: 'trash', label: 'Thùng Rác', emoji: '🗑️' },
    ],
  },
  {
    id: 'h-trash-peel',
    kind: 'cleanup',
    itemLabel: 'Vỏ chuối & giấy vụn',
    itemEmoji: '🍌',
    promptText: 'Ăn chuối xong, vỏ chuối và rác vụn mình bỏ vào đâu nhé?',
    promptVoiceKey: 'lifeskills/h_trash_q',
    correctExplainKey: 'lifeskills/h_trash_ok',
    correctExplainText: 'Bé ngoan quá! Bỏ rác vào thùng giúp nhà cửa và lớp học luôn sạch!',
    correctBucketId: 'trash',
    buckets: [
      { id: 'basket', label: 'Giỏ Đồ Chơi', emoji: '🧺' },
      { id: 'trash', label: 'Thùng Rác', emoji: '🗑️' },
    ],
  },
  {
    id: 'h-day-school',
    kind: 'daynight',
    itemLabel: 'Đi học đọc sách',
    itemImage: '/assets/items/quyen-sach.png',
    promptText: 'Bé đi học và đọc sách cùng cô giáo vào Ban Ngày hay Ban Đêm?',
    promptVoiceKey: 'lifeskills/h_day_q',
    correctExplainKey: 'lifeskills/h_day_ok',
    correctExplainText: 'Chuẩn luôn! Ban ngày trời sáng bé đi học và vui chơi thật vui!',
    correctBucketId: 'day',
    buckets: [
      { id: 'day', label: 'Ban Ngày', imagePath: '/assets/items/mat-troi.png' },
      { id: 'night', label: 'Ban Đêm', imagePath: '/assets/items/mat-trang.png' },
    ],
  },
  {
    id: 'h-night-brush',
    kind: 'daynight',
    itemLabel: 'Đánh răng đi ngủ',
    itemImage: '/assets/items/ban-chai.png',
    promptText: 'Đánh răng sạch sẽ và lên giường ngủ ngon vào Ban Ngày hay Ban Đêm?',
    promptVoiceKey: 'lifeskills/h_night_q',
    correctExplainKey: 'lifeskills/h_night_ok',
    correctExplainText: 'Giỏi quá! Buổi tối bé nhớ đánh răng rồi đi ngủ sớm nhé!',
    correctBucketId: 'night',
    buckets: [
      { id: 'day', label: 'Ban Ngày', imagePath: '/assets/items/mat-troi.png' },
      { id: 'night', label: 'Ban Đêm', imagePath: '/assets/items/mat-trang.png' },
    ],
  },
];
