import type { VoiceKey } from '../core/types';

export interface StoryActor {
  id: string;
  label: string;
  imagePath: string;
  sizeClass: string;
  soundType: 'animal' | 'voice' | 'pop';
  soundKey?: string;
}

export interface StoryPage {
  id: string;
  voiceKey: VoiceKey;
  subtitle: string;
  skyClass: string;
  groundClass: string;
  topDecorImage?: string;
  actors: ReadonlyArray<StoryActor>;
}

export interface StoryItem {
  id: string;
  title: string;
  moral: string;
  coverImage: string;
  badgeColor: string;
  pages: ReadonlyArray<StoryPage>;
}

export const STORIES: ReadonlyArray<StoryItem> = [
  {
    id: 'gau-con-chia-se',
    title: 'Gấu Con Biết Chia Sẻ',
    moral: 'Biết chia sẻ đồ chơi cùng bạn thật vui!',
    coverImage: '/assets/items/con-gau.png',
    badgeColor: 'bg-amber-500',
    pages: [
      {
        id: 'bear-p1',
        voiceKey: 'stories/bear_1',
        subtitle:
          'Buổi sáng đẹp trời, Gấu Con có chiếc ô tô đỏ rất đẹp và một quả bóng tròn xinh.',
        skyClass: 'from-sky-200 via-cyan-100 to-amber-50',
        groundClass: 'bg-emerald-200/80',
        topDecorImage: '/assets/items/mat-troi.png',
        actors: [
          {
            id: 'gau',
            label: 'Gấu Con',
            imagePath: '/assets/items/con-gau.png',
            sizeClass: 'h-[min(28dvh,140px)]',
            soundType: 'voice',
            soundKey: 'items/con-gau',
          },
          {
            id: 'oto',
            label: 'Ô tô đỏ',
            imagePath: '/assets/items/o-to.png',
            sizeClass: 'h-[min(22dvh,108px)]',
            soundType: 'voice',
            soundKey: 'items/o-to',
          },
          {
            id: 'bong',
            label: 'Quả bóng',
            imagePath: '/assets/items/qua-bong.png',
            sizeClass: 'h-[min(20dvh,96px)]',
            soundType: 'voice',
            soundKey: 'items/qua-bong',
          },
        ],
      },
      {
        id: 'bear-p2',
        voiceKey: 'stories/bear_2',
        subtitle:
          'Bạn Thỏ Trắng ghé sang nhà chơi, nhìn chiếc ô tô đỏ mà mắt sáng long lanh thích thú.',
        skyClass: 'from-sky-200 via-pink-50 to-amber-50',
        groundClass: 'bg-emerald-200/80',
        topDecorImage: '/assets/items/dam-may.png',
        actors: [
          {
            id: 'gau',
            label: 'Gấu Con',
            imagePath: '/assets/items/con-gau.png',
            sizeClass: 'h-[min(27dvh,136px)]',
            soundType: 'voice',
            soundKey: 'items/con-gau',
          },
          {
            id: 'tho',
            label: 'Thỏ Trắng',
            imagePath: '/assets/items/con-tho.png',
            sizeClass: 'h-[min(26dvh,130px)]',
            soundType: 'voice',
            soundKey: 'items/con-tho',
          },
          {
            id: 'oto',
            label: 'Ô tô đỏ',
            imagePath: '/assets/items/o-to.png',
            sizeClass: 'h-[min(21dvh,102px)]',
            soundType: 'voice',
            soundKey: 'items/o-to',
          },
        ],
      },
      {
        id: 'bear-p3',
        voiceKey: 'stories/bear_3',
        subtitle:
          'Gấu Con mỉm cười thân thiện, mời bạn Thỏ cùng lái ô tô và chuyền quả bóng cho nhau.',
        skyClass: 'from-amber-100 via-yellow-50 to-emerald-50',
        groundClass: 'bg-emerald-200/85',
        topDecorImage: '/assets/items/cau-vong.png',
        actors: [
          {
            id: 'gau',
            label: 'Gấu Con',
            imagePath: '/assets/items/con-gau.png',
            sizeClass: 'h-[min(27dvh,136px)]',
            soundType: 'voice',
            soundKey: 'praises/praise-01',
          },
          {
            id: 'bong',
            label: 'Quả bóng',
            imagePath: '/assets/items/qua-bong.png',
            sizeClass: 'h-[min(20dvh,96px)]',
            soundType: 'pop',
          },
          {
            id: 'tho',
            label: 'Thỏ Trắng',
            imagePath: '/assets/items/con-tho.png',
            sizeClass: 'h-[min(27dvh,136px)]',
            soundType: 'voice',
            soundKey: 'items/con-tho',
          },
        ],
      },
      {
        id: 'bear-p4',
        voiceKey: 'stories/bear_4',
        subtitle:
          'Hai bạn chơi chung thật là vui! Biết chia sẻ với bạn làm tình bạn thêm gắn bó.',
        skyClass: 'from-rose-100 via-amber-100 to-sky-100',
        groundClass: 'bg-emerald-200/85',
        topDecorImage: '/assets/items/ngoi-sao.png',
        actors: [
          {
            id: 'gau',
            label: 'Gấu Con',
            imagePath: '/assets/items/con-gau.png',
            sizeClass: 'h-[min(27dvh,136px)]',
            soundType: 'voice',
            soundKey: 'praises/praise-04',
          },
          {
            id: 'hoa',
            label: 'Bông hoa',
            imagePath: '/assets/items/bong-hoa.png',
            sizeClass: 'h-[min(19dvh,90px)]',
            soundType: 'pop',
          },
          {
            id: 'tho',
            label: 'Thỏ Trắng',
            imagePath: '/assets/items/con-tho.png',
            sizeClass: 'h-[min(27dvh,136px)]',
            soundType: 'voice',
            soundKey: 'items/con-tho',
          },
        ],
      },
    ],
  },
  {
    id: 'tho-con-danh-rang',
    title: 'Thỏ Con Đánh Răng Sạch',
    moral: 'Đánh răng sạch mỗi tối trước khi đi ngủ!',
    coverImage: '/assets/items/con-tho.png',
    badgeColor: 'bg-sky-500',
    pages: [
      {
        id: 'rabbit-p1',
        voiceKey: 'stories/rabbit_1',
        subtitle:
          'Ông mặt trời đi ngủ, vầng trăng sáng lên rồi! Thỏ Con vừa ăn một miếng bánh kem thật ngọt.',
        skyClass: 'from-indigo-200 via-sky-100 to-purple-100',
        groundClass: 'bg-indigo-100/80',
        topDecorImage: '/assets/items/mat-trang.png',
        actors: [
          {
            id: 'tho',
            label: 'Thỏ Con',
            imagePath: '/assets/items/con-tho.png',
            sizeClass: 'h-[min(28dvh,140px)]',
            soundType: 'voice',
            soundKey: 'items/con-tho',
          },
          {
            id: 'banh',
            label: 'Bánh kem',
            imagePath: '/assets/items/banh-kem.png',
            sizeClass: 'h-[min(22dvh,106px)]',
            soundType: 'voice',
            soundKey: 'items/banh-kem',
          },
        ],
      },
      {
        id: 'rabbit-p2',
        voiceKey: 'stories/rabbit_2',
        subtitle:
          'Thỏ Mẹ nhắc nhẹ: Thỏ Con ơi, trước khi đi ngủ mình nhớ đánh răng cho khỏi bị sâu răng nhé!',
        skyClass: 'from-sky-100 via-cyan-100 to-indigo-100',
        groundClass: 'bg-sky-200/75',
        topDecorImage: '/assets/items/ngoi-sao.png',
        actors: [
          {
            id: 'tho',
            label: 'Thỏ Con',
            imagePath: '/assets/items/con-tho.png',
            sizeClass: 'h-[min(27dvh,136px)]',
            soundType: 'voice',
            soundKey: 'items/con-tho',
          },
          {
            id: 'banchai',
            label: 'Bàn chải',
            imagePath: '/assets/items/ban-chai.png',
            sizeClass: 'h-[min(22dvh,108px)]',
            soundType: 'voice',
            soundKey: 'items/ban-chai',
          },
        ],
      },
      {
        id: 'rabbit-p3',
        voiceKey: 'stories/rabbit_3',
        subtitle:
          'Thỏ Con cầm bàn chải chải răng thật kỹ từ trên xuống dưới, rồi súc miệng với chiếc cốc nước mát.',
        skyClass: 'from-cyan-100 via-teal-50 to-sky-100',
        groundClass: 'bg-cyan-200/75',
        topDecorImage: '/assets/items/dam-may.png',
        actors: [
          {
            id: 'tho',
            label: 'Thỏ Con',
            imagePath: '/assets/items/con-tho.png',
            sizeClass: 'h-[min(27dvh,136px)]',
            soundType: 'pop',
          },
          {
            id: 'banchai',
            label: 'Bàn chải',
            imagePath: '/assets/items/ban-chai.png',
            sizeClass: 'h-[min(21dvh,100px)]',
            soundType: 'voice',
            soundKey: 'items/ban-chai',
          },
          {
            id: 'coc',
            label: 'Chiếc cốc',
            imagePath: '/assets/items/cai-coc.png',
            sizeClass: 'h-[min(20dvh,96px)]',
            soundType: 'voice',
            soundKey: 'items/cai-coc',
          },
        ],
      },
      {
        id: 'rabbit-p4',
        voiceKey: 'stories/rabbit_4',
        subtitle:
          'Hàm răng trắng tinh thơm tho quá! Thỏ Con leo lên chiếc giường êm ái và ngủ thật ngon giấc.',
        skyClass: 'from-indigo-200 via-violet-100 to-sky-100',
        groundClass: 'bg-indigo-200/75',
        topDecorImage: '/assets/items/mat-trang.png',
        actors: [
          {
            id: 'tho',
            label: 'Thỏ Con',
            imagePath: '/assets/items/con-tho.png',
            sizeClass: 'h-[min(26dvh,128px)]',
            soundType: 'voice',
            soundKey: 'praises/praise-03',
          },
          {
            id: 'giuong',
            label: 'Giường ngủ',
            imagePath: '/assets/items/cai-giuong.png',
            sizeClass: 'h-[min(24dvh,118px)]',
            soundType: 'voice',
            soundKey: 'items/cai-giuong',
          },
        ],
      },
    ],
  },
  {
    id: 'vit-con-qua-duong',
    title: 'Vịt Con Qua Đường An Toàn',
    moral: 'Luôn nắm tay người lớn và nhìn đèn giao thông!',
    coverImage: '/assets/items/con-vit.png',
    badgeColor: 'bg-emerald-500',
    pages: [
      {
        id: 'duck-p1',
        voiceKey: 'stories/duck_1',
        subtitle:
          'Sáng sớm nắng vàng, Vịt Con theo mẹ đi chợ. Trên đường có rất nhiều chiếc ô tô đang chạy.',
        skyClass: 'from-amber-100 via-sky-100 to-yellow-50',
        groundClass: 'bg-slate-200/90',
        topDecorImage: '/assets/items/mat-troi.png',
        actors: [
          {
            id: 'vit',
            label: 'Vịt Con',
            imagePath: '/assets/items/con-vit.png',
            sizeClass: 'h-[min(27dvh,132px)]',
            soundType: 'animal',
            soundKey: 'con-vit',
          },
          {
            id: 'oto',
            label: 'Ô tô',
            imagePath: '/assets/items/o-to.png',
            sizeClass: 'h-[min(22dvh,108px)]',
            soundType: 'voice',
            soundKey: 'items/o-to',
          },
        ],
      },
      {
        id: 'duck-p2',
        voiceKey: 'stories/duck_2',
        subtitle:
          'Đến ngã tư, đèn đỏ bật sáng rồi! Vịt Con ngoan ngoãn nắm tay mẹ đứng lại chờ bên lề đường.',
        skyClass: 'from-rose-100 via-amber-50 to-sky-100',
        groundClass: 'bg-slate-200/90',
        topDecorImage: '/assets/items/dam-may.png',
        actors: [
          {
            id: 'vit',
            label: 'Vịt Con',
            imagePath: '/assets/items/con-vit.png',
            sizeClass: 'h-[min(27dvh,132px)]',
            soundType: 'animal',
            soundKey: 'con-vit',
          },
          {
            id: 'buyt',
            label: 'Xe buýt',
            imagePath: '/assets/items/xe-buyt.png',
            sizeClass: 'h-[min(23dvh,112px)]',
            soundType: 'voice',
            soundKey: 'items/xe-buyt',
          },
        ],
      },
      {
        id: 'duck-p3',
        voiceKey: 'stories/duck_3',
        subtitle:
          'Đèn xanh bật lên rồi! Vịt Con cùng mẹ bước thật ngay ngắn qua đường trên vạch kẻ trắng.',
        skyClass: 'from-emerald-100 via-sky-100 to-amber-50',
        groundClass: 'bg-slate-200/90',
        topDecorImage: '/assets/items/cau-vong.png',
        actors: [
          {
            id: 'vit',
            label: 'Vịt Con',
            imagePath: '/assets/items/con-vit.png',
            sizeClass: 'h-[min(28dvh,138px)]',
            soundType: 'animal',
            soundKey: 'con-vit',
          },
          {
            id: 'hoa',
            label: 'Bông hoa',
            imagePath: '/assets/items/bong-hoa.png',
            sizeClass: 'h-[min(20dvh,94px)]',
            soundType: 'pop',
          },
        ],
      },
      {
        id: 'duck-p4',
        voiceKey: 'stories/duck_4',
        subtitle:
          'Qua đường an toàn thật dễ dàng! Vịt Con nghe lời mẹ nên đi đâu cũng luôn an toàn và vui vẻ.',
        skyClass: 'from-amber-100 via-emerald-100 to-sky-100',
        groundClass: 'bg-emerald-200/85',
        topDecorImage: '/assets/items/ngoi-sao.png',
        actors: [
          {
            id: 'vit',
            label: 'Vịt Con',
            imagePath: '/assets/items/con-vit.png',
            sizeClass: 'h-[min(28dvh,140px)]',
            soundType: 'voice',
            soundKey: 'praises/praise-06',
          },
          {
            id: 'nha',
            label: 'Ngôi nhà',
            imagePath: '/assets/items/ngoi-nha.png',
            sizeClass: 'h-[min(24dvh,118px)]',
            soundType: 'voice',
            soundKey: 'items/ngoi-nha',
          },
        ],
      },
    ],
  },
  {
    id: 'chu-kien-cham-chi',
    title: 'Chú Kiến Chăm Chỉ',
    moral: 'Chăm chỉ và kiên trì sẽ gặt hái thành quả!',
    coverImage: '/assets/stories/con-kien.svg',
    badgeColor: 'bg-orange-500',
    pages: [
      {
        id: 'ant-p1',
        voiceKey: 'stories/ant_1',
        subtitle:
          'Dưới ánh nắng ấm áp, chú Kiến nhỏ cần mẫn tìm từng mẩu bánh mì mang về cất trong tổ.',
        skyClass: 'from-amber-200 via-yellow-100 to-emerald-50',
        groundClass: 'bg-amber-200/75',
        topDecorImage: '/assets/items/mat-troi.png',
        actors: [
          {
            id: 'kien',
            label: 'Chú Kiến',
            imagePath: '/assets/stories/con-kien.svg',
            sizeClass: 'h-[min(27dvh,132px)]',
            soundType: 'pop',
          },
          {
            id: 'banhmi',
            label: 'Bánh mì',
            imagePath: '/assets/items/banh-mi.png',
            sizeClass: 'h-[min(21dvh,100px)]',
            soundType: 'voice',
            soundKey: 'items/banh-mi',
          },
        ],
      },
      {
        id: 'ant-p2',
        voiceKey: 'stories/ant_2',
        subtitle:
          'Bạn Ong bay ngang qua thấy chú Kiến vác quả táo to, liền khen chú Kiến thật chăm chỉ.',
        skyClass: 'from-sky-100 via-amber-50 to-emerald-50',
        groundClass: 'bg-emerald-200/80',
        topDecorImage: '/assets/items/dam-may.png',
        actors: [
          {
            id: 'kien',
            label: 'Chú Kiến',
            imagePath: '/assets/stories/con-kien.svg',
            sizeClass: 'h-[min(26dvh,128px)]',
            soundType: 'pop',
          },
          {
            id: 'tao',
            label: 'Quả táo',
            imagePath: '/assets/items/qua-tao.png',
            sizeClass: 'h-[min(20dvh,96px)]',
            soundType: 'voice',
            soundKey: 'items/qua-tao',
          },
          {
            id: 'ong',
            label: 'Bạn Ong',
            imagePath: '/assets/items/con-ong.png',
            sizeClass: 'h-[min(22dvh,106px)]',
            soundType: 'voice',
            soundKey: 'items/con-ong',
          },
        ],
      },
      {
        id: 'ant-p3',
        voiceKey: 'stories/ant_3',
        subtitle:
          'Rồi trời đổ mưa và gió lạnh kéo đến, nhưng tổ của chú Kiến đã đầy ắp thức ăn thơm ngon!',
        skyClass: 'from-sky-200 via-slate-200 to-cyan-100',
        groundClass: 'bg-amber-200/75',
        topDecorImage: '/assets/items/troi-mua.png',
        actors: [
          {
            id: 'nha',
            label: 'Ngôi nhà tổ Kiến',
            imagePath: '/assets/items/ngoi-nha.png',
            sizeClass: 'h-[min(26dvh,128px)]',
            soundType: 'voice',
            soundKey: 'items/ngoi-nha',
          },
          {
            id: 'kien',
            label: 'Chú Kiến',
            imagePath: '/assets/stories/con-kien.svg',
            sizeClass: 'h-[min(24dvh,118px)]',
            soundType: 'pop',
          },
        ],
      },
      {
        id: 'ant-p4',
        voiceKey: 'stories/ant_4',
        subtitle:
          'Nhờ chăm chỉ mỗi ngày không bỏ cuộc, chú Kiến có mùa đông thật ấm áp và đủ đầy!',
        skyClass: 'from-amber-100 via-orange-100 to-yellow-50',
        groundClass: 'bg-emerald-200/80',
        topDecorImage: '/assets/items/ngoi-sao.png',
        actors: [
          {
            id: 'kien',
            label: 'Chú Kiến',
            imagePath: '/assets/stories/con-kien.svg',
            sizeClass: 'h-[min(28dvh,136px)]',
            soundType: 'voice',
            soundKey: 'praises/praise-05',
          },
          {
            id: 'banhmi',
            label: 'Bánh mì',
            imagePath: '/assets/items/banh-mi.png',
            sizeClass: 'h-[min(21dvh,100px)]',
            soundType: 'voice',
            soundKey: 'items/banh-mi',
          },
        ],
      },
    ],
  },
];
