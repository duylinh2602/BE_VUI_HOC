#!/usr/bin/env python3
"""
Generate 100% offline Vietnamese preschool voiceover MP3 files using edge-tts
(vi-VN-HoaiMyNeural, rate -12%, pitch +3Hz) into public/assets/audio/vi/
and emit src/data/audioManifest.ts.
"""

from __future__ import annotations

import asyncio
import re
import sys
from dataclasses import dataclass
from pathlib import Path

import edge_tts

ROOT_DIR = Path(__file__).resolve().parent.parent
VI_AUDIO_DIR = ROOT_DIR / "public" / "assets" / "audio" / "vi"
SFX_AUDIO_DIR = ROOT_DIR / "public" / "assets" / "audio" / "sfx"
ASSET_MANIFEST_PATH = ROOT_DIR / "src" / "data" / "assetManifest.ts"
AUDIO_MANIFEST_PATH = ROOT_DIR / "src" / "data" / "audioManifest.ts"

VOICE_NAME = "vi-VN-HoaiMyNeural"
VOICE_RATE = "-12%"
VOICE_PITCH = "+3Hz"
MIN_BYTES = 1024
MAX_RETRIES = 3
CONCURRENCY = 1
REQUEST_DELAY_SEC = 0.5
TTS_TIMEOUT_SEC = 25.0


@dataclass(frozen=True)
class VoiceEntry:
    key: str       # e.g. "letters/a"
    category: str  # letters | numbers | items | colors_shapes | praises | prompts | lifeskills | stories
    text: str      # spoken Vietnamese text
    rel_path: Path # relative to VI_AUDIO_DIR
    rate: str = VOICE_RATE
    pitch: str = VOICE_PITCH


# 29 Vietnamese preschool alphabet letters (phonetic pronunciation + example)
LETTERS: tuple[tuple[str, str, str], ...] = (
    ("a", "Chữ a", "Chữ a, quả táo"),
    ("aw", "Chữ á", "Chữ á, mặt trăng"),
    ("aa", "Chữ ớ", "Chữ ớ, con gấu"),
    ("b", "Chữ bờ", "Chữ bờ, con bò"),
    ("c", "Chữ cờ", "Chữ cờ, con cá"),
    ("d", "Chữ dờ", "Chữ dờ, quả dâu"),
    ("dd", "Chữ đờ", "Chữ đờ, đồng hồ"),
    ("e", "Chữ e", "Chữ e, em bé"),
    ("ee", "Chữ ê", "Chữ ê, con ếch"),
    ("g", "Chữ gờ", "Chữ gờ, con gà"),
    ("h", "Chữ hờ", "Chữ hờ, bông hoa"),
    ("i", "Chữ i", "Chữ i, con chim"),
    ("k", "Chữ ca", "Chữ ca, que kem"),
    ("l", "Chữ lờ", "Chữ lờ, con lợn"),
    ("m", "Chữ mờ", "Chữ mờ, con mèo"),
    ("n", "Chữ nờ", "Chữ nờ, ngôi nhà"),
    ("o", "Chữ o", "Chữ o, con ong"),
    ("oo", "Chữ ô", "Chữ ô, ô tô"),
    ("ow", "Chữ ơ", "Chữ ơ, cái nơ"),
    ("p", "Chữ pờ", "Chữ pờ, đèn pin"),
    ("q", "Chữ cu", "Chữ cu, hộp quà"),
    ("r", "Chữ rờ", "Chữ rờ, con rùa"),
    ("s", "Chữ sờ", "Chữ sờ, ngôi sao"),
    ("t", "Chữ tờ", "Chữ tờ, quả táo"),
    ("u", "Chữ u", "Chữ u, quả đu đủ"),
    ("uw", "Chữ ư", "Chữ ư, sư tử"),
    ("v", "Chữ vờ", "Chữ vờ, con voi"),
    ("x", "Chữ xờ", "Chữ xờ, xe đạp"),
    ("y", "Chữ i dài", "Chữ i dài, y tá"),
)

NUMBERS_VI: tuple[str, ...] = (
    "không",
    "một",
    "hai",
    "ba",
    "bốn",
    "năm",
    "sáu",
    "bảy",
    "tám",
    "chín",
    "mười",
    "mười một",
    "mười hai",
    "mười ba",
    "mười bốn",
    "mười lăm",
    "mười sáu",
    "mười bảy",
    "mười tám",
    "mười chín",
    "hai mươi",
)

COLORS_SHAPES: tuple[tuple[str, str], ...] = (
    # 8 basic colors
    ("mau-do", "Màu đỏ"),
    ("mau-xanh-duong", "Màu xanh dương"),
    ("mau-xanh-la", "Màu xanh lá"),
    ("mau-vang", "Màu vàng"),
    ("mau-cam", "Màu cam"),
    ("mau-tim", "Màu tím"),
    ("mau-hong", "Màu hồng"),
    ("mau-trang", "Màu trắng"),
    # 6 basic shapes
    ("hinh-tron", "Hình tròn"),
    ("hinh-vuong", "Hình vuông"),
    ("hinh-tam-giac", "Hình tam giác"),
    ("hinh-chu-nhat", "Hình chữ nhật"),
    ("hinh-ngoi-sao", "Hình ngôi sao"),
    ("hinh-trai-tim", "Hình trái tim"),
)

