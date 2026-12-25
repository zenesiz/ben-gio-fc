import type { Cmd, MoveId, RingCmd } from '../data/squads.ts';
import type { GagId } from '../sim/match/state.ts';

/** Câu "khịa" nói ra trước khi vào pha. Nội dung câu ứng với một lệnh, còn thật hay xạo thì tùy tính người nói. */
export const TELL: Record<Exclude<Cmd, 'move'>, string[]> = {
  slide: ['Tao xoạc cái là mày bay ra biển!', 'Hôm nay tao uống hai hộp sữa rồi nha!', 'Tránh ra không tao ủi à!', 'Quần tao mới, nhưng vẫn xoạc!', 'Cỏ trơn vầy, trượt là sướng nhất!'],
  clamp: ['Khép chân lại rồi, khỏi xỏ nha!', 'Má tao dặn: đứng phải khép chân.', 'Hai đầu gối tao thân nhau lắm!', 'Kẹp chặt hơn bánh mì kẹp thịt!', 'Đường hầm hôm nay đóng cửa.'],
  stand: ['Tao là cột điện. Cột điện không nhúc nhích.', 'Đứng đây hóng gió, mày làm gì tao?', 'Có giỏi thì hất qua cái trán này!', 'Mỏi chân quá, đứng yên cho khỏe.', 'Tao đứng tấn từ hồi mẫu giáo rồi!'],
  dribble: ['Nhìn chân tao nè, hoa mắt chưa?', 'Tao lách qua mày như lách quán nước!', 'Bên trái… à bên phải… à bên trái!', 'Chân tao mới tra dầu, dẻo lắm!'],
  meg: ['Ê, dây giày mày tuột kìa!', 'Chân mày dạng đẹp ghê, giữ nguyên nha!', 'Cho tao gửi trái bóng qua cửa hầm!', 'Đứng rộng thêm chút… đó, đẹp!'],
  flick: ['Nhìn kìa, máy bay!', 'Trời đẹp vầy, cho bóng ngắm mây!', 'Cúi xuống chút, bóng tao cần bay qua.', 'Đầu mày thấp hơn tao tưởng nha!'],
  power: ['Cú này rách lưới tao không đền nổi!', 'Né đi, chân tao không có mắt!', 'Tao ăn ba tô phở để dành cho cú này!'],
  chip: ['Bóng này tao thả nhẹ như thả diều.', 'Đừng vội ra, ngắm cầu vồng đã!', 'Nhẹ thôi, kẻo bóng nó đau.'],
  fake: ['Tao sút thiệt đó nha! Thiệt á!', 'Sút nè! Sút nè! Chuẩn bị chưa?', 'Thề, lần này sút thật!'],
  dive: ['Tao bay như chim hải âu!', 'Áo mới giặt cũng phải bay!', 'Góc nào tao cũng với tới!'],
  stay: ['Cứ sút đi, tao đứng ngắm.', 'Tao chưa vội, mày sút trước đi.', 'Đứng đây mát, khỏi chạy.'],
  rush: ['Khỏi sút, tao ra tận nơi lấy!', 'Đứng yên đó, tao tới liền!', 'Giao bóng tận tay, miễn phí ship!'],
  // Luân lưu và phạt đền: {} là mũi tên chỉ hướng, vẽ theo mắt của người đang nhìn màn hình
  left: ['Tao sút bên này nè {}', 'Góc này {} đang giảm giá!', 'Bóng tao có hẹn với cây cột {} rồi!', 'Nói nhỏ nghe: {}'], right: ['Tao sút bên này nè {}', 'Góc này {} đang giảm giá!', 'Bóng tao có hẹn với cây cột {} rồi!', 'Nói nhỏ nghe: {}'],
  mid: ['Tao sút ngay giữa bụng mày!', 'Đứng yên đó, tao gửi tận nơi!', 'Chính giữa. Khỏi bay mất công.'],
  gleft: ['Tao bay bên này nè {}', 'Tao trải chiếu sẵn bên này {} rồi!', 'Góc này {} tao thuộc làu!', 'Tay tao dài về phía {} lắm nha!'], gright: ['Tao bay bên này nè {}', 'Tao trải chiếu sẵn bên này {} rồi!', 'Góc này {} tao thuộc làu!', 'Tay tao dài về phía {} lắm nha!'],
  gmid: ['Tao đứng giữa, khỏi bay cho dơ áo!', 'Tao không nhúc nhích đâu nha!', 'Đứng đây ngắm mày sút thôi.'],
};

