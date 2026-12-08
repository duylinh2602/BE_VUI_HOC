import type { Level, VocabCategory, VocabItem } from '../core/types';
import { ASSET_MANIFEST } from './assetManifest';

export interface VocabThemeMeta {
  id:
    | 'all'
    | 'animal'
    | 'fruit_food'
    | 'vehicle'
    | 'nature'
    | 'household'
    | 'body_cloth'
    | 'profession';
  label: string;
}

export const VOCAB_THEMES: ReadonlyArray<VocabThemeMeta> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'animal', label: 'Động vật' },
  { id: 'fruit_food', label: 'Hoa quả & Đồ ăn' },
  { id: 'vehicle', label: 'Phương tiện' },
  { id: 'nature', label: 'Thiên nhiên & Thời tiết' },
  { id: 'household', label: 'Đồ dùng trong nhà' },
  { id: 'body_cloth', label: 'Cơ thể & Quần áo' },
  { id: 'profession', label: 'Nghề nghiệp' },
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

const NATURAL_PHRASES: Record<string, { classifier: string; spokenPhrase: string }> = {
  // Động vật -> thân mật gọi "bạn ..."
  'con-meo': { classifier: 'bạn', spokenPhrase: 'bạn mèo' },
  'con-cho': { classifier: 'bạn', spokenPhrase: 'bạn chó' },
  'con-vit': { classifier: 'bạn', spokenPhrase: 'bạn vịt' },
  'con-ga': { classifier: 'bạn', spokenPhrase: 'bạn gà' },
  'con-voi': { classifier: 'bạn', spokenPhrase: 'bạn voi' },
  'con-bo-sua': { classifier: 'bạn', spokenPhrase: 'bạn bò sữa' },
  'con-lon': { classifier: 'bạn', spokenPhrase: 'bạn lợn' },
  'con-tho': { classifier: 'bạn', spokenPhrase: 'bạn thỏ' },
  'con-khi': { classifier: 'bạn', spokenPhrase: 'bạn khỉ' },
  'con-su-tu': { classifier: 'bạn', spokenPhrase: 'bạn sư tử' },
  'con-ca': { classifier: 'bạn', spokenPhrase: 'bạn cá' },
  'con-rua': { classifier: 'bạn', spokenPhrase: 'bạn rùa' },
  'con-chim': { classifier: 'bạn', spokenPhrase: 'bạn chim' },
  'con-ech': { classifier: 'bạn', spokenPhrase: 'bạn ếch' },
  'con-buom': { classifier: 'bạn', spokenPhrase: 'bạn bướm' },
  'con-ong': { classifier: 'bạn', spokenPhrase: 'bạn ong' },
  'con-cuu': { classifier: 'bạn', spokenPhrase: 'bạn cừu' },
  'con-gau': { classifier: 'bạn', spokenPhrase: 'bạn gấu' },
  // Hoa quả & Đồ ăn -> KHÔNG thêm "bạn"
  'qua-tao': { classifier: 'quả', spokenPhrase: 'quả táo' },
  'qua-chuoi': { classifier: 'quả', spokenPhrase: 'quả chuối' },
  'qua-cam': { classifier: 'quả', spokenPhrase: 'quả cam' },
  'qua-dua-hau': { classifier: 'quả', spokenPhrase: 'quả dưa hấu' },
  'qua-nho': { classifier: 'chùm', spokenPhrase: 'chùm nho' },
  'qua-dau-tay': { classifier: 'quả', spokenPhrase: 'quả dâu tây' },
  'qua-dua': { classifier: 'quả', spokenPhrase: 'quả dứa' },
  'banh-kem': { classifier: 'chiếc', spokenPhrase: 'chiếc bánh kem' },
  'hop-sua': { classifier: 'ly', spokenPhrase: 'ly sữa' },
  'qua-trung': { classifier: 'quả', spokenPhrase: 'quả trứng' },
  'que-kem': { classifier: 'que', spokenPhrase: 'que kem' },
  'ca-rot': { classifier: 'củ', spokenPhrase: 'củ cà rốt' },
  'banh-mi': { classifier: 'ổ', spokenPhrase: 'ổ bánh mì' },
  'qua-le': { classifier: 'quả', spokenPhrase: 'quả lê' },
  // Phương tiện -> KHÔNG thêm "bạn"
  'o-to': { classifier: 'chiếc', spokenPhrase: 'chiếc ô tô' },
  'xe-buyt': { classifier: 'chiếc', spokenPhrase: 'chiếc xe buýt' },
  'tau-hoa': { classifier: 'đoàn', spokenPhrase: 'đoàn tàu hỏa' },
  'may-bay': { classifier: 'chiếc', spokenPhrase: 'chiếc máy bay' },
  'con-thuyen': { classifier: 'chiếc', spokenPhrase: 'chiếc thuyền' },
  'xe-dap': { classifier: 'chiếc', spokenPhrase: 'chiếc xe đạp' },
  'xe-cuu-hoa': { classifier: 'chiếc', spokenPhrase: 'chiếc xe cứu hỏa' },
  'xe-canh-sat': { classifier: 'chiếc', spokenPhrase: 'chiếc xe cảnh sát' },
  'ten-lua': { classifier: 'chiếc', spokenPhrase: 'chiếc tên lửa' },
  'truc-thang': { classifier: 'chiếc', spokenPhrase: 'chiếc trực thăng' },
  'xe-may': { classifier: 'chiếc', spokenPhrase: 'chiếc xe máy' },
  // Thiên nhiên & Thời tiết
  'mat-troi': { classifier: '', spokenPhrase: 'ông mặt trời' },
  'mat-trang': { classifier: '', spokenPhrase: 'vầng trăng' },
  'ngoi-sao': { classifier: 'ngôi', spokenPhrase: 'ngôi sao' },
  'dam-may': { classifier: 'đám', spokenPhrase: 'đám mây' },
  'cau-vong': { classifier: '', spokenPhrase: 'cầu vồng' },
  'bong-hoa': { classifier: 'bông', spokenPhrase: 'bông hoa' },
  'cai-cay': { classifier: 'cái', spokenPhrase: 'cái cây' },
  'troi-mua': { classifier: '', spokenPhrase: 'trời mưa' },
  'bong-tuyet': { classifier: 'bông', spokenPhrase: 'bông tuyết' },
  'tia-chop': { classifier: 'tia', spokenPhrase: 'tia chớp' },
  'ngon-nui': { classifier: 'ngọn', spokenPhrase: 'ngọn núi' },
  'song-bien': { classifier: '', spokenPhrase: 'sóng biển' },
  // Đồ dùng trong nhà & Đồ vật
  'ngoi-nha': { classifier: 'ngôi', spokenPhrase: 'ngôi nhà' },
  'qua-bong': { classifier: 'quả', spokenPhrase: 'quả bóng' },
  'quyen-sach': { classifier: 'quyển', spokenPhrase: 'quyển sách' },
  'but-chi': { classifier: 'chiếc', spokenPhrase: 'chiếc bút chì' },
  'dong-ho': { classifier: 'chiếc', spokenPhrase: 'chiếc đồng hồ' },
  'cai-o': { classifier: 'chiếc', spokenPhrase: 'chiếc ô' },
  'cai-ghe': { classifier: 'chiếc', spokenPhrase: 'chiếc ghế' },
  'cai-giuong': { classifier: 'chiếc', spokenPhrase: 'chiếc giường' },
  'tivi': { classifier: 'chiếc', spokenPhrase: 'chiếc tivi' },
  'ban-chai': { classifier: 'chiếc', spokenPhrase: 'chiếc bàn chải' },
  'cai-coc': { classifier: 'chiếc', spokenPhrase: 'chiếc cốc' },
  'cai-bat': { classifier: 'chiếc', spokenPhrase: 'chiếc bát' },
  'cai-thia': { classifier: 'chiếc', spokenPhrase: 'chiếc thìa' },
  'chia-khoa': { classifier: 'chiếc', spokenPhrase: 'chiếc chìa khóa' },
  'den-pin': { classifier: 'chiếc', spokenPhrase: 'chiếc đèn pin' },
  'binh-sua': { classifier: '', spokenPhrase: 'bình sữa' },
  // Cơ thể & Quần áo
  'doi-mat': { classifier: 'đôi', spokenPhrase: 'đôi mắt' },
  'ban-tay': { classifier: 'bàn', spokenPhrase: 'bàn tay' },
  'ban-chan': { classifier: 'bàn', spokenPhrase: 'bàn chân' },
  'cai-ao': { classifier: 'chiếc', spokenPhrase: 'chiếc áo' },
  'cai-quan': { classifier: 'chiếc', spokenPhrase: 'chiếc quần' },
  'cai-mu': { classifier: 'chiếc', spokenPhrase: 'chiếc mũ' },
  'doi-giay': { classifier: 'đôi', spokenPhrase: 'đôi giày' },
  'kinh-mat': { classifier: 'chiếc', spokenPhrase: 'chiếc kính mát' },
  'doi-tat': { classifier: 'đôi', spokenPhrase: 'đôi tất' },
  // Nghề nghiệp
  'bac-si': { classifier: '', spokenPhrase: 'bác sĩ' },
  'co-giao': { classifier: '', spokenPhrase: 'cô giáo' },
  'chu-cong-an': { classifier: '', spokenPhrase: 'chú công an' },
  'linh-cuu-hoa': { classifier: '', spokenPhrase: 'chú lính cứu hỏa' },
  'dau-bep': { classifier: '', spokenPhrase: 'đầu bếp' },
  'phi-hanh-gia': { classifier: '', spokenPhrase: 'phi hành gia' },
  // Kỹ năng sống & đồ dùng bổ sung
  'ao-khoac': { classifier: 'chiếc', spokenPhrase: 'chiếc áo khoác' },
  'xa-phong': { classifier: 'cục', spokenPhrase: 'xà phòng' },
  'but-mau': { classifier: 'chiếc', spokenPhrase: 'chiếc bút màu' },
  'mu-bao-hiem': { classifier: 'chiếc', spokenPhrase: 'chiếc mũ bảo hiểm' },
  'thung-rac': { classifier: 'chiếc', spokenPhrase: 'chiếc thùng rác' },
  'gio-do-choi': { classifier: 'chiếc', spokenPhrase: 'chiếc giỏ đồ chơi' },
  'keo-mut': { classifier: 'que', spokenPhrase: 'que kẹo mút' },
  'khan-giay': { classifier: 'cuộn', spokenPhrase: 'cuộn khăn giấy' },
  'giot-nuoc': { classifier: 'giọt', spokenPhrase: 'giọt nước' },
  'hoa-heo': { classifier: 'bông', spokenPhrase: 'bông hoa bị héo' },
  'bien-dung-lai': { classifier: 'biển', spokenPhrase: 'biển báo dừng lại' },
  'di-qua-duong': { classifier: '', spokenPhrase: 'đi qua đường' },
  'di-ngu': { classifier: '', spokenPhrase: 'đi ngủ' },
  'o-cam-dien': { classifier: 'cái', spokenPhrase: 'ổ cắm điện' },
  'bep-lua': { classifier: 'ngọn', spokenPhrase: 'ngọn lửa' },
  'khong-cham': { classifier: '', spokenPhrase: 'không chạm vào' },
  'canh-bao': { classifier: '', spokenPhrase: 'cảnh báo nguy hiểm' },
  'bi-sot': { classifier: '', spokenPhrase: 'bị sốt' },
  'om-an-ui': { classifier: '', spokenPhrase: 'ôm an ủi' },
  'mat-buon': { classifier: '', spokenPhrase: 'gương mặt buồn' },
  'cam-on': { classifier: '', spokenPhrase: 'khoanh tay cảm ơn' },
  'hop-qua': { classifier: 'hộp', spokenPhrase: 'hộp quà' },
  'cai-keo': { classifier: 'chiếc', spokenPhrase: 'chiếc kéo' },
  'rang-xinh': { classifier: 'chiếc', spokenPhrase: 'chiếc răng xinh' },
  'hat-xi': { classifier: '', spokenPhrase: 'hắt xì hơi' },
  'buc-tranh': { classifier: 'bức', spokenPhrase: 'bức tranh' },
};