PRAISES: tuple[tuple[str, str], ...] = (
    ("praise-01", "Giỏi quá con ơi!"),
    ("praise-02", "Tuyệt vời quá!"),
    ("praise-03", "Bé làm đúng rồi!"),
    ("praise-04", "Hoan hô bé yêu!"),
    ("praise-05", "Con thông minh lắm!"),
    ("praise-06", "Xuất sắc luôn nè!"),
    ("praise-07", "Bé giỏi hết sảy!"),
    ("praise-08", "Đúng rồi, thưởng cho bé một ngôi sao nhé!"),
    ("praise-09", "Con làm tốt lắm!"),
    ("praise-10", "Chính xác rồi, bé ngoan quá!"),
)

PROMPTS: tuple[tuple[str, str], ...] = (
    ("tim_chu", "Con hãy tìm chữ"),
    ("dem_ban", "Cùng đếm xem có mấy bạn nhé!"),
    ("chon_hinh_bong", "Con hãy chọn hình giống bóng nào!"),
    ("thu_lai", "Cố lên, con thử lại nhé!"),
    ("nghi_mat", "Đã đến giờ nghỉ mắt rồi, gấu con đi ngủ đây!"),
    ("chao_be", "Chào bé yêu! Hôm nay chúng mình cùng vui học nhé!"),
    ("chon_mau", "Con hãy chọn màu sắc thật đẹp nhé!"),
    ("nghe_va_chon", "Con hãy nghe và chọn hình đúng nhé!"),
    ("tim_cap", "Con hãy lật thẻ và tìm hai hình giống nhau nhé!"),
    ("tim_khac_biet", "Hình nào khác với các hình còn lại nhỉ?"),
)

INSTRUCTIONS: tuple[tuple[str, str], ...] = (
    ("home_welcome", "Chào bé yêu! Hôm nay con muốn chơi trò gì nào?"),
    ("alphabet_explore", "Bé hãy chạm vào từng chữ cái để nghe đọc nhé!"),
    ("alphabet_quiz", "Bé hãy nghe và tìm đúng chữ"),
    ("alphabet_trace_prefix", "Bé hãy di ngón tay theo đường chấm bi để tô chữ"),
    ("math_count", "Bé hãy chạm vào từng hình để đếm, rồi chọn số đúng ở bên dưới nhé!"),
    ("math_more", "Con nhìn xem, bên nào có nhiều hơn nào?"),
    ("math_less", "Con nhìn xem, bên nào có ít hơn nào?"),
    ("math_bigger", "Bạn nào to hơn, con chọn giúp gấu con nhé!"),
    ("math_smaller", "Bạn nào nhỏ hơn, con chọn giúp gấu con nhé!"),
    ("math_add", "Cùng cộng xem có tất cả mấy hình nhé!"),
    ("math_sub", "Nếu bớt đi thì còn lại mấy hình nhỉ?"),
    ("memory_match", "Bé hãy lật hai thẻ giống nhau nhé!"),
    ("memory_watch", "Bé hãy nhìn thật kỹ và ghi nhớ các hình trên màn hình nhé!"),
    ("memory_missing", "Ôi! Món nào vừa biến mất rồi? Bé chọn ở bên dưới nhé!"),
    ("logic_shadow", "Bé hãy kéo hình vào đúng chiếc bóng của nó nhé!"),
    ("logic_odd_one", "Trong bốn hình này, hình nào khác với các hình còn lại nhỉ?"),
    ("logic_pattern", "Con nhìn xem hình tiếp theo ở dấu hỏi chấm là hình gì nhé!"),
    ("coloring_guide", "Bé hãy chọn màu rồi chạm vào tranh để tô thật đẹp nhé!"),
    ("music_xylophone", "Bé hãy chạm vào các phím đàn cầu vồng để chơi nhạc nhé!"),
    ("music_animals", "Bé hãy chạm vào các bạn động vật để nghe tiếng vui nhộn nhé!"),
    ("music_follow", "Bé hãy bấm theo phím đàn đang phát sáng nhé!"),
    ("alphabet_initial", "Bé hãy nhìn hình và chọn chữ cái bắt đầu đúng nhé!"),
    ("math_train", "Toa tàu nào bị thiếu số rồi? Bé hãy chọn số điền vào nhé!"),
    ("math_tall", "Bạn nào cao hơn, con chọn giúp gấu con nhé!"),
    ("math_short", "Bạn nào thấp hơn, con chọn giúp gấu con nhé!"),
    ("math_long", "Đồ vật nào dài hơn nào? Bé chọn nhé!"),
    ("math_short_len", "Đồ vật nào ngắn hơn nào? Bé chọn nhé!"),
    ("memory_simon", "Bé hãy nhìn đèn nhạc phát sáng rồi bấm lại đúng thứ tự nhé!"),
    ("logic_pairs", "Hai hình nào đi cùng nhau nhỉ? Bé hãy chạm để ghép cặp nhé!"),
    ("logic_size_order", "Bé hãy sắp xếp từ nhỏ nhất đến to nhất nhé!"),
    ("logic_jigsaw", "Bé hãy chạm chọn từng mảnh ghép để hoàn thành bức tranh nhé!"),
)