/** Người thua nói gì, theo đúng trò đang diễn. */
export const OUCH: Partial<Record<GagId, string[]>> = {
  bum: ['Ui da… cái mông của tao!', 'Ai để mặt đất ở đây vậy?', 'Tao ngồi nghỉ chút thôi!'],
  bounce: ['Húc nhầm cột điện rồi!', 'Bụng gì mà cứng dữ vậy!', 'Dội ngược luôn trời ơi!'],
  face: ['Cỏ… vị hơi mặn…', 'Tao đang kiểm tra mặt sân!', 'Mũi tao còn không?'],
  slip: ['Ai vứt vỏ chuối vậyyyy!', 'Bay… tao đang bay nè!'],
  spin: ['Sao tao thấy ba trái bóng?', 'Trời xoay hay tao xoay?', 'Cho tao xuống, chóng mặt quá!'],
  split: ['Ủa, bóng chui đâu rồi?', 'Nó… nó đi đường hầm!', 'Tao vừa thu phí chưa kịp!'],
  flip: ['Lộn vòng! Mấy điểm? Mấy điểm?', 'Trời ở dưới, đất ở trên hả?', 'Tiếp đất hơi sớm!'],
  bonk: ['CỐC!', 'Trán mày làm bằng gì vậy?', 'Ui… sao đầy trời luôn!'],
  dream: ['Qua được ba đứa rồi! Bốn đứa! …Ủa?', 'Ngon quá, trống trơn! …Bóng đâu?', 'Tao lừa hay quá mà… ủa?'],
  slide: ['Thắng gấp! Thắng gấpppp!', 'Ai đó chặn tao lại vớiiii!'],
  read: ['"Gửi bạn hàng xóm…" ủa của ai?', 'Chữ đẹp ghê. Đọc lại lần nữa.'],
  sleep: ['Zzz… năm phút nữa thôi má…'],
  tiptoe: ['Dạ con xin lỗi, con đi nhẹ…', 'Đừng méc cô nha!'],
  ticket: ['Vé… vé tao để đâu rồi?', 'Khoan, để tìm túi bên này!'],
  shiver: ['Ma! Ma giữa ban ngày!', 'Lạnh sống lưng luôn…'],
  row: ['Ơ kìa, cho tao qua sông với!', 'Hò dô ta… ủa tao làm gì vầy?'],
  bow: ['Dạ, em nộp bóng ạ!', 'Dạ em biết lỗi rồi thầy!'],
  pack: ['Bánh mì của tao! Không cho!', 'Hông! Còn có nửa ổ à!'],
  palm: ['Trời ơi là trời!', 'Tao nhắm mắt có một giây!'],
  sip: ['Trà ngon… ủa tao đang làm gì?'], cough: ['Khụ khụ khụ!'], pose: ['Chụp đẹp chưa?'], count: ['Nhớ một… nhớ một…'], blind: ['Chói! Chói quá!'], grope: ['Có ai ở đây không?'], sign: ['Tên tao mấy chữ ta…'], clap: ['Hay! Hay quá! …Ủa?'],
};

