import type { Level, VoiceKey } from '../core/types';

export interface LifeSkillOption {
  id: string;
  label: string;
  imagePath: string;
}

export interface LifeSkillScenario {
  id: string;
  level: Level;
  category:
    | 'weather'
    | 'routine'
    | 'traffic'
    | 'hygiene'
    | 'habits'
    | 'safety'
    | 'manners'
    | 'science';
  sceneTitle: string;
  sceneImage: string;
  /** Optional glowing traffic-light indicator shown alongside traffic scenarios */
  trafficLight?: 'red' | 'green';
  bannerGradient: string;
  questionText: string;
  questionAudioKey: VoiceKey;
  explainText: string;
  explainAudioKey: VoiceKey;
  wrongHintText: string;
  wrongHintAudioKey: VoiceKey;
  correctId: string;
  options: ReadonlyArray<LifeSkillOption>;
}

/**
 * 30 practical Vietnamese life-skills scenarios for ages 3-5,
 * organized into 3 levels (10 scenarios per level).
 */
export const LIFE_SKILL_SCENARIOS: ReadonlyArray<LifeSkillScenario> = [
  // ============================================================================
  // LEVEL 1 (1 Sao — 10 tình huống: Thời tiết & Đồ dùng quanh bé)
  // ============================================================================
  {
    id: 'ls-1-01',
    level: 1,
    category: 'weather',
    sceneTitle: 'Trời đang mưa to',
    sceneImage: '/assets/items/troi-mua.png',
    bannerGradient: 'from-sky-200 via-slate-100 to-cyan-100',
    questionText:
      'Trời đang mưa to rồi, bé chọn đồ gì để đi ra ngoài không bị ướt nhỉ?',
    questionAudioKey: 'lifeskills/ls_01_q',
    explainText:
      'Giỏi quá con ơi! Trời mưa to, bé nhớ mang chiếc ô để không bị ướt nhé!',
    explainAudioKey: 'lifeskills/ls_01_ok',
    wrongHintText:
      'Chưa đúng rồi, trời mưa thì mình cần đồ che mưa con nhé!',
    wrongHintAudioKey: 'lifeskills/ls_01_err',
    correctId: 'cai-o',
    options: [
      { id: 'cai-o', label: 'Chiếc ô', imagePath: '/assets/items/cai-o.png' },
      { id: 'kinh-mat', label: 'Kính mắt', imagePath: '/assets/items/kinh-mat.png' },
      { id: 'que-kem', label: 'Que kem', imagePath: '/assets/items/que-kem.png' },
    ],
  },
  {
    id: 'ls-1-02',
    level: 1,
    category: 'weather',
    sceneTitle: 'Trời nắng chói chang',
    sceneImage: '/assets/items/mat-troi.png',
    bannerGradient: 'from-amber-200 via-yellow-100 to-orange-100',
    questionText:
      'Trời nắng chói chang quá, bé chọn gì để đội che nắng nào?',
    questionAudioKey: 'lifeskills/ls_02_q',
    explainText:
      'Đúng rồi! Đội chiếc mũ giúp che nắng và bảo vệ đầu cho bé thật tốt!',
    explainAudioKey: 'lifeskills/ls_02_ok',
    wrongHintText:
      'Con thử lại nhé! Trời nắng to mình cần đồ đội trên đầu để che nắng đấy!',
    wrongHintAudioKey: 'lifeskills/ls_02_err',
    correctId: 'cai-mu',
    options: [
      { id: 'cai-mu', label: 'Chiếc mũ', imagePath: '/assets/items/cai-mu.png' },
      { id: 'doi-tat', label: 'Đôi tất', imagePath: '/assets/items/doi-tat.png' },
      { id: 'bong-tuyet', label: 'Bông tuyết', imagePath: '/assets/items/bong-tuyet.png' },
    ],
  },
  {
    id: 'ls-1-03',
    level: 1,
    category: 'weather',
    sceneTitle: 'Mùa đông lạnh buốt',
    sceneImage: '/assets/items/bong-tuyet.png',
    bannerGradient: 'from-cyan-100 via-blue-100 to-indigo-100',
    questionText:
      'Trời mùa đông lạnh buốt rồi, bé mặc gì để giữ ấm cơ thể nhỉ?',
    questionAudioKey: 'lifeskills/ls_03_q',
    explainText:
      'Tuyệt vời! Mặc chiếc áo khoác ấm áp giúp bé luôn khỏe mạnh trong mùa đông!',
    explainAudioKey: 'lifeskills/ls_03_ok',
    wrongHintText:
      'Ôi lạnh quá! Con chọn trang phục dày ấm để mặc vào mùa đông nhé!',
    wrongHintAudioKey: 'lifeskills/ls_03_err',
    correctId: 'ao-khoac',
    options: [
      { id: 'ao-khoac', label: 'Áo khoác', imagePath: '/assets/items/ao-khoac.png' },
      { id: 'que-kem', label: 'Que kem', imagePath: '/assets/items/que-kem.png' },
      { id: 'kinh-mat', label: 'Kính mắt', imagePath: '/assets/items/kinh-mat.png' },
    ],
  },
  {
    id: 'ls-1-04',
    level: 1,
    category: 'routine',
    sceneTitle: 'Giờ đi ngủ buổi tối',
    sceneImage: '/assets/items/mat-trang.png',
    bannerGradient: 'from-indigo-100 via-purple-100 to-sky-100',
    questionText:
      'Đến giờ đi ngủ buổi tối rồi, bé nằm ở đâu để ngủ thật ngon giấc?',
    questionAudioKey: 'lifeskills/ls_04_q',
    explainText:
      'Chính xác! Nằm trên chiếc giường êm ái giúp bé ngủ thật ngon và mau lớn!',
    explainAudioKey: 'lifeskills/ls_04_ok',
    wrongHintText:
      'Chưa phải đồ này đâu, buổi tối mình nằm lên đâu để ngủ nhỉ?',
    wrongHintAudioKey: 'lifeskills/ls_04_err',
    correctId: 'cai-giuong',
    options: [
      { id: 'cai-giuong', label: 'Chiếc giường', imagePath: '/assets/items/cai-giuong.png' },
      { id: 'qua-bong', label: 'Quả bóng', imagePath: '/assets/items/qua-bong.png' },
      { id: 'xe-dap', label: 'Xe đạp', imagePath: '/assets/items/xe-dap.png' },
    ],
  },
  {
    id: 'ls-1-05',
    level: 1,
    category: 'routine',
    sceneTitle: 'Đánh răng buổi sáng',
    sceneImage: '/assets/items/rang-xinh.png',
    bannerGradient: 'from-teal-100 via-cyan-50 to-sky-100',
    questionText:
      'Buổi sáng thức dậy, bé dùng đồ vật nào để đánh răng cho trắng sạch nhé?',
    questionAudioKey: 'lifeskills/ls_05_q',
    explainText:
      'Hoan hô! Đánh răng bằng bàn chải mỗi sáng tối giúp răng bé luôn trắng sạch!',
    explainAudioKey: 'lifeskills/ls_05_ok',
    wrongHintText:
      'Con nhìn kỹ lại nha! Đồ vật nào giúp mình chải răng sạch bóng nhỉ?',
    wrongHintAudioKey: 'lifeskills/ls_05_err',
    correctId: 'ban-chai',
    options: [
      { id: 'ban-chai', label: 'Bàn chải', imagePath: '/assets/items/ban-chai.png' },
      { id: 'cai-thia', label: 'Cái thìa', imagePath: '/assets/items/cai-thia.png' },
      { id: 'but-chi', label: 'Bút chì', imagePath: '/assets/items/but-chi.png' },
    ],
  },
  {
    id: 'ls-1-06',
    level: 1,
    category: 'routine',
    sceneTitle: 'Rửa tay trước khi ăn',
    sceneImage: '/assets/items/ban-tay.png',
    bannerGradient: 'from-pink-100 via-rose-50 to-sky-100',
    questionText:
      'Trước khi ăn cơm, bé rửa tay cùng gì để đánh bay vi khuẩn nhỉ?',
    questionAudioKey: 'lifeskills/ls_06_q',
    explainText:
      'Bé ngoan quá! Rửa tay sạch sẽ bằng xà phòng trước khi ăn giúp bụng luôn khỏe!',
    explainAudioKey: 'lifeskills/ls_06_ok',
    wrongHintText:
      'Chưa đúng rồi! Mình cần thứ có bọt thơm để rửa sạch tay trước khi ăn nhé!',
    wrongHintAudioKey: 'lifeskills/ls_06_err',
    correctId: 'xa-phong',
    options: [
      { id: 'xa-phong', label: 'Xà phòng', imagePath: '/assets/items/xa-phong.png' },
      { id: 'qua-bong', label: 'Quả bóng', imagePath: '/assets/items/qua-bong.png' },
      { id: 'chia-khoa', label: 'Chìa khóa', imagePath: '/assets/items/chia-khoa.png' },
    ],
  },
  {
    id: 'ls-1-07',
    level: 1,
    category: 'routine',
    sceneTitle: 'Bé khát nước rồi',
    sceneImage: '/assets/items/giot-nuoc.png',
    bannerGradient: 'from-sky-100 via-cyan-100 to-emerald-50',
    questionText:
      'Khi thấy khát nước, bé dùng đồ vật nào để đựng nước uống thật ngon nhỉ?',
    questionAudioKey: 'lifeskills/ls_07_q',
    explainText:
      'Đúng rồi! Dùng chiếc cốc uống đủ nước mỗi ngày giúp cơ thể bé tràn đầy năng lượng!',
    explainAudioKey: 'lifeskills/ls_07_ok',
    wrongHintText:
      'Cố lên con ơi! Mình chọn đồ dùng để rót nước vào uống khi khát nhé!',
    wrongHintAudioKey: 'lifeskills/ls_07_err',
    correctId: 'cai-coc',
    options: [
      { id: 'cai-coc', label: 'Chiếc cốc', imagePath: '/assets/items/cai-coc.png' },
      { id: 'doi-giay', label: 'Đôi giày', imagePath: '/assets/items/doi-giay.png' },
      { id: 'cai-mu', label: 'Chiếc mũ', imagePath: '/assets/items/cai-mu.png' },
    ],
  },
  {
    id: 'ls-1-08',
    level: 1,
    category: 'routine',
    sceneTitle: 'Bữa ăn ngon miệng',
    sceneImage: '/assets/items/cai-bat.png',
    bannerGradient: 'from-amber-100 via-orange-50 to-yellow-100',
    questionText:
      'Đến giờ ăn cơm và súp nóng hổi rồi, bé cầm gì để xúc ăn cho khéo nhé?',
    questionAudioKey: 'lifeskills/ls_08_q',
    explainText:
      'Tuyệt vời! Bé tự xúc cơm ăn bằng chiếc thìa thật gọn gàng và ngoan ngoãn!',
    explainAudioKey: 'lifeskills/ls_08_ok',
    wrongHintText:
      'Ồ chưa đúng rồi! Mình dùng vật nào để xúc cơm và súp ăn cho dễ nhỉ?',
    wrongHintAudioKey: 'lifeskills/ls_08_err',
    correctId: 'cai-thia',
    options: [
      { id: 'cai-thia', label: 'Cái thìa', imagePath: '/assets/items/cai-thia.png' },
      { id: 'but-chi', label: 'Bút chì', imagePath: '/assets/items/but-chi.png' },
      { id: 'chia-khoa', label: 'Chìa khóa', imagePath: '/assets/items/chia-khoa.png' },
    ],
  },
  {
    id: 'ls-1-09',
    level: 1,
    category: 'routine',
    sceneTitle: 'Giờ học vẽ tranh',
    sceneImage: '/assets/items/buc-tranh.png',
    bannerGradient: 'from-violet-100 via-pink-50 to-amber-50',
    questionText:
      'Bé muốn tô vẽ một bức tranh thật rực rỡ, bé chọn đồ dùng nào đây?',
    questionAudioKey: 'lifeskills/ls_09_q',
    explainText:
      'Chuẩn luôn! Dùng bút màu giúp bé vẽ nên những bức tranh thật sinh động!',
    explainAudioKey: 'lifeskills/ls_09_ok',
    wrongHintText:
      'Con thử chọn lại nhé! Đồ vật nào có nhiều màu sắc để vẽ tranh nhỉ?',
    wrongHintAudioKey: 'lifeskills/ls_09_err',
    correctId: 'but-mau',
    options: [
      { id: 'but-mau', label: 'Bút màu', imagePath: '/assets/items/but-mau.png' },
      { id: 'cai-thia', label: 'Cái thìa', imagePath: '/assets/items/cai-thia.png' },
      { id: 'cai-bat', label: 'Cái bát', imagePath: '/assets/items/cai-bat.png' },
    ],
  },
  {
    id: 'ls-1-10',
    level: 1,
    category: 'routine',
    sceneTitle: 'Chuẩn bị ra ngoài',
    sceneImage: '/assets/items/ban-chan.png',
    bannerGradient: 'from-emerald-100 via-teal-50 to-lime-100',
    questionText:
      'Khi đi ra ngoài sân chơi, bé đi gì vào chân để bảo vệ đôi bàn chân nhé?',
    questionAudioKey: 'lifeskills/ls_10_q',
    explainText:
      'Giỏi lắm! Đi đôi giày vừa vặn giúp bảo vệ bàn chân bé luôn sạch và an toàn!',
    explainAudioKey: 'lifeskills/ls_10_ok',
    wrongHintText:
      'Chưa đúng rồi con! Mình đi gì vào hai bàn chân khi ra ngoài đường nhỉ?',
    wrongHintAudioKey: 'lifeskills/ls_10_err',
    correctId: 'doi-giay',
    options: [
      { id: 'doi-giay', label: 'Đôi giày', imagePath: '/assets/items/doi-giay.png' },
      { id: 'cai-giuong', label: 'Chiếc giường', imagePath: '/assets/items/cai-giuong.png' },
      { id: 'cai-bat', label: 'Cái bát', imagePath: '/assets/items/cai-bat.png' },
    ],
  },

  // ============================================================================
  // LEVEL 2 (2 Sao — 10 tình huống: Giao thông, Vệ sinh & Thói quen tốt)
  // ============================================================================
  {
    id: 'ls-2-11',
    level: 2,
    category: 'traffic',
    sceneTitle: 'Đèn Đỏ đang bật',
    sceneImage: '/assets/items/bien-dung-lai.png',
    trafficLight: 'red',
    bannerGradient: 'from-rose-100 via-orange-50 to-amber-50',
    questionText:
      'Đèn giao thông chuyển sang màu đỏ rồi! Bé và mọi người phải làm gì nhỉ?',
    questionAudioKey: 'lifeskills/ls_11_q',
    explainText:
      'Đúng rồi! Gặp đèn đỏ là phải dừng lại ngay bên vỉa hè để thật an toàn nhé!',
    explainAudioKey: 'lifeskills/ls_11_ok',
    wrongHintText:
      'Nguy hiểm lắm con ơi! Khi đèn đỏ sáng lên thì mình tuyệt đối phải dừng lại nhé!',
    wrongHintAudioKey: 'lifeskills/ls_11_err',
    correctId: 'bien-dung-lai',
    options: [
      { id: 'bien-dung-lai', label: 'Dừng lại chờ', imagePath: '/assets/items/bien-dung-lai.png' },
      { id: 'di-qua-duong', label: 'Đi qua đường', imagePath: '/assets/items/di-qua-duong.png' },
      { id: 'xe-dap', label: 'Chạy xe qua', imagePath: '/assets/items/xe-dap.png' },
    ],
  },
  {
    id: 'ls-2-12',
    level: 2,
    category: 'traffic',
    sceneTitle: 'Đèn Xanh đang bật',
    sceneImage: '/assets/items/di-qua-duong.png',
    trafficLight: 'green',
    bannerGradient: 'from-emerald-100 via-teal-50 to-sky-100',
    questionText:
      'Đèn xanh dành cho người đi bộ bật sáng rồi! Bây giờ bé được làm gì nào?',
    questionAudioKey: 'lifeskills/ls_12_q',
    explainText:
      'Hoan hô! Đèn xanh bật rồi, bé nắm tay người lớn đi qua đường trên vạch kẻ nhé!',
    explainAudioKey: 'lifeskills/ls_12_ok',
    wrongHintText:
      'Con nhìn đèn màu xanh kìa! Mình cùng người lớn đi qua đường an toàn nhé!',
    wrongHintAudioKey: 'lifeskills/ls_12_err',
    correctId: 'di-qua-duong',
    options: [
      { id: 'di-qua-duong', label: 'Nắm tay qua đường', imagePath: '/assets/items/di-qua-duong.png' },
      { id: 'bien-dung-lai', label: 'Đứng yên mãi', imagePath: '/assets/items/bien-dung-lai.png' },
      { id: 'cai-giuong', label: 'Ngồi giữa đường', imagePath: '/assets/items/cai-giuong.png' },
    ],
  },
  {
    id: 'ls-2-13',
    level: 2,
    category: 'traffic',
    sceneTitle: 'Đi xe máy cùng bố mẹ',
    sceneImage: '/assets/items/xe-may.png',
    bannerGradient: 'from-sky-100 via-indigo-50 to-amber-50',
    questionText:
      'Khi ngồi trên xe máy đi cùng bố mẹ, bé cần đội gì để bảo vệ đầu thật an toàn?',
    questionAudioKey: 'lifeskills/ls_13_q',
    explainText:
      'Xuất sắc! Luôn đội mũ bảo hiểm cài quai chắc chắn khi ngồi xe máy con nhé!',
    explainAudioKey: 'lifeskills/ls_13_ok',
    wrongHintText:
      'Chưa đúng rồi! Thứ gì cứng cáp đội lên đầu bảo vệ bé khi đi xe máy nhỉ?',
    wrongHintAudioKey: 'lifeskills/ls_13_err',
    correctId: 'mu-bao-hiem',
    options: [
      { id: 'mu-bao-hiem', label: 'Mũ bảo hiểm', imagePath: '/assets/items/mu-bao-hiem.png' },
      { id: 'kinh-mat', label: 'Kính mắt', imagePath: '/assets/items/kinh-mat.png' },
      { id: 'quyen-sach', label: 'Quyển sách', imagePath: '/assets/items/quyen-sach.png' },
    ],
  },
  {
    id: 'ls-2-14',
    level: 2,
    category: 'hygiene',
    sceneTitle: 'Giữ gìn vệ sinh chung',
    sceneImage: '/assets/items/qua-chuoi.png',
    bannerGradient: 'from-lime-100 via-emerald-50 to-yellow-100',
    questionText:
      'Ăn quả chuối ngon xong rồi, vỏ chuối bé phải bỏ vào đâu cho sạch sẽ nhỉ?',
    questionAudioKey: 'lifeskills/ls_14_q',
    explainText:
      'Bé ngoan quá! Bỏ vỏ rác vào thùng rác giúp nhà cửa và đường phố luôn sạch đẹp!',
    explainAudioKey: 'lifeskills/ls_14_ok',
    wrongHintText:
      'Ôi không để rác bừa bãi đâu nhé! Mình bỏ vỏ rác vào đâu cho sạch nhỉ?',
    wrongHintAudioKey: 'lifeskills/ls_14_err',
    correctId: 'thung-rac',
    options: [
      { id: 'thung-rac', label: 'Thùng rác', imagePath: '/assets/items/thung-rac.png' },
      { id: 'gio-do-choi', label: 'Giỏ đồ chơi', imagePath: '/assets/items/gio-do-choi.png' },
      { id: 'cai-giuong', label: 'Chiếc giường', imagePath: '/assets/items/cai-giuong.png' },
    ],
  },
  {
    id: 'ls-2-15',
    level: 2,
    category: 'hygiene',
    sceneTitle: 'Dọn dẹp sau khi chơi',
    sceneImage: '/assets/items/qua-bong.png',
    bannerGradient: 'from-amber-100 via-orange-50 to-teal-50',
    questionText:
      'Bé chơi đồ chơi xong rồi, mình cất quả bóng vào đâu cho căn phòng thật gọn gàng?',
    questionAudioKey: 'lifeskills/ls_15_q',
    explainText:
      'Giỏi quá con ơi! Chơi xong tự giác cất đồ chơi gọn vào giỏ là thói quen rất tốt!',
    explainAudioKey: 'lifeskills/ls_15_ok',
    wrongHintText:
      'Đồ chơi vẫn dùng để chơi mà! Con chọn chỗ cất đồ chơi gọn gàng nhé!',
    wrongHintAudioKey: 'lifeskills/ls_15_err',
    correctId: 'gio-do-choi',
    options: [
      { id: 'gio-do-choi', label: 'Giỏ đồ chơi', imagePath: '/assets/items/gio-do-choi.png' },
      { id: 'thung-rac', label: 'Thùng rác', imagePath: '/assets/items/thung-rac.png' },
      { id: 'cai-bat', label: 'Cái bát', imagePath: '/assets/items/cai-bat.png' },
    ],
  },
  {
    id: 'ls-2-16',
    level: 2,
    category: 'hygiene',
    sceneTitle: 'Bữa sáng đầy đủ chất',
    sceneImage: '/assets/items/mat-troi.png',
    bannerGradient: 'from-yellow-100 via-amber-50 to-sky-100',
    questionText:
      'Buổi sáng trước khi đi học, bé chọn món nào thật giàu dinh dưỡng để mau lớn?',
    questionAudioKey: 'lifeskills/ls_16_q',
    explainText:
      'Tuyệt vời! Uống ly sữa thơm ngon vào buổi sáng giúp bé cao lớn và thông minh!',
    explainAudioKey: 'lifeskills/ls_16_ok',
    wrongHintText:
      'Đồ ngọt nhiều sâu răng lắm con ơi! Mình chọn món lành mạnh giúp cao lớn nhé!',
    wrongHintAudioKey: 'lifeskills/ls_16_err',
    correctId: 'hop-sua',
    options: [
      { id: 'hop-sua', label: 'Ly sữa thơm', imagePath: '/assets/items/hop-sua.png' },
      { id: 'keo-mut', label: 'Kẹo mút', imagePath: '/assets/items/keo-mut.png' },
      { id: 'que-kem', label: 'Que kem', imagePath: '/assets/items/que-kem.png' },
    ],
  },
  {
    id: 'ls-2-17',
    level: 2,
    category: 'hygiene',
    sceneTitle: 'Khi bé ho hoặc hắt xì',
    sceneImage: '/assets/items/hat-xi.png',
    bannerGradient: 'from-cyan-100 via-sky-50 to-pink-50',
    questionText:
      'Khi bất ngờ bị ho hoặc hắt xì hơi, bé dùng gì che miệng để giữ lịch sự nhé?',
    questionAudioKey: 'lifeskills/ls_17_q',
    explainText:
      'Bé lịch sự quá! Dùng khăn giấy che miệng khi ho hoặc hắt xì giúp bảo vệ bạn bè!',
    explainAudioKey: 'lifeskills/ls_17_ok',
    wrongHintText:
      'Chưa đúng rồi! Khi hắt xì mình cần giấy mềm để che miệng thật lịch sự con nhé!',
    wrongHintAudioKey: 'lifeskills/ls_17_err',
    correctId: 'khan-giay',
    options: [
      { id: 'khan-giay', label: 'Khăn giấy', imagePath: '/assets/items/khan-giay.png' },
      { id: 'qua-bong', label: 'Quả bóng', imagePath: '/assets/items/qua-bong.png' },
      { id: 'doi-giay', label: 'Đôi giày', imagePath: '/assets/items/doi-giay.png' },
    ],
  },
  {
    id: 'ls-2-18',
    level: 2,
    category: 'habits',
    sceneTitle: 'Trời tối rồi bé ơi',
    sceneImage: '/assets/items/mat-trang.png',
    bannerGradient: 'from-indigo-100 via-sky-100 to-slate-100',
    questionText:
      'Ngoài trời đã tối, có mặt trăng và ngôi sao rồi! Bé ngoan cần làm gì bây giờ?',
    questionAudioKey: 'lifeskills/ls_18_q',
    explainText:
      'Chuẩn luôn! Ban đêm trời tối, bé nhớ đi ngủ sớm đúng giờ để cơ thể nghỉ ngơi nhé!',
    explainAudioKey: 'lifeskills/ls_18_ok',
    wrongHintText:
      'Trời tối muộn rồi không ra ngoài đá bóng hay đạp xe nữa đâu, bé chọn lại nhé!',
    wrongHintAudioKey: 'lifeskills/ls_18_err',
    correctId: 'di-ngu',
    options: [
      { id: 'di-ngu', label: 'Đi ngủ sớm', imagePath: '/assets/items/di-ngu.png' },
      { id: 'qua-bong', label: 'Chơi đá bóng', imagePath: '/assets/items/qua-bong.png' },
      { id: 'xe-dap', label: 'Đi xe đạp', imagePath: '/assets/items/xe-dap.png' },
    ],
  },
  {
    id: 'ls-2-19',
    level: 2,
    category: 'habits',
    sceneTitle: 'Chào buổi sáng tươi vui',
    sceneImage: '/assets/items/mat-troi.png',
    bannerGradient: 'from-amber-200 via-yellow-50 to-emerald-100',
    questionText:
      'Ông mặt trời thức dậy tỏa nắng ấm rồi! Buổi sáng bé làm việc gì cho thật chăm ngoan?',
    questionAudioKey: 'lifeskills/ls_19_q',
    explainText:
      'Hoan hô! Buổi sáng bé thức dậy vui vẻ, chuẩn bị sách vở đi học cùng cô giáo và bạn bè!',
    explainAudioKey: 'lifeskills/ls_19_ok',
    wrongHintText:
      'Trời sáng rực rỡ rồi mình không ngủ nướng nữa đâu, bé chọn việc buổi sáng nhé!',
    wrongHintAudioKey: 'lifeskills/ls_19_err',
    correctId: 'quyen-sach',
    options: [
      { id: 'quyen-sach', label: 'Thức dậy đi học', imagePath: '/assets/items/quyen-sach.png' },
      { id: 'di-ngu', label: 'Ngủ nướng thêm', imagePath: '/assets/items/di-ngu.png' },
      { id: 'mat-trang', label: 'Ngắm mặt trăng', imagePath: '/assets/items/mat-trang.png' },
    ],
  },
  {
    id: 'ls-2-20',
    level: 2,
    category: 'habits',
    sceneTitle: 'Chăm sóc cây xanh',
    sceneImage: '/assets/items/hoa-heo.png',
    bannerGradient: 'from-emerald-100 via-lime-50 to-cyan-100',
    questionText:
      'Ôi! Cây hoa ngoài vườn đang bị khô héo rồi, bé làm gì để giúp cây tươi tốt lại nhỉ?',
    questionAudioKey: 'lifeskills/ls_20_q',
    explainText:
      'Con nhân hậu quá! Tưới nước cho cây mỗi ngày giúp hoa lá xanh tươi và nở rực rỡ!',
    explainAudioKey: 'lifeskills/ls_20_ok',
    wrongHintText:
      'Cây đang khát nước lắm đó! Con chọn thứ giúp làm mát và nuôi sống cây nhé!',
    wrongHintAudioKey: 'lifeskills/ls_20_err',
    correctId: 'giot-nuoc',
    options: [
      { id: 'giot-nuoc', label: 'Tưới nước cho cây', imagePath: '/assets/items/giot-nuoc.png' },
      { id: 'cai-keo', label: 'Cắt trụi lá', imagePath: '/assets/items/cai-keo.png' },
      { id: 'tia-chop', label: 'Làm gãy cành', imagePath: '/assets/items/tia-chop.png' },
    ],
  },

  // ============================================================================
  // LEVEL 3 (3 Sao — 10 tình huống: An toàn, Ứng xử & Phân loại thông minh)
  // ============================================================================
  {
    id: 'ls-3-21',
    level: 3,
    category: 'safety',
    sceneTitle: 'An toàn với điện',
    sceneImage: '/assets/items/o-cam-dien.png',
    bannerGradient: 'from-rose-100 via-amber-50 to-orange-100',
    questionText:
      'Nhìn thấy ổ cắm điện ở trên tường, bé phải làm gì để tránh bị điện giật nhé?',
    questionAudioKey: 'lifeskills/ls_21_q',
    explainText:
      'Rất giỏi! Ổ cắm điện rất nguy hiểm, bé tuyệt đối không chạm tay vào nhé!',
    explainAudioKey: 'lifeskills/ls_21_ok',
    wrongHintText:
      'Nguy hiểm quá con ơi! Điện giật rất đau, mình tuyệt đối không được chạm hay chọc vào!',
    wrongHintAudioKey: 'lifeskills/ls_21_err',
    correctId: 'khong-cham',
    options: [
      { id: 'khong-cham', label: 'Không chạm tay vào', imagePath: '/assets/items/khong-cham.png' },
      { id: 'ban-tay', label: 'Thò tay vào thử', imagePath: '/assets/items/ban-tay.png' },
      { id: 'chia-khoa', label: 'Chọc chìa khóa', imagePath: '/assets/items/chia-khoa.png' },
    ],
  },
  {
    id: 'ls-3-22',
    level: 3,
    category: 'safety',
    sceneTitle: 'Cẩn thận bếp lửa nóng',
    sceneImage: '/assets/items/bep-lua.png',
    bannerGradient: 'from-orange-100 via-rose-50 to-amber-100',
    questionText:
      'Trên bếp đang có ngọn lửa và nồi nước nóng bốc khói, bé nhỏ phải làm gì nào?',
    questionAudioKey: 'lifeskills/ls_22_q',
    explainText:
      'Đúng rồi! Bếp lửa rất nóng dễ gây bỏng, bé hãy tránh xa không lại gần nhé!',
    explainAudioKey: 'lifeskills/ls_22_ok',
    wrongHintText:
      'Ôi nóng lắm dễ bị bỏng đấy! Bé phải giữ khoảng cách an toàn, tránh xa bếp lửa nhé!',
    wrongHintAudioKey: 'lifeskills/ls_22_err',
    correctId: 'canh-bao',
    options: [
      { id: 'canh-bao', label: 'Tránh xa không lại gần', imagePath: '/assets/items/canh-bao.png' },
      { id: 'ban-tay', label: 'Đưa tay chạm thử', imagePath: '/assets/items/ban-tay.png' },
      { id: 'qua-bong', label: 'Chơi bóng gần bếp', imagePath: '/assets/items/qua-bong.png' },
    ],
  },
  {
    id: 'ls-3-23',
    level: 3,
    category: 'safety',
    sceneTitle: 'Khi bé bị ốm sốt',
    sceneImage: '/assets/items/bi-sot.png',
    bannerGradient: 'from-rose-100 via-pink-50 to-sky-100',
    questionText:
      'Nếu chẳng may bị sốt cao hoặc đau bụng, bố mẹ đưa bé gặp ai để khám chữa bệnh?',
    questionAudioKey: 'lifeskills/ls_23_q',
    explainText:
      'Chính xác! Bác sĩ sẽ khám bệnh và giúp bé nhanh chóng khỏe mạnh trở lại!',
    explainAudioKey: 'lifeskills/ls_23_ok',
    wrongHintText:
      'Con nghĩ lại xem nào! Ai là người mặc áo blouse trắng khám bệnh cho bé nhỉ?',
    wrongHintAudioKey: 'lifeskills/ls_23_err',
    correctId: 'bac-si',
    options: [
      { id: 'bac-si', label: 'Bác sĩ khám bệnh', imagePath: '/assets/items/bac-si.png' },
      { id: 'dau-bep', label: 'Cô chú đầu bếp', imagePath: '/assets/items/dau-bep.png' },
      { id: 'phi-hanh-gia', label: 'Phi hành gia', imagePath: '/assets/items/phi-hanh-gia.png' },
    ],
  },
  {
    id: 'ls-3-24',
    level: 3,
    category: 'safety',
    sceneTitle: 'Xử lý khi có đám cháy',
    sceneImage: '/assets/items/bep-lua.png',
    bannerGradient: 'from-amber-100 via-red-50 to-orange-100',
    questionText:
      'Khi thấy đám cháy có khói lửa bốc lên, ngoài việc chạy ra ngoài, ai sẽ đến dập lửa?',
    questionAudioKey: 'lifeskills/ls_24_q',
    explainText:
      'Tuyệt vời! Chú lính cứu hỏa rất dũng cảm, luôn lái xe cứu hỏa đến dập tắt đám cháy!',
    explainAudioKey: 'lifeskills/ls_24_ok',
    wrongHintText:
      'Chưa đúng rồi! Chú nào đội mũ bảo hộ mặc đồ đỏ phun nước dập lửa giúp mọi người nhỉ?',
    wrongHintAudioKey: 'lifeskills/ls_24_err',
    correctId: 'linh-cuu-hoa',
    options: [
      { id: 'linh-cuu-hoa', label: 'Chú lính cứu hỏa', imagePath: '/assets/items/linh-cuu-hoa.png' },
      { id: 'co-giao', label: 'Cô giáo', imagePath: '/assets/items/co-giao.png' },
      { id: 'xe-dap', label: 'Bạn xe đạp', imagePath: '/assets/items/xe-dap.png' },
    ],
  },
  {
    id: 'ls-3-25',
    level: 3,
    category: 'manners',
    sceneTitle: 'Yêu thương chia sẻ',
    sceneImage: '/assets/items/mat-buon.png',
    bannerGradient: 'from-pink-100 via-rose-50 to-amber-50',
    questionText:
      'Thấy bạn nhỏ bị ngã đau và đang khóc buồn, bé sẽ làm gì để an ủi bạn nhé?',
    questionAudioKey: 'lifeskills/ls_25_q',
    explainText:
      'Bé thật tốt bụng! Ôm an ủi và quan tâm giúp bạn hết buồn và thêm vui vẻ!',
    explainAudioKey: 'lifeskills/ls_25_ok',
    wrongHintText:
      'Khi bạn đang buồn mình không làm bạn buồn hơn nhé! Con chọn hành động yêu thương nào!',
    wrongHintAudioKey: 'lifeskills/ls_25_err',
    correctId: 'om-an-ui',
    options: [
      { id: 'om-an-ui', label: 'Ôm an ủi bạn', imagePath: '/assets/items/om-an-ui.png' },
      { id: 'keo-mut', label: 'Ăn kẹo một mình', imagePath: '/assets/items/keo-mut.png' },
      { id: 'khong-cham', label: 'Quay lưng bỏ đi', imagePath: '/assets/items/khong-cham.png' },
    ],
  },
  {
    id: 'ls-3-26',
    level: 3,
    category: 'manners',
    sceneTitle: 'Bé ngoan lễ phép',
    sceneImage: '/assets/items/hop-qua.png',
    bannerGradient: 'from-fuchsia-100 via-pink-50 to-amber-100',
    questionText:
      'Khi được ông bà hay người lớn tặng hộp quà đẹp, bé ngoan làm gì để tỏ lòng biết ơn?',
    questionAudioKey: 'lifeskills/ls_26_q',
    explainText:
      'Hoan hô bé lễ phép! Khi nhận quà từ người lớn, bé luôn khoanh tay nói lời cảm ơn nhé!',
    explainAudioKey: 'lifeskills/ls_26_ok',
    wrongHintText:
      'Nhận quà phải lễ phép chứ con! Mình chắp tay khoanh tay nói lời gì thật ngoan nhỉ?',
    wrongHintAudioKey: 'lifeskills/ls_26_err',
    correctId: 'cam-on',
    options: [
      { id: 'cam-on', label: 'Khoanh tay cảm ơn', imagePath: '/assets/items/cam-on.png' },
      { id: 'mat-buon', label: 'Nhăn mặt khóc', imagePath: '/assets/items/mat-buon.png' },
      { id: 'qua-bong', label: 'Chạy đi chơi luôn', imagePath: '/assets/items/qua-bong.png' },
    ],
  },
  {
    id: 'ls-3-27',
    level: 3,
    category: 'science',
    sceneTitle: 'Khám phá đại dương',
    sceneImage: '/assets/items/song-bien.png',
    bannerGradient: 'from-cyan-100 via-sky-100 to-blue-100',
    questionText:
      'Trong ba bạn nhỏ dưới đây, bạn động vật nào bơi lội và sống ở dưới nước nhỉ?',
    questionAudioKey: 'lifeskills/ls_27_q',
    explainText:
      'Thông minh lắm! Bạn cá có vây bơi lội tung tăng dưới làn nước mát xanh!',
    explainAudioKey: 'lifeskills/ls_27_ok',
    wrongHintText:
      'Bạn này sống trên cạn hoặc bay trên trời đấy! Bé tìm bạn biết bơi dưới nước nhé!',
    wrongHintAudioKey: 'lifeskills/ls_27_err',
    correctId: 'con-ca',
    options: [
      { id: 'con-ca', label: 'Bạn cá', imagePath: '/assets/items/con-ca.png' },
      { id: 'con-chim', label: 'Bạn chim', imagePath: '/assets/items/con-chim.png' },
      { id: 'con-meo', label: 'Bạn mèo', imagePath: '/assets/items/con-meo.png' },
    ],
  },
  {
    id: 'ls-3-28',
    level: 3,
    category: 'science',
    sceneTitle: 'Bầu trời cao rộng',
    sceneImage: '/assets/items/dam-may.png',
    bannerGradient: 'from-sky-200 via-blue-50 to-indigo-100',
    questionText:
      'Trong các phương tiện sau, phương tiện nào bay cao tít trên bầu trời qua những đám mây?',
    questionAudioKey: 'lifeskills/ls_28_q',
    explainText:
      'Chính xác! Chiếc máy bay có đôi cánh lớn bay vút lên bầu trời xanh thật kỳ diệu!',
    explainAudioKey: 'lifeskills/ls_28_ok',
    wrongHintText:
      'Phương tiện này chạy trên đường bộ hoặc dưới nước mất rồi! Bé tìm cái biết bay nhé!',
    wrongHintAudioKey: 'lifeskills/ls_28_err',
    correctId: 'may-bay',
    options: [
      { id: 'may-bay', label: 'Máy bay', imagePath: '/assets/items/may-bay.png' },
      { id: 'o-to', label: 'Ô tô', imagePath: '/assets/items/o-to.png' },
      { id: 'con-thuyen', label: 'Con thuyền', imagePath: '/assets/items/con-thuyen.png' },
    ],
  },
  {
    id: 'ls-3-29',
    level: 3,
    category: 'science',
    sceneTitle: 'Giờ thủ công khéo léo',
    sceneImage: '/assets/items/quyen-sach.png',
    bannerGradient: 'from-teal-100 via-emerald-50 to-lime-100',
    questionText:
      'Trong giờ thủ công, đồ vật nào dùng để cắt giấy và bé nhớ dùng cẩn thận cùng người lớn nhé?',
    questionAudioKey: 'lifeskills/ls_29_q',
    explainText:
      'Đúng rồi! Chiếc kéo dùng để cắt giấy thủ công, bé nhớ dùng thật cẩn thận khi có người lớn bên cạnh!',
    explainAudioKey: 'lifeskills/ls_29_ok',
    wrongHintText:
      'Vật này dùng để viết hoặc xúc ăn rồi! Đồ vật nào có hai lưỡi để cắt giấy nhỉ?',
    wrongHintAudioKey: 'lifeskills/ls_29_err',
    correctId: 'cai-keo',
    options: [
      { id: 'cai-keo', label: 'Cái kéo', imagePath: '/assets/items/cai-keo.png' },
      { id: 'cai-thia', label: 'Cái thìa', imagePath: '/assets/items/cai-thia.png' },
      { id: 'but-chi', label: 'Bút chì', imagePath: '/assets/items/but-chi.png' },
    ],
  },
  {
    id: 'ls-3-30',
    level: 3,
    category: 'science',
    sceneTitle: 'Nông trại vui vẻ',
    sceneImage: '/assets/items/hop-sua.png',
    bannerGradient: 'from-emerald-100 via-yellow-50 to-amber-100',
    questionText:
      'Bạn động vật hiền lành nào sống ở nông trại cho chúng ta những ly sữa thơm ngon mỗi ngày?',
    questionAudioKey: 'lifeskills/ls_30_q',
    explainText:
      'Giỏi hết sảy! Bạn bò sữa cho chúng ta nguồn sữa tươi bổ dưỡng giúp bé khỏe mạnh!',
    explainAudioKey: 'lifeskills/ls_30_ok',
    wrongHintText:
      'Thử lại nha con! Bạn vật nào có đốm đen trắng kêu ùm bò và cho sữa thơm ngon nhỉ?',
    wrongHintAudioKey: 'lifeskills/ls_30_err',
    correctId: 'con-bo-sua',
    options: [
      { id: 'con-bo-sua', label: 'Con bò sữa', imagePath: '/assets/items/con-bo-sua.png' },
      { id: 'con-ga', label: 'Con gà', imagePath: '/assets/items/con-ga.png' },
      { id: 'con-ech', label: 'Con ếch', imagePath: '/assets/items/con-ech.png' },
    ],
  },
];

export function getLifeSkillScenariosByLevel(
  level: Level,
): ReadonlyArray<LifeSkillScenario> {
  return LIFE_SKILL_SCENARIOS.filter((scenario) => scenario.level === level);
}