PAIRS: tuple[tuple[str, str], ...] = (
    ("rain_umbrella", "Trời mưa thì mình cần chiếc ô nhé!"),
    ("bee_flower", "Bạn ong đi hút mật hoa thật ngọt ngào!"),
    ("brush_cup", "Đánh răng sạch sẽ với bàn chải và chiếc cốc nào!"),
    ("rabbit_carrot", "Bạn thỏ thích ăn củ cà rốt giòn tan!"),
    ("foot_shoe", "Bàn chân xinh đi đôi giày thật đẹp!"),
    ("baby_bottle", "Em bé gấu uống bình sữa thật ngon lành!"),
)

ANIMAL_SOUNDS: tuple[tuple[str, str], ...] = (
    ("sound_cat", "Mèo con kêu meo meo!"),
    ("sound_dog", "Chó con sủa gâu gâu!"),
    ("sound_duck", "Vịt con kêu cạp cạp!"),
    ("sound_rooster", "Gà trống gáy ò ó o!"),
    ("sound_frog", "Ếch con kêu ộp ộp!"),
    ("sound_cow", "Bò sữa kêu ùm bò!"),
    ("sound_pig", "Heo con kêu ụt ịt!"),
    ("sound_elephant", "Voi con thổi vòi pí po!"),
)