/** Người thắng tự khen. */
export const BRAG: Record<RingCmd, string[]> = {
  dribble: ['Cảm ơn đã nhường đường!', 'Xin lỗi nha, tao đang vội!', 'Quẹo cái là xong!'],
  meg: ['Cửa mở thì tao vô thôi!', 'Hầm này thoáng ghê!', 'Khỏi thu phí nha!'],
  flick: ['Máy bay hạ cánh an toàn!', 'Đầu mày làm chuẩn đo luôn!', 'Bay qua nóc nhà!'],
  slide: ['Dọn sân sạch bong!', 'Trượt chuẩn, mỗi tội xanh quần.', 'Bóng này tao giữ giùm!'],
  clamp: ['Kẹp dính! Như cua luôn!', 'Hầm đóng cửa, đã nói rồi!', 'Bắt được rồi nha!'],
  stand: ['Đã bảo là cột điện mà!', 'Đứng không cũng thắng, khỏe!', 'Đi đứng nhớ ngó trước ngó sau!'],
  power: [], chip: [], fake: [], dive: [], stay: [], rush: [],
};
export const LOOSE = ['Của tao!', 'Của tao chứ!', 'Bóng ai? Bóng ai?'];

/** Mỗi chiêu một màn đối đáp: câu hô của người tung chiêu, câu đáp của nạn nhân. */
export const MOVE_SAY: Record<MoveId, { call: string; say: string[]; back: string[] }> = {
  giochuong: { call: 'GIÓ CHƯỚNG!', say: ['Bà con giữ nón cho chặt nha!'], back: ['Bóng… quẹo giữa trời?!', 'Gió ở đâu ra vậy trời!'] },
  giaybay: { call: 'GIÀY BAY!', say: ['Ủa… giày tao đâu?'], back: ['Bắt được rồi! …Ủa, giày?', 'Sao bóng có dây cột?!'] },
  trongtruong: { call: 'TRỐNG TAN TRƯỜNG!', say: ['TÙNG! TÙNG! TÙNG! Tan học!'], back: ['Về thôi tụi bây!', 'Khoan, hôm nay chủ nhật mà!'] },
  cheodo: { call: 'CHÈO ĐÒ!', say: ['Qua sông năm nghìn, khỏi thối!'], back: ['Ơ… cho tao đi với!'] },
  vochuoi: { call: 'VỎ CHUỐI!', say: ['Ăn chuối không? Còn vỏ nè!'], back: ['Ai vứt rác bừa bãi vậyyyy!'] },
  bongma: { call: 'BÓNG MA GIỜ RA CHƠI!', say: ['…'], back: ['Ma! Ma giữa ban ngày!', 'Nó vừa đi xuyên qua tao!'] },
  thutay: { call: 'THƯ TAY!', say: ['Có thư cho bạn nè, ký nhận nha!'], back: ['Thư cho tao hả? Để coi…'] },
  noinhieu: { call: 'NÓI NHIỀU!', say: ['Hôm qua nhà tao cúp điện, con mèo nó…'], back: ['Zzz… hay… quá…'] },
  cuacuon: { call: 'CỬA CUỐN!', say: ['Quán nghỉ trưa! RẦM!'], back: ['Ui! Còn chưa mua gì mà!'] },
  xinmieng: { call: 'XIN MIẾNG!', say: ['Cho xin miếng bánh mì!'], back: ['Hông! Còn có nửa ổ!'] },
  dungluat: { call: 'ĐÚNG LUẬT!', say: ['Điều mười hai, khoản ba: nộp bóng!'], back: ['Dạ… dạ em nộp ạ.'] },
  giuco: { call: 'CẤM GIẪM CỎ!', say: ['Ai cho giẫm lên cỏ của tao!'], back: ['Dạ, con đi nhẹ thôi chú!'] },
  luoi: { call: 'LƯỚI ĐÁNH CÁ!', say: ['Lưới nhà tao bắt cả cá mập!'], back: ['Chơi vậy ai chơi lại!'] },
  soatve: { call: 'SOÁT VÉ!', say: ['Cho xem vé! Không vé thì xuống!'], back: ['Vé… khoan, tao có mua mà!'] },
  tausuot: { call: 'TÀU SUỐT!', say: ['Tàu suốt! Không dừng ga nào hết!'], back: ['Khoan! Tao muốn xuống ga này!'] },
  chuyentau: { call: 'CHUYỂN TÀU!', say: ['Mời hành khách đổi sang đường ray số ba!'], back: ['Ủa, số ba là bên nào?'] },
  trechuyen: { call: 'TRỄ CHUYẾN!', say: ['Bóng sẽ tới trễ mười lăm phút. Xin cảm ơn.'], back: ['Nó… nó chưa tới nữa hả?'] },
  daumay: { call: 'ĐẦU MÁY!', say: ['TU TU! Xình xịch, xình xịch!'], back: ['Ai cho tàu chạy vô sân!'] },
  barie: { call: 'HẠ BARIE!', say: ['Keng keng keng! Tàu sắp qua, cấm vượt!'], back: ['Lại kẹt tàu nữa trời!'] },
  moitra: { call: 'MỜI TRÀ!', say: ['Mời bạn chén trà cho đỡ mệt ạ.'], back: ['Trà thơm ghê… ủa bóng đâu?', 'Uống xong mới nhớ ra đang đá banh!'] },
  haiche: { call: 'HÁI CHÈ!', say: ['Một tôm hai lá… một trái bóng ạ.'], back: ['Nó hái luôn trái bóng của tao!', 'Ủa, nãy còn dưới chân mà?'] },
  suongsom: { call: 'SƯƠNG SỚM!', say: ['Bạn đi cẩn thận, sương dày lắm ạ.'], back: ['Ai đó? Có ai ở đây không?', 'Tao thấy… tao không thấy gì hết!'] },
  rottra: { call: 'RÓT TRÀ!', say: ['Rót một đường, không rơi một giọt ạ.'], back: ['Cho tao xin thêm miếng gừng.', 'Ngon… à mà khoan!'] },
  tradac: { call: 'TRÀ ĐẶC!', say: ['Trà này uống xong thức tới sáng ạ.'], back: ['Mắt tao… không nhắm lại được!', 'Ba đêm rồi tao chưa ngủ!'] },
  upnon: { call: 'ÚP NÓN!', say: ['Dạ nắng quá, để mình che bớt ạ.'], back: ['Cái nón gì mà to bằng cái nhà!'] },
  xegoong: { call: 'XE GOÒNG!', say: ['Xuống dốc. Hết phanh.'], back: ['Ai để đường ray giữa sân vậy!', 'Tao vừa bị cái xe tông hả?'] },
  khoithan: { call: 'KHÓI THAN!', say: ['Khói. Bịt mũi đi.'], back: ['Khụ khụ… ai nướng khoai vậy?', 'Khụ… mặt tao đen thui rồi!'] },
  sapham: { call: 'SẬP HẦM!', say: ['Hầm sập. Đi đường khác.'], back: ['Có đèn cứu hộ không?!', 'Đang chạy tự nhiên hết đường!'] },
  denmu: { call: 'ĐÈN MŨ!', say: ['Rọi nè. Thấy đường chưa?'], back: ['Tắt! Tắt đèn đi trời ơi!', 'Mắt tao toàn thấy đom đóm!'] },
  xucthan: { call: 'XÚC THAN!', say: ['Một xẻng. Hây!'], back: ['Khụ! Than bay đầy đầu tao!'] },
  khoanda: { call: 'KHOAN ĐÁ!', say: ['Bịt tai lại. KHOAN!'], back: ['Trái bóng nó đi xuyên qua tao!', 'Tay tao còn rung bần bật nè!'] },
  cualo: { call: 'ĐÓNG CỬA LÒ!', say: ['Đóng cửa. Tan ca.'], back: ['Cửa hai tấn, sút sao nổi!'] },
  thamdo: { call: 'THẢM ĐỎ!', say: ['Xin nhường lối, ngôi sao đi qua!'], back: ['Ủa sao tao cúi chào nó vậy?', 'Tại cái thảm đẹp quá…'] },
  sankhau: { call: 'SÂN KHẤU XOAY!', say: ['Âm nhạc! Cho sân khấu xoay!'], back: ['Dừng! Cho tao xuống đĩa!', 'Tao thấy bốn thằng y chang nó!'] },
  chuphinh: { call: 'CHỤP HÌNH!', say: ['Một, hai, ba… cười lên nào!'], back: ['Chụp lại! Tao nhắm mắt!', 'Hình đẹp không? …Bóng tao đâu?'] },
  xinchuky: { call: 'XIN CHỮ KÝ!', say: ['Anh ơi cho em xin chữ ký!'], back: ['Lần đầu có người xin… ủa?', 'Ký tên… khoan, trả bóng đây!'] },
  dovai: { call: 'ĐỔI VAI!', say: ['Diễn viên đóng thế, ra sân!'], back: ['Đóng thế mà diễn đạt ghê!'] },
  phaogiay: { call: 'PHÁO GIẤY!', say: ['Màn cuối! Bắn pháo!'], back: ['Ba trái bóng! Tao bắt trái giữa!', 'Phụt… giấy màu dính đầy miệng!'] },
  haman: { call: 'HẠ MÀN!', say: ['Hết vở! Mời khán giả ra về!'], back: ['Ê! Tao chưa diễn xong mà!'] },
  compa: { call: 'COMPA!', say: ['Tâm ở đây, bán kính một mét.'], back: ['Nó vẽ vòng tròn quanh tao!'] },
  giaitoan: { call: 'GIẢI TOÁN!', say: ['Bảy nhân tám cộng chín bằng mấy?'], back: ['Năm mươi sáu… nhớ một…', 'Khoan, cho mượn thêm ngón tay!'] },
  suyt: { call: 'SUỴT!', say: ['Suỵt! Đây là thư viện.'], back: ['Dạ… em xin lỗi cô.', 'Tao thở cũng phải xin phép hả?'] },
  thuocke: { call: 'THƯỚC KẺ!', say: ['Đường thẳng qua hai điểm. Xong.'], back: ['Thẳng tới mức tao phải đo lại!'] },
  roitudo: { call: 'RƠI TỰ DO!', say: ['Bỏ qua sức cản không khí.'], back: ['Nó… nó còn ở trên đó hả?', 'Tao ngửa cổ mỏi luôn rồi!'] },
  dapan: { call: 'BIẾT TRƯỚC ĐÁP ÁN!', say: ['Đáp án là góc trái. Mười điểm.'], back: ['Ai cho nó coi đề trước vậy!'] },
};