function resolveNaturalPhrase(
  id: string,
  word: string,
  category: VocabCategory,
): { classifier: string; spokenPhrase: string } {
  const mapped = NATURAL_PHRASES[id];
  if (mapped) {
    return mapped;
  }
  const lower = word.toLowerCase();
  if (category === 'animal') {
    const bare = lower.startsWith('con ') ? lower.slice(4) : lower;
    return { classifier: 'bạn', spokenPhrase: `bạn ${bare}` };
  }
  return { classifier: '', spokenPhrase: lower };
}

function inferLevel(id: string, category: VocabCategory): Level {
  if (LEVEL_ONE_IDS.has(id)) {
    return 1;
  }
  if (
    category === 'vehicle' ||
    category === 'nature' ||
    category === 'object' ||
    category === 'profession'
  ) {
    return 3;
  }
  return 2;
}

/**
 * Full 80+ offline Vietnamese vocabulary list backed by real PNGs, MP3s,
 * and natural Vietnamese classifiers/spoken phrases across 7 themes.
 */
export const VOCABULARY_ITEMS: ReadonlyArray<VocabItem> = Object.values(ASSET_MANIFEST)
  .filter((entry) => entry.category !== 'custom' && entry.category !== 'lifeskills')
  .map((entry) => {
    const category = entry.category as VocabCategory;
    const { classifier, spokenPhrase } = resolveNaturalPhrase(
      entry.id,
      entry.word,
      category,
    );
    return {
      id: entry.id,
      word: entry.word,
      classifier,
      spokenPhrase,
      category,
      level: inferLevel(entry.id, category),
      imagePath: entry.imagePath,
      audioKey: `items/${entry.id}`,
    };
  });

export function getVocabItemById(id: string): VocabItem | undefined {
  return VOCABULARY_ITEMS.find((item) => item.id === id);
}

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
  if (theme === 'nature') {
    return items.filter((i) => i.category === 'nature');
  }
  if (theme === 'household') {
    return items.filter((i) => i.category === 'household' || i.category === 'object');
  }
  if (theme === 'body_cloth') {
    return items.filter((i) => i.category === 'body_cloth');
  }
  return items.filter((i) => i.category === 'profession');
}