LIFESKILLS: tuple[tuple[str, str], ...] = (
    # Level 1 (1 Sao)
    ("ls_01_q", "Trời đang mưa to rồi, bé chọn đồ gì để đi ra ngoài không bị ướt nhỉ?"),
    ("ls_01_ok", "Giỏi quá con ơi! Trời mưa to, bé nhớ mang chiếc ô để không bị ướt nhé!"),
    ("ls_01_err", "Chưa đúng rồi, trời mưa thì mình cần đồ che mưa con nhé!"),
    ("ls_02_q", "Trời nắng chói chang quá, bé chọn gì để đội che nắng nào?"),
    ("ls_02_ok", "Đúng rồi! Đội chiếc mũ giúp che nắng và bảo vệ đầu cho bé thật tốt!"),
    ("ls_02_err", "Con thử lại nhé! Trời nắng to mình cần đồ đội trên đầu để che nắng đấy!"),
    ("ls_03_q", "Trời mùa đông lạnh buốt rồi, bé mặc gì để giữ ấm cơ thể nhỉ?"),
    ("ls_03_ok", "Tuyệt vời! Mặc chiếc áo khoác ấm áp giúp bé luôn khỏe mạnh trong mùa đông!"),
    ("ls_03_err", "Ôi lạnh quá! Con chọn trang phục dày ấm để mặc vào mùa đông nhé!"),
    ("ls_04_q", "Đến giờ đi ngủ buổi tối rồi, bé nằm ở đâu để ngủ thật ngon giấc?"),
    ("ls_04_ok", "Chính xác! Nằm trên chiếc giường êm ái giúp bé ngủ thật ngon và mau lớn!"),
    ("ls_04_err", "Chưa phải đồ này đâu, buổi tối mình nằm lên đâu để ngủ nhỉ?"),
    ("ls_05_q", "Buổi sáng thức dậy, bé dùng đồ vật nào để đánh răng cho trắng sạch nhé?"),
    ("ls_05_ok", "Hoan hô! Đánh răng bằng bàn chải mỗi sáng tối giúp răng bé luôn trắng sạch!"),
    ("ls_05_err", "Con nhìn kỹ lại nha! Đồ vật nào giúp mình chải răng sạch bóng nhỉ?"),
    ("ls_06_q", "Trước khi ăn cơm, bé rửa tay cùng gì để đánh bay vi khuẩn nhỉ?"),
    ("ls_06_ok", "Bé ngoan quá! Rửa tay sạch sẽ bằng xà phòng trước khi ăn giúp bụng luôn khỏe!"),
    ("ls_06_err", "Chưa đúng rồi! Mình cần thứ có bọt thơm để rửa sạch tay trước khi ăn nhé!"),
    ("ls_07_q", "Khi thấy khát nước, bé dùng đồ vật nào để đựng nước uống thật ngon nhỉ?"),
    ("ls_07_ok", "Đúng rồi! Dùng chiếc cốc uống đủ nước mỗi ngày giúp cơ thể bé tràn đầy năng lượng!"),
    ("ls_07_err", "Cố lên con ơi! Mình chọn đồ dùng để rót nước vào uống khi khát nhé!"),
    ("ls_08_q", "Đến giờ ăn cơm và súp nóng hổi rồi, bé cầm gì để xúc ăn cho khéo nhé?"),
    ("ls_08_ok", "Tuyệt vời! Bé tự xúc cơm ăn bằng chiếc thìa thật gọn gàng và ngoan ngoãn!"),
    ("ls_08_err", "Ồ chưa đúng rồi! Mình dùng vật nào để xúc cơm và súp ăn cho dễ nhỉ?"),
    ("ls_09_q", "Bé muốn tô vẽ một bức tranh thật rực rỡ, bé chọn đồ dùng nào đây?"),
    ("ls_09_ok", "Chuẩn luôn! Dùng bút màu giúp bé vẽ nên những bức tranh thật sinh động!"),
    ("ls_09_err", "Con thử chọn lại nhé! Đồ vật nào có nhiều màu sắc để vẽ tranh nhỉ?"),
    ("ls_10_q", "Khi đi ra ngoài sân chơi, bé đi gì vào chân để bảo vệ đôi bàn chân nhé?"),
    ("ls_10_ok", "Giỏi lắm! Đi đôi giày vừa vặn giúp bảo vệ bàn chân bé luôn sạch và an toàn!"),
    ("ls_10_err", "Chưa đúng rồi con! Mình đi gì vào hai bàn chân khi ra ngoài đường nhỉ?"),
    # Level 2 (2 Sao)
    ("ls_11_q", "Đèn giao thông chuyển sang màu đỏ rồi! Bé và mọi người phải làm gì nhỉ?"),
    ("ls_11_ok", "Đúng rồi! Gặp đèn đỏ là phải dừng lại ngay bên vỉa hè để thật an toàn nhé!"),
    ("ls_11_err", "Nguy hiểm lắm con ơi! Khi đèn đỏ sáng lên thì mình tuyệt đối phải dừng lại nhé!"),
    ("ls_12_q", "Đèn xanh dành cho người đi bộ bật sáng rồi! Bây giờ bé được làm gì nào?"),
    ("ls_12_ok", "Hoan hô! Đèn xanh bật rồi, bé nắm tay người lớn đi qua đường trên vạch kẻ nhé!"),
    ("ls_12_err", "Con nhìn đèn màu xanh kìa! Mình cùng người lớn đi qua đường an toàn nhé!"),
    ("ls_13_q", "Khi ngồi trên xe máy đi cùng bố mẹ, bé cần đội gì để bảo vệ đầu thật an toàn?"),
    ("ls_13_ok", "Xuất sắc! Luôn đội mũ bảo hiểm cài quai chắc chắn khi ngồi xe máy con nhé!"),
    ("ls_13_err", "Chưa đúng rồi! Thứ gì cứng cáp đội lên đầu bảo vệ bé khi đi xe máy nhỉ?"),
    ("ls_14_q", "Ăn quả chuối ngon xong rồi, vỏ chuối bé phải bỏ vào đâu cho sạch sẽ nhỉ?"),
    ("ls_14_ok", "Bé ngoan quá! Bỏ vỏ rác vào thùng rác giúp nhà cửa và đường phố luôn sạch đẹp!"),
    ("ls_14_err", "Ôi không để rác bừa bãi đâu nhé! Mình bỏ vỏ rác vào đâu cho sạch nhỉ?"),
    ("ls_15_q", "Bé chơi đồ chơi xong rồi, mình cất quả bóng vào đâu cho căn phòng thật gọn gàng?"),
    ("ls_15_ok", "Giỏi quá con ơi! Chơi xong tự giác cất đồ chơi gọn vào giỏ là thói quen rất tốt!"),
    ("ls_15_err", "Đồ chơi vẫn dùng để chơi mà! Con chọn chỗ cất đồ chơi gọn gàng nhé!"),
    ("ls_16_q", "Buổi sáng trước khi đi học, bé chọn món nào thật giàu dinh dưỡng để mau lớn?"),
    ("ls_16_ok", "Tuyệt vời! Uống ly sữa thơm ngon vào buổi sáng giúp bé cao lớn và thông minh!"),
    ("ls_16_err", "Đồ ngọt nhiều sâu răng lắm con ơi! Mình chọn món lành mạnh giúp cao lớn nhé!"),
    ("ls_17_q", "Khi bất ngờ bị ho hoặc hắt xì hơi, bé dùng gì che miệng để giữ lịch sự nhé?"),
    ("ls_17_ok", "Bé lịch sự quá! Dùng khăn giấy che miệng khi ho hoặc hắt xì giúp bảo vệ bạn bè!"),
    ("ls_17_err", "Chưa đúng rồi! Khi hắt xì mình cần giấy mềm để che miệng thật lịch sự con nhé!"),
    ("ls_18_q", "Ngoài trời đã tối, có mặt trăng và ngôi sao rồi! Bé ngoan cần làm gì bây giờ?"),
    ("ls_18_ok", "Chuẩn luôn! Ban đêm trời tối, bé nhớ đi ngủ sớm đúng giờ để cơ thể nghỉ ngơi nhé!"),
    ("ls_18_err", "Trời tối muộn rồi không ra ngoài đá bóng hay đạp xe nữa đâu, bé chọn lại nhé!"),
    ("ls_19_q", "Ông mặt trời thức dậy tỏa nắng ấm rồi! Buổi sáng bé làm việc gì cho thật chăm ngoan?"),
    ("ls_19_ok", "Hoan hô! Buổi sáng bé thức dậy vui vẻ, chuẩn bị sách vở đi học cùng cô giáo và bạn bè!"),
    ("ls_19_err", "Trời sáng rực rỡ rồi mình không ngủ nướng nữa đâu, bé chọn việc buổi sáng nhé!"),
    ("ls_20_q", "Ôi! Cây hoa ngoài vườn đang bị khô héo rồi, bé làm gì để giúp cây tươi tốt lại nhỉ?"),
    ("ls_20_ok", "Con nhân hậu quá! Tưới nước cho cây mỗi ngày giúp hoa lá xanh tươi và nở rực rỡ!"),
    ("ls_20_err", "Cây đang khát nước lắm đó! Con chọn thứ giúp làm mát và nuôi sống cây nhé!"),
    # Level 3 (3 Sao)
    ("ls_21_q", "Nhìn thấy ổ cắm điện ở trên tường, bé phải làm gì để tránh bị điện giật nhé?"),
    ("ls_21_ok", "Rất giỏi! Ổ cắm điện rất nguy hiểm, bé tuyệt đối không chạm tay vào nhé!"),
    ("ls_21_err", "Nguy hiểm quá con ơi! Điện giật rất đau, mình tuyệt đối không được chạm hay chọc vào!"),
    ("ls_22_q", "Trên bếp đang có ngọn lửa và nồi nước nóng bốc khói, bé nhỏ phải làm gì nào?"),
    ("ls_22_ok", "Đúng rồi! Bếp lửa rất nóng dễ gây bỏng, bé hãy tránh xa không lại gần nhé!"),
    ("ls_22_err", "Ôi nóng lắm dễ bị bỏng đấy! Bé phải giữ khoảng cách an toàn, tránh xa bếp lửa nhé!"),
    ("ls_23_q", "Nếu chẳng may bị sốt cao hoặc đau bụng, bố mẹ đưa bé gặp ai để khám chữa bệnh?"),
    ("ls_23_ok", "Chính xác! Bác sĩ sẽ khám bệnh và giúp bé nhanh chóng khỏe mạnh trở lại!"),
    ("ls_23_err", "Con nghĩ lại xem nào! Ai là người mặc áo blouse trắng khám bệnh cho bé nhỉ?"),
    ("ls_24_q", "Khi thấy đám cháy có khói lửa bốc lên, ngoài việc chạy ra ngoài, ai sẽ đến dập lửa?"),
    ("ls_24_ok", "Tuyệt vời! Chú lính cứu hỏa rất dũng cảm, luôn lái xe cứu hỏa đến dập tắt đám cháy!"),
    ("ls_24_err", "Chưa đúng rồi! Chú nào đội mũ bảo hộ mặc đồ đỏ phun nước dập lửa giúp mọi người nhỉ?"),
    ("ls_25_q", "Thấy bạn nhỏ bị ngã đau và đang khóc buồn, bé sẽ làm gì để an ủi bạn nhé?"),
    ("ls_25_ok", "Bé thật tốt bụng! Ôm an ủi và quan tâm giúp bạn hết buồn và thêm vui vẻ!"),
    ("ls_25_err", "Khi bạn đang buồn mình không làm bạn buồn hơn nhé! Con chọn hành động yêu thương nào!"),
    ("ls_26_q", "Khi được ông bà hay người lớn tặng hộp quà đẹp, bé ngoan làm gì để tỏ lòng biết ơn?"),
    ("ls_26_ok", "Hoan hô bé lễ phép! Khi nhận quà từ người lớn, bé luôn khoanh tay nói lời cảm ơn nhé!"),
    ("ls_26_err", "Nhận quà phải lễ phép chứ con! Mình chắp tay khoanh tay nói lời gì thật ngoan nhỉ?"),
    ("ls_27_q", "Trong ba bạn nhỏ dưới đây, bạn động vật nào bơi lội và sống ở dưới nước nhỉ?"),
    ("ls_27_ok", "Thông minh lắm! Bạn cá có vây bơi lội tung tăng dưới làn nước mát xanh!"),
    ("ls_27_err", "Bạn này sống trên cạn hoặc bay trên trời đấy! Bé tìm bạn biết bơi dưới nước nhé!"),
    ("ls_28_q", "Trong các phương tiện sau, phương tiện nào bay cao tít trên bầu trời qua những đám mây?"),
    ("ls_28_ok", "Chính xác! Chiếc máy bay có đôi cánh lớn bay vút lên bầu trời xanh thật kỳ diệu!"),
    ("ls_28_err", "Phương tiện này chạy trên đường bộ hoặc dưới nước mất rồi! Bé tìm cái biết bay nhé!"),
    ("ls_29_q", "Trong giờ thủ công, đồ vật nào dùng để cắt giấy và bé nhớ dùng cẩn thận cùng người lớn nhé?"),
    ("ls_29_ok", "Đúng rồi! Chiếc kéo dùng để cắt giấy thủ công, bé nhớ dùng thật cẩn thận khi có người lớn bên cạnh!"),
    ("ls_29_err", "Vật này dùng để viết hoặc xúc ăn rồi! Đồ vật nào có hai lưỡi để cắt giấy nhỉ?"),
    ("ls_30_q", "Bạn động vật hiền lành nào sống ở nông trại cho chúng ta những ly sữa thơm ngon mỗi ngày?"),
    ("ls_30_ok", "Giỏi hết sảy! Bạn bò sữa cho chúng ta nguồn sữa tươi bổ dưỡng giúp bé khỏe mạnh!"),
    ("ls_30_err", "Thử lại nha con! Bạn vật nào có đốm đen trắng kêu ùm bò và cho sữa thơm ngon nhỉ?"),
)