export const SHOT_SAY = {
  goal: ['VÀOOOO! Tối nay ăn chè!', 'Thấy chưa! Thấy chưa!', 'Má ơi con ghi bàn!', 'Bóng nó tự biết đường về nhà!'],
  save: ['Bắt gọn! Như bắt cá thu!', 'Bóng ấm ghê, để ôm chút.', 'Khỏi cảm ơn!', 'Hàng này không đổi trả nha!'],
  parry: ['Đau tay quá má ơi!', 'Không vô là được, đẹp xấu tính sau!'],
  block: ['Tao chặn… bằng cái này hả?', 'Mặt tao được việc ghê!'],
  post: ['Cột dọc ơi, tao thương mày!', 'Cộc! Ai gõ cửa đó?'],
  wide: ['Trái đó tao tặng khán giả.', 'Gió! Tại gió!', 'Tao canh đúng con hải âu đó chứ.'],
  sad: ['Không sao, mới có chín mươi phút…', 'Ai canh nó vậy? …À, tao.'],
};

/** Câu thoại của các pha không dừng hình: ngắn, buột miệng. */
export const LIVE_SAY = {
  trick: ['Bên này nè… à, bên kia!', 'Ơ, mày đi đâu vậy?', 'Quẹo trái nha! Nói chơi thôi!', 'Chân tao còn không biết tao đi đâu mà!'],
  fooled: ['Ủa, nó mới ở đây mà!', 'Trẹo lưng tao rồi!', 'Xoay xong quên mình là ai!'],
  fake: ['Hù! Giỡn thôi!', 'Chưa sút mà, nằm chi vội?'],
  slideWin: ['Cho mượn trái bóng nha!', 'Dọn đường, dọn đường!', 'Xanh lè cái quần, mà đáng!'],
  slideMiss: ['Thắng không kịppp!', 'Xoạc lố bến rồi!', 'Có ai thấy trái bóng đâu không?'],
  windup: ['Xoạc nè!', 'Tới luôn!', 'Coi chừng nha!'],
  press: ['Kèm nó! Kèm nó!', 'Phụ tao một tay!', 'Hai đánh một, chột cũng què!'],
  keeper: ['Để đó, tao ra!', 'Khoan, khóa cửa cái đã!'],
  onetwo: ['Trả lại tao nha!', 'Cho mượn thôi, trả liền!'],
  head: ['Đầu tao bằng gáo dừa khô!', 'Cô dặn phải dùng cái đầu mà!'],
};

/** Thầy giám thị Nghiêm và những người bị thầy gọi lên. */
export const REF_SAY = {
  quick: ['Thổi phạt! Đá lại chỗ này!', 'Từ từ thôi các em!', 'Tuýt! Chân ai nấy giữ!', 'Nhẹ nhàng! Hôm nay thầy chưa uống trà!'],
  book: ['Em kia! Sân cỏ chứ có phải sân trượt băng đâu!', 'Xoạc gì mà như chà sàn nhà vậy? Ghi sổ!', 'Thầy thấy hết nha! Thầy mới thay kính!', 'Tên gì? Lớp mấy? Số điện thoại má em mấy?', 'Bản kiểm điểm hai mặt giấy, nộp trước tiếng trống!'],
  pen: ['Phạt đền! Thầy chỉ tay rồi là không rút lại đâu!', 'Xoạc ngay trước nhà người ta hả? Phạt đền!', 'Vòng cấm là cấm! Chữ to vậy mà không đọc!'],
  out: ['Lần thứ hai rồi! Ra góc sân đứng khoanh tay cho thầy!', 'Úp mặt vào bảng quảng cáo, đọc hết chữ mới được vô!', 'Hai lần có tên trong sổ! Ra kia đứng hai mươi giây!'],
  back: ['Dạ em trượt chân thiệt mà thầy!', 'Em xoạc cỏ thôi, tại bạn đứng trên cỏ!', 'Thầy ơi, bạn diễn đó thầy!', 'Dạ… má em mà biết là em khỏi ăn cơm.', 'Em có xin lỗi cái chân bạn rồi mà!'],
  sent: ['Dạ… cho em đứng chỗ có bóng mát nha thầy.', 'Dạ em biết đường rồi thầy, chỗ quen mà.', 'Thầy ơi, tính giờ đúng nha thầy!'],
  alone: ['Sửa… xe… cô… Hạnh… Hết chữ rồi thầy ơi!', 'Vện ơi, mày cũng bị phạt hả?', 'Một… hai… Thầy ơi, đếm nhanh được không?', 'Bảng này viết sai chính tả nè thầy!'],
  ouch: ['Ui da! Chân tao đâu rồi?', 'Thầy ơi, nó kìa!', 'Đau tới thứ hai tuần sau luôn…', 'Ai cho nó xoạc vậy thầy!'],
};