STORIES_VI: tuple[tuple[str, str], ...] = (
    ("bear_1", "Buổi sáng đẹp trời, Gấu Con có chiếc ô tô đỏ rất đẹp và một quả bóng tròn xinh."),
    ("bear_2", "Bạn Thỏ Trắng ghé sang nhà chơi, nhìn chiếc ô tô đỏ mà mắt sáng long lanh thích thú."),
    ("bear_3", "Gấu Con mỉm cười thân thiện, mời bạn Thỏ cùng lái ô tô và chuyền quả bóng cho nhau."),
    ("bear_4", "Hai bạn chơi chung thật là vui! Biết chia sẻ với bạn làm tình bạn thêm gắn bó."),
    ("rabbit_1", "Ông mặt trời đi ngủ, vầng trăng sáng lên rồi! Thỏ Con vừa ăn một miếng bánh kem thật ngọt."),
    ("rabbit_2", "Thỏ Mẹ nhắc nhẹ: Thỏ Con ơi, trước khi đi ngủ mình nhớ đánh răng cho khỏi bị sâu răng nhé!"),
    ("rabbit_3", "Thỏ Con cầm bàn chải chải răng thật kỹ từ trên xuống dưới, rồi súc miệng với chiếc cốc nước mát."),
    ("rabbit_4", "Hàm răng trắng tinh thơm tho quá! Thỏ Con leo lên chiếc giường êm ái và ngủ thật ngon giấc."),
    ("duck_1", "Sáng sớm nắng vàng, Vịt Con theo mẹ đi chợ. Trên đường có rất nhiều chiếc ô tô đang chạy."),
    ("duck_2", "Đến ngã tư, đèn đỏ bật sáng rồi! Vịt Con ngoan ngoãn nắm tay mẹ đứng lại chờ bên lề đường."),
    ("duck_3", "Đèn xanh bật lên rồi! Vịt Con cùng mẹ bước thật ngay ngắn qua đường trên vạch kẻ trắng."),
    ("duck_4", "Qua đường an toàn thật dễ dàng! Vịt Con nghe lời mẹ nên đi đâu cũng luôn an toàn và vui vẻ."),
    ("ant_1", "Dưới ánh nắng ấm áp, chú Kiến nhỏ cần mẫn tìm từng mẩu bánh mì mang về cất trong tổ."),
    ("ant_2", "Bạn Ong bay ngang qua thấy chú Kiến vác quả táo to, liền khen chú Kiến thật chăm chỉ."),
    ("ant_3", "Rồi trời đổ mưa và gió lạnh kéo đến, nhưng tổ của chú Kiến đã đầy ắp thức ăn thơm ngon!"),
    ("ant_4", "Nhờ chăm chỉ mỗi ngày không bỏ cuộc, chú Kiến có mùa đông thật ấm áp và đủ đầy!"),
)


def parse_items_from_asset_manifest() -> list[tuple[str, str]]:
    if not ASSET_MANIFEST_PATH.is_file():
        return []
    text = ASSET_MANIFEST_PATH.read_text(encoding="utf-8")
    pattern = re.compile(
        r"id:\s*'([^']+)',\s*\n\s*word:\s*'([^']+)',\s*\n\s*category:\s*'([^']+)'",
        re.MULTILINE,
    )
    results: list[tuple[str, str]] = []
    for item_id, word, category in pattern.findall(text):
        # Skip non-vocabulary placeholders and scenario-only action icons
        if item_id.startswith("custom_") or category in ("custom", "lifeskills"):
            continue
        results.append((item_id, word.lower()))
    return results


def build_voice_entries() -> list[VoiceEntry]:
    entries: list[VoiceEntry] = []

    for slug, base_text, ex_text in LETTERS:
        entries.append(
            VoiceEntry(
                key=f"letters/{slug}",
                category="letters",
                text=base_text,
                rel_path=Path("letters") / f"{slug}.mp3",
            )
        )
        entries.append(
            VoiceEntry(
                key=f"letters/{slug}_ex",
                category="letters",
                text=ex_text,
                rel_path=Path("letters") / f"{slug}_ex.mp3",
            )
        )

    for idx, word in enumerate(NUMBERS_VI):
        entries.append(
            VoiceEntry(
                key=f"numbers/{idx}",
                category="numbers",
                text=word,
                rel_path=Path("numbers") / f"{idx}.mp3",
            )
        )

    for item_id, spoken in parse_items_from_asset_manifest():
        entries.append(
            VoiceEntry(
                key=f"items/{item_id}",
                category="items",
                text=spoken,
                rel_path=Path("items") / f"{item_id}.mp3",
            )
        )

    for slug, spoken in COLORS_SHAPES:
        entries.append(
            VoiceEntry(
                key=f"colors_shapes/{slug}",
                category="colors_shapes",
                text=spoken,
                rel_path=Path("colors_shapes") / f"{slug}.mp3",
            )
        )

    for slug, spoken in PRAISES:
        entries.append(
            VoiceEntry(
                key=f"praises/{slug}",
                category="praises",
                text=spoken,
                rel_path=Path("praises") / f"{slug}.mp3",
            )
        )

    for slug, spoken in PROMPTS:
        entries.append(
            VoiceEntry(
                key=f"prompts/{slug}",
                category="prompts",
                text=spoken,
                rel_path=Path("prompts") / f"{slug}.mp3",
            )
        )

    for slug, spoken in INSTRUCTIONS:
        entries.append(
            VoiceEntry(
                key=f"instructions/{slug}",
                category="instructions",
                text=spoken,
                rel_path=Path("instructions") / f"{slug}.mp3",
            )
        )

    for slug, spoken in PAIRS:
        entries.append(
            VoiceEntry(
                key=f"pairs/{slug}",
                category="pairs",
                text=spoken,
                rel_path=Path("pairs") / f"{slug}.mp3",
            )
        )

    for slug, spoken in ANIMAL_SOUNDS:
        entries.append(
            VoiceEntry(
                key=f"animals/{slug}",
                category="animals",
                text=spoken,
                rel_path=Path("animals") / f"{slug}.mp3",
            )
        )

    for slug, spoken in LIFESKILLS:
        entries.append(
            VoiceEntry(
                key=f"lifeskills/{slug}",
                category="lifeskills",
                text=spoken,
                rel_path=Path("lifeskills") / f"{slug}.mp3",
            )
        )

    for slug, spoken in STORIES_VI:
        entries.append(
            VoiceEntry(
                key=f"stories/{slug}",
                category="stories",
                text=spoken,
                rel_path=Path("stories") / f"{slug}.mp3",
                rate="-15%",
                pitch="+4Hz",
            )
        )

    return entries