export const CHAT = [
  'Chuyền tao! Tao trống nè!', 'Đói quá, sắp hết giờ chưa?', 'Ê, sau trận nước mía không?', 'Tao thấy mẹ tao trên khán đài!', 'Ai lấy chai nước của tao?', 'Chạy từ từ, tao xốc hông!', 'Mai kiểm tra Toán đó tụi bây!',
  'Dây giày ơi đừng tuột!', 'Hải âu nhìn tao hoài.', 'Đá xong ai chở tao về?',
];

/** Đá sân khách thì không có hải âu, nhưng có cái để ngó nghiêng. */
export const CHAT_AWAY = [...CHAT.filter((s) => !s.startsWith('Hải âu')), 'Nhà người ta rộng ghê!', 'Đi xa vầy, má có biết không?', 'Ê, nhớ đường về không đó?'];

/** Loa phường Bến Gió: vừa tường thuật, vừa đọc tin vặt. */
export const LOA = {
  start: ['Alo, alo… một hai ba bốn. Bà con nghe rõ không? Bóng lăn rồi đó!', 'Loa phường xin kính chào! Trận đấu bắt đầu, mời bà con cất dép vào trong.'],
  second: ['Hiệp hai bắt đầu. Loa vừa uống xong ly nước mía, giọng rất khỏe!'],
  idle: [
    'Thông báo: ai bỏ quên một chiếc dép trên khán đài, con Vện đang giữ giùm.', 'Bà Bảy nhắn: ly chè nào mượn thì trả, đừng mang về nhà.', 'Xe đạp xanh chắn cổng trường, chủ xe ra dắt giùm. Loa nhắc lần thứ năm.',
    'Trọng tài hôm nay để quên luật việt vị ở nhà. Hai đội thông cảm.', 'Gió cấp ba, sóng nhẹ, nước mía Ô Dù giảm hai nghìn.', 'Tìm trẻ lạc: bé tự tìm được mẹ rồi. Loa đọc hơi chậm.', 'Chú Tư bánh mì hết pa-tê. Xin nhắc lại: hết pa-tê. Bà con bình tĩnh.',
    'Mời em Tùng lớp 10A nói nhỏ lại. Loa phường nghe không kịp.', 'Con hải âu trên nóc khung thành không thuộc biên chế hai đội.', 'Ai cho cá mượn cần câu… à nhầm, ai mượn cần câu cá thì trả bác Ba.',
  ],
  /** Hiện trong khung chiếu lại, viết vừa một dòng trên máy nhỏ. */
  again: ['Chiếu chậm cho cô bác coi! Loa tả thêm: đẹp!', 'Coi lại lần nữa! Lần này loa hứa không khóc.', 'Chậm thôi, cho bà Bảy tìm cái kính!', 'Ai lỡ chớp mắt thì coi lại nè, miễn phí!'],
  never: ['Bàn thua đây… Cô bác nhắm mắt lại dùm.', 'Coi để rút kinh nghiệm, chớ loa hổng ham!', 'Ai bấm chiếu lại vậy? Loa đang cố quên mà!'],
  goal: ['VÀO!!! Bà con ơi vào rồi! Ai cầm giùm cái loa, tôi ra ôm các cháu cái!', 'Bàn thắng đẹp như cơm tấm thêm trứng!', 'Lưới rung! Loa cũng rung! Vợ tôi cũng rung!'],
  lost: ['Thủng lưới rồi. Loa xin phép im lặng một phút… Hết một phút.', 'Bên kia ghi bàn. Loa phường tạm mất sóng vì buồn.'],
  save: ['Kiên bắt gọn! Tay dính như kẹo kéo!', 'Cản phá! Thủ môn hôm nay ăn sáng đầy đủ.'],
  saved: ['Thủ môn bên kia bắt được. Tiếc như rớt nửa ổ bánh mì.'],
  wide: ['Bóng bay về hướng chợ cá. Ai nhặt được xin trả lại trường.', 'Cú sút rất đẹp, chỉ có điều khung thành ở chỗ khác.'],
  post: ['Cộc! Cột dọc đang dẫn đầu danh sách cầu thủ xuất sắc.'], sea: ['Bóng xuống biển! Bác Ba đò vớt giùm, tính giá hàng xóm nha bác!', 'BÕM! Cá hôm nay cũng muốn đá bóng.'],
  win: ['Qua người rồi! Đối thủ đứng lại ngắm hoàng hôn luôn!', 'Lách như xe máy giờ tan tầm!'], lose: ['Mất bóng. Không sao, mất bóng chứ có mất dép đâu.', 'Bóng đổi chủ, không cần giấy tờ.'],
  steal: ['Cướp được bóng! Nhanh như giành miếng cuối!'], corner: ['Phạt góc. Mời các cháu cao xếp hàng trước.'],
  dogIn: ['Ấy! Con Vện! Ai mở cổng cho con Vện vậy?!'], dogGrab: ['Con Vện đang dẫn bóng! Kỹ thuật tốt nhất sân từ đầu trận!'], dogLost: ['Lấy lại được bóng rồi! Bóng hơi ướt, hai đội thông cảm.'], dogOut: ['Vện rời sân trong tiếng vỗ tay. Chú Tư, xích nó lại giùm!'],
  pens: ['Vẫn hòa! Đá luân lưu! Bà con ai yếu tim thì quay mặt chỗ khác!', 'Luân lưu! Loa nín thở từ giờ, có gì bà con gõ vào cột.'], sudden: ['Năm lượt vẫn ngang! Từ giờ ai trật trước là thua nha!'],
  penIn: ['Vào! Thở được rồi bà con ơi!', 'Ngọt! Như chè thêm nước cốt dừa!', 'Vào rồi! Ai đó đỡ tôi với!'], penOut: ['Trời ơi hỏng… Ly chè trên tay loa cũng nguội.', 'Không vào… Loa xin phép ngồi xuống chút.'],
  penLost: ['Nó đá vào. Loa đọc nhỏ thôi: vào.', 'Vào lưới mình rồi. Không sao, còn lượt mà.'], penSafe: ['Nó đá hỏng! Cảm ơn gió biển!', 'Hỏng rồi! Bên mình vỗ tay nhỏ thôi, lịch sự nha!'],
  wall: ['Nó đá vào là mình về! Kiên ơi, cả bến cảng nhìn Kiên đó!'], hope: ['Nó hỏng quả này là mình thắng! Bà con thổi mạnh vô, tạo gió!'],
  verge: ['Quả này mà vào là xong luôn! Tim loa đập thình thịch, bà con nghe không?'], cliff: ['Quả này mà hỏng là đi về! Bình tĩnh, hít thở, đừng nhìn loa!'],
  extra: ['Hòa rồi! Hiệp phụ, ai ghi trước là thắng. Bà con khoan về, chè còn nóng!'], third: ['Hiệp phụ bắt đầu! Bàn thắng vàng! Loa hồi hộp quá, cho loa uống miếng nước!'],
  half: ['Hết hiệp một! Mời hai đội ra uống nước mía, nhớ tự trả tiền.'], fullWin: ['Hết trận! Bến Gió thắng! Tối nay cả trường ăn chè, chè bà Bảy!'], fullLose: ['Hết trận. Thua keo này ta bày keo khác, nhưng bài tập về nhà vẫn phải làm.'], fullDraw: ['Hết trận, hòa! Hai đội bắt tay, chia nhau bịch bánh tráng.'],
  behind: ['Xoạc từ phía sau! Trọng tài để quên thẻ ở tiệm tạp hóa, thôi bỏ qua.', 'Pha này đúng ra phải thổi. Còi đang bận thổi nước mía cho nguội.'],
  foul: ['Có còi! Thầy Nghiêm chạy tới, nhanh hơn lúc bắt học trò trốn tiết!', 'Thầy Nghiêm mở sổ rồi! Cả sân tự nhiên ngồi ngay ngắn.', 'Thầy Nghiêm thổi còi! Còi này thầy mua hồi con Vện chưa mọc răng.'],
  direct: ['Sút phạt! Hàng rào ba người, đứa nào cũng nhắm mắt!'], punish: ['Một cháu ra góc sân đứng khoanh tay. Con Vện tới ngồi cạnh cho đỡ buồn.'],
  penOurs: ['Phạt đền cho Bến Gió! Người đứng trước ngồi xuống cho người sau coi với!'], penTheirs: ['Phạt đền cho bên kia… Loa sẽ làm đơn kiện lên ban quản lý chợ!'],
  up: ['Bến Gió dâng lên như nước triều!'], down: ['Bến Gió lùi về giữ nhà, nhớ khóa cửa sau!'], even: ['Bến Gió đá thong thả lại.'],
  head: ['Đánh đầu! Tiếng nghe như gõ dừa!'],
  tired: ['Có cháu thở bằng tai rồi. Đi bộ chút cho khỏe nha các cháu.'],
};

const last = new Map<readonly string[], number>();
/** Bốc ngẫu nhiên nhưng không lặp lại câu vừa nói. */
export function pick(a: readonly string[]): string { if (a.length < 2) return a[0] ?? ''; const was = last.get(a) ?? -1; let i = Math.floor(Math.random() * a.length); if (i === was) i = (i + 1 + Math.floor(Math.random() * (a.length - 1))) % a.length; last.set(a, i); return a[i]!; }