async def synthesize_one(
    sem: asyncio.Semaphore,
    entry: VoiceEntry,
    index: int,
    total: int,
) -> tuple[VoiceEntry, bool, str]:
    out_path = VI_AUDIO_DIR / entry.rel_path
    out_path.parent.mkdir(parents=True, exist_ok=True)

    # Resume mode: skip valid existing MP3 > 1KB
    if out_path.is_file() and out_path.stat().st_size > MIN_BYTES:
        return entry, True, "cached"

    async with sem:
        for attempt in range(1, MAX_RETRIES + 1):
            tmp_path = out_path.with_suffix(".tmp.mp3")
            try:
                communicate = edge_tts.Communicate(
                    entry.text,
                    VOICE_NAME,
                    rate=entry.rate,
                    pitch=entry.pitch,
                )
                await asyncio.wait_for(communicate.save(str(tmp_path)), timeout=TTS_TIMEOUT_SEC)
                if tmp_path.is_file() and tmp_path.stat().st_size > MIN_BYTES:
                    tmp_path.replace(out_path)
                    await asyncio.sleep(REQUEST_DELAY_SEC)
                    print(
                        f"[{index:03d}/{total}] OK   {entry.key:<28} "
                        f"({out_path.stat().st_size / 1024:4.1f} KB) <- {entry.text}",
                        flush=True,
                    )
                    return entry, True, "generated"
                tmp_path.unlink(missing_ok=True)
                raise RuntimeError("Generated file was empty or smaller than 1KB")
            except Exception as exc:
                tmp_path.unlink(missing_ok=True)
                if attempt == MAX_RETRIES:
                    print(
                        f"[{index:03d}/{total}] FAIL {entry.key:<28} - {type(exc).__name__}: {exc}",
                        flush=True,
                    )
                    return entry, False, f"{type(exc).__name__}: {exc}"
                await asyncio.sleep(0.8 * (2 ** (attempt - 1)))

    return entry, False, "unknown"


def write_audio_manifest(entries: list[VoiceEntry]) -> tuple[int, int]:
    voice_lines: list[str] = []
    voice_count = 0
    for entry in entries:
        disk_path = VI_AUDIO_DIR / entry.rel_path
        if not (disk_path.is_file() and disk_path.stat().st_size > MIN_BYTES):
            continue
        url_path = f"/assets/audio/vi/{entry.rel_path.as_posix()}"
        safe_text = entry.text.replace("'", "\\'")
        voice_lines.append(
            f"  '{entry.key}': {{\n"
            f"    key: '{entry.key}',\n"
            f"    channel: 'voice',\n"
            f"    src: '{url_path}',\n"
            f"    text: '{safe_text}',\n"
            f"  }},"
        )
        voice_count += 1

    sfx_lines: list[str] = []
    sfx_count = 0
    for sfx_file in sorted(SFX_AUDIO_DIR.glob("*.mp3")):
        if sfx_file.stat().st_size <= MIN_BYTES:
            continue
        key = f"sfx/{sfx_file.stem}"
        sfx_lines.append(
            f"  '{key}': {{\n"
            f"    key: '{key}',\n"
            f"    channel: 'sfx',\n"
            f"    src: '/assets/audio/sfx/{sfx_file.name}',\n"
            f"  }},"
        )
        sfx_count += 1

    content = (
        "/**\n"
        " * Auto-generated offline audio manifest for /assets/audio/.\n"
        " * Generated by scripts/generate_voices.py\n"
        " */\n\n"
        "export interface AudioManifestEntry {\n"
        "  key: string;\n"
        "  channel: 'voice' | 'sfx';\n"
        "  src: string;\n"
        "  text?: string;\n"
        "}\n\n"
        "export const VOICE_MANIFEST: Record<string, AudioManifestEntry> = {\n"
        + "\n".join(voice_lines)
        + "\n};\n\n"
        "export const SFX_MANIFEST: Record<string, AudioManifestEntry> = {\n"
        + "\n".join(sfx_lines)
        + "\n};\n\n"
        "export const AUDIO_MANIFEST: Record<string, AudioManifestEntry> = {\n"
        "  ...VOICE_MANIFEST,\n"
        "  ...SFX_MANIFEST,\n"
        "};\n"
    )
    AUDIO_MANIFEST_PATH.write_text(content, encoding="utf-8")
    return voice_count, sfx_count


def folder_size_bytes(path: Path) -> int:
    return sum(f.stat().st_size for f in path.rglob("*") if f.is_file())


async def async_main() -> int:
    entries = build_voice_entries()
    total = len(entries)
    sem = asyncio.Semaphore(CONCURRENCY)

    print(
        f"Generating {total} Vietnamese MP3 voice clips with {VOICE_NAME} "
        f"(rate={VOICE_RATE}, pitch={VOICE_PITCH})..."
    )
    tasks = [
        synthesize_one(sem, entry, idx, total)
        for idx, entry in enumerate(entries, start=1)
    ]
    results = await asyncio.gather(*tasks)

    ok_count = sum(1 for _, ok, _ in results if ok)
    cached_count = sum(1 for _, ok, status in results if ok and status == "cached")
    generated_count = sum(1 for _, ok, status in results if ok and status == "generated")
    failures = [(e, msg) for e, ok, msg in results if not ok]

    voice_manifest_count, sfx_manifest_count = write_audio_manifest(entries)
    audio_root = ROOT_DIR / "public" / "assets" / "audio"
    total_audio_mb = folder_size_bytes(audio_root) / (1024 * 1024)
    zero_byte_files = [
        f for f in audio_root.rglob("*.mp3") if f.stat().st_size <= MIN_BYTES
    ]

    print("\n=== VOICE GENERATION SUMMARY ===")
    print(f"Total target voices  : {total}")
    print(f"Valid MP3 total      : {ok_count} (generated: {generated_count}, cached: {cached_count})")
    print(f"Failed               : {len(failures)}")
    print(f"Manifest entries     : {voice_manifest_count} voice + {sfx_manifest_count} sfx -> {AUDIO_MANIFEST_PATH}")
    print(f"Total audio size     : {total_audio_mb:.2f} MB (target < 25.00 MB)")
    print(f"Zero/corrupt MP3s    : {len(zero_byte_files)}")

    if failures or zero_byte_files:
        for e, msg in failures:
            print(f"  FAIL {e.key}: {msg}")
        for z in zero_byte_files:
            print(f"  INVALID {z}: {z.stat().st_size} bytes")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(asyncio.run(async_main()))
