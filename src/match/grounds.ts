import type { RivalId } from '../data/squads.ts';

type Line = [number, number, string];
/**
 * Chuyện trò trên sân khách: loa phường đi theo bằng xe ba gác, chủ nhà ra đón, và lời báo cho trò quậy riêng của sân.
 * Phe 0 là Bến Gió, phe 1 là chủ nhà; số thứ hai là vị trí trong đội hình.
 */
export interface Ground {
  start: string[]; idle: string[]; wide: string[];
  /** Lúc trò quậy bắt đầu, lúc hết, chữ lớn hiện lên và lời dặn ngắn. Dấu {} là bên phải hoặc bên trái. */
  on: string[]; off: string[]; call: string; hint: string; cry: [0 | 1, string][]; hit?: string[]; bump?: string[]; slip?: string[];
  /** Bóng bay qua mép sân phía xa thì rơi vào đâu. */ out: { call: string; say: string[]; how: 'water' | 'dust' | 'crowd' | 'fall' };
  open: Line[][]; half: Line[]; won: Line[]; lost: Line[]; chat: string[];
}

export const GROUND: Record<RivalId, Ground> = {
  gaxep: {
    start: ['Alo, alo! Loa phường đi theo đội bằng xe ba gác, vừa cắm nhờ được điện nhà ga!', 'Sân Ga Xép xin lưu ý: tàu chạy qua thì bóng nhảy, loa cũng nhảy!'],
    idle: ['Chuyến tàu chợ trễ mười phút. Nhà ga nói vậy là sớm rồi.', 'Ai bỏ quên con gà ở toa sáu, xin tới nhận trước giờ cơm.', 'Nước chanh toa sáu bán qua cửa sổ. Ném tiền lên, hứng ly xuống.', 'Bác Thìn nhắc: đứng sau vạch vàng. Con Vện cũng vậy!'],
    wide: ['Bóng bay qua đường ray rồi. Mời bóng mua vé khứ hồi.', 'Cú sút trễ chuyến, lỡ khung thành.'],
    on: ['Tàu tới! Cô bác giữ ly nước, cầu thủ giữ trái bóng!', 'Tu tu! Tàu chợ hôm nay đúng giờ! Kỳ tích!'], off: ['Tàu qua rồi. Bụi xuống, bóng nằm yên, loa còn rung thêm chút nữa.', 'Hết rung. Hành khách toa ba vẫn còn ngoái đầu coi đá banh.'],
    call: 'TÀU TỚI!', hint: 'Đất rung: bóng lăn nảy lung tung, ai cũng chạy chậm lại', cry: [[0, 'Đất rung kìa!'], [0, 'Giữ bóng! Nó nhảy!'], [1, 'Tàu nhà tao tới rồi!'], [1, 'Tu tu! Dồn lên!']],
    out: { call: 'BÕM!', say: ['Bóng rớt xuống mương! Bác Thìn lấy cán cờ khều giùm!', 'Bóng trôi theo mương, chắc tới ga sau mới vớt được.'], how: 'water' },
    open: [
      [[1, 8, 'Khách tới trễ mười phút nha!'], [0, 0, 'Tại tàu nhà mày trễ mà?'], [1, 8, '…Ở đây trễ là đúng giờ đó.']],
      [[1, 2, 'Vé vào sân đâu? Không vé khỏi đá!'], [0, 4, 'Vé tao lỡ gói xôi rồi.'], [1, 2, '…Xôi còn không?']],
      [[0, 10, 'Sân gì nằm sát đường ray, tàu chạy là rung răng luôn!'], [1, 10, 'Rung mới vui! Bóng tự nhảy, khỏi tâng!'], [0, 8, '…Tao té sẵn trước được không?']],
    ],
    half: [[0, 5, 'Tàu chạy ngang sân có phạm luật không ta?'], [1, 6, 'Tàu có trước luật.'], [0, 5, '…Để tao ghi thêm điều mười tám.']],
    won: [[1, 8, 'Tại đất rung nên tao sút lệch đó!'], [0, 0, 'Đất rung chung mà?'], [1, 8, '…Bên tao rung nhiều hơn.']], lost: [[1, 10, 'Tu tu! Chuyến về Bến Gió, mời khách thua lên toa cuối!'], [0, 10, 'Lượt về tao gõ trống cho mày điếc luôn!']],
    chat: ['Tàu tới là tao thắng!', 'Má tao bán nước chanh trên khán đài kìa!', 'Coi chừng rớt xuống mương!', 'Bác Thìn phất cờ xanh rồi, lên!', 'Đứng sau vạch vàng giùm cái!', 'Đội trưởng, tàu sắp qua chưa?'],
  },
  doiche: {
    start: ['Alo, loa nói nhỏ thôi, ở đây ai cũng đang uống trà.', 'Loa phường leo đồi bằng xe ba gác, nửa đội phải xuống đẩy. Bóng lăn rồi!'],
    idle: ['Sương mù miễn phí, cô bác cứ lấy về dùng.', 'Ai để quên nón lá, xin lựa trong chín trăm cái trên khán đài.', 'Một bé vừa hái được ba búp chè trong lúc coi đá banh. Giỏi hơn loa.', 'Loa đang uống chén trà thứ tám. Tối nay loa khỏi ngủ.'],
    wide: ['Bóng bay vô nương chè. Ai hái trúng xin trả lại.', 'Cú sút bay theo sương. Đẹp, mà lạc đường.'],
    on: ['Ấy, trâu nhà ai đi tắt qua sân kìa!', 'Trâu vào sân! Trọng tài tra sổ: không có luật nào cấm trâu.'], off: ['Trâu về chuồng rồi. Nó chào rất lịch sự, đúng kiểu Đồi Chè.', 'Trâu ra khỏi sân, để lại một ánh nhìn.'],
    call: 'TRÂU VÀO SÂN!', hint: 'Né con trâu: bóng trúng là bật lại, chạy đâm vào là choáng', cry: [[0, 'Trâu kìa tụi bây!'], [0, 'Né! Né sang bên!'], [1, 'Dạ, trâu nhà mình đó ạ.'], [1, 'Bạn nhường nó đi trước nha!']],
    hit: ['Bóng trúng trâu! Trâu không khiếu nại.', 'Trâu đánh đầu… à không, đánh mông!'], bump: ['Đâm vô trâu! Trâu không sao, cháu kia thì hơi sao.', 'Cháu ơi, trâu có quyền ưu tiên!'],
    out: { call: 'BÕM!', say: ['Bóng rớt xuống mương chè! Trôi tới xóm dưới là thành ấm trà đá.', 'Bóng xuống mương! Guồng nước đang múc lên giùm kìa bà con!'], how: 'water' },
    open: [
      [[1, 8, 'Dạ, mời các bạn vào sân. Nhớ nhường trâu đi trước ạ.'], [0, 0, 'Trâu nào?'], [1, 8, 'Dạ, con đang đứng sau lưng bạn ạ.']],
      [[1, 3, 'Đường xa vất vả, mời các bạn chén trà.'], [0, 8, 'Đá xong rồi uống!'], [1, 3, 'Dạ, vậy mình hâm lại lúc các bạn thua ạ.']],
      [[0, 6, 'Cỏ ở đây cắt lượn sóng đẹp quá trời!'], [1, 9, 'Dạ, trâu cắt đó ạ.'], [0, 6, '…Cho tao gặp nó chút.']],
    ],
    half: [[1, 6, 'Mời các bạn nghỉ tay, trà vừa chín tới ạ.'], [0, 7, 'Tin nóng đây: trà nóng thiệt!']],
    won: [[1, 8, 'Dạ, chúc mừng các bạn. Trâu nhà mình cũng gật đầu ạ.'], [0, 0, 'Nó đang nhai cỏ mà?'], [1, 8, 'Dạ, nó vừa nhai vừa phục ạ.']], lost: [[1, 8, 'Dạ, xin lỗi các bạn, mình thắng mất rồi ạ.'], [0, 10, 'Tao không giận mày. Tao giận con trâu!']],
    chat: ['Dạ, coi chừng bậc đất ạ!', 'Sương tan là thấy khung thành liền ạ.', 'Bạn nhường trâu đi trước giúp mình nha.', 'Chè luống ba hái chưa bạn?', 'Gió sáng nay thơm quá ạ.', 'Xin lỗi, mình lỡ chạy nhanh quá.'],
  },
  mothan: {
    start: ['Loa phường xài nhờ điện của mỏ. Nghe nói điện ở đây hay đi vắng…', 'Alo! Bụi quá, loa xin phép ho một cái rồi tường thuật tiếp!'],
    idle: ['Vừa tan ca, khán giả còn nguyên bộ đồ than.', 'Nhắc cô bác: áo trắng mặc vô đây, mặc ra là áo xám.', 'Cơm ca ba đã chín. Đạt ơi, chưa hết giờ, quay lại sân!', 'Ai thấy ca nước của loa không? Nó trắng. Hồi nãy nó trắng.'],
    wide: ['Bóng bay vô bãi than. Nhặt lên nhớ lau.', 'Cú sút trúng đống than. Đống than đứng vững.'],
    on: ['Mất điện! Loa chạy pin, bà con yên tâm! Khán đài rọi đèn mũ vô bóng giùm!', 'Cúp điện rồi! Tối thui! Vũng sáng ở đâu là bóng ở đó!'], off: ['Có điện lại rồi! Ơ, ai ăn mất nửa ổ bánh mì của loa?', 'Đèn sáng! Kiểm quân số: đủ hai mươi hai cháu, dư một con Vện.'],
    call: 'CÚP ĐIỆN!', hint: 'Tối om: chuyền dễ lệch, ai cũng phản ứng chậm', cry: [[0, 'Ai tắt đèn vậy?!'], [0, 'Bóng đâu? Bóng đâu?'], [1, 'Cúp điện. Quen rồi.'], [1, 'Bật đèn mũ.']],
    out: { call: 'RỚT XUỐNG MOONG!', say: ['Bóng rớt xuống moong than! Lên tới đây là thành bóng đen.', 'Bóng xuống hầm rồi. Ca ba đi làm tiện tay nhặt giùm!'], how: 'dust' },
    open: [
      [[0, 0, 'Sân gì mà tối thui vậy?'], [1, 8, 'Sáng mà.'], [0, 0, '…Mày đang đội đèn.']],
      [[1, 7, 'Ăn chưa? Có cơm ca ba nè.'], [0, 4, 'BẠN TÔI ƠI!'], [0, 0, 'Đạt! Còn trận đấu!']],
      [[0, 8, 'Đèn sân này có hay tắt không?'], [1, 4, 'Đừng hỏi. Nó nghe đó.'], [0, 8, '…Nó nào?!']],
    ],
    half: [[1, 8, 'Nghỉ. Rửa mặt.'], [0, 3, 'Rửa xong sao còn đen hơn vậy?'], [1, 8, 'Nước cũng ở mỏ.']],
    won: [[1, 8, 'Thua. Tại tối.'], [0, 0, 'Lúc cúp điện tụi mày đá hay hơn mà?'], [1, 8, '…Ừ. Tại sáng.']], lost: [[1, 10, 'Thắng. Tắt đèn. Về.'], [0, 8, 'Khoan! Tao còn ở trong sân!']],
    chat: ['Đèn còn pin.', 'Đói.', 'Bóng dính than rồi.', 'Đừng đá trúng đèn.', 'Ca ba đi làm rồi.', 'Đất nhà. Êm chân.'],
  },
  anhden: {
    start: ['Sân gì sáng như ban ngày! Loa phường tự nhiên thấy mình hơi quê.', 'Alo! Loa bị chỉ ngồi cạnh cái loa của người ta, bự gấp bốn mươi lần!'],
    idle: ['Vé trận này tặng kèm ảnh đội trưởng họ. Loa đã xin đổi lấy nước mía.', 'Khán giả vỗ tay theo biển báo. Biển báo vừa ghi: cười.', 'Một ly trà sữa kim cương giá bằng cái loa này. Loa uống nước lọc.', 'Cô bác đừng nhìn thẳng vào tóc cầu thủ, chói lắm.'],
    wide: ['Cú sút đi lạc. Màn hình chiếu lại ba lần cho chắc là lạc.', 'Bóng bay ra ngoài, nhưng ánh sáng rất đẹp.'],
    on: ['Vòi tưới bật! Ủa, cỏ giả mà tưới chi vậy ta?', 'Ai hẹn giờ tưới cỏ ngay giữa trận vậy trời?!'], off: ['Vòi tưới tắt. Hai đội khỏi tắm tối nay.', 'Hết nước rồi. Chủ nhà xin tạm dừng để sấy tóc, trọng tài không cho.'],
    call: 'VÒI TƯỚI BẬT!', hint: 'Cỏ ướt: bóng lăn xa hơn, đang bứt tốc mà ngoặt gấp là trượt', cry: [[0, 'Á! Lạnh!'], [0, 'Trơn quá tụi bây ơi!'], [1, 'TÓC CỦA TÔI!!!'], [1, 'Cắt! Cắt! Ai bật nước vậy?!']],
    slip: ['Trượt rồi! Y như giẫm vỏ chuối vô hình!', 'Ui! Một cú lướt ván rất nghệ thuật!'],
    out: { call: 'LÊN KHÁN ĐÀI!', say: ['Khán giả bắt được bóng, đòi cầu thủ ký tên mới trả!', 'Bóng lên khán đài! Người ta chụp hình với bóng xong mới ném xuống.'], how: 'crowd' },
    open: [
      [[1, 8, 'Chào mừng tới sân khấu của tao! Vỗ tay đi!'], [0, 0, 'Tụi tao là đội khách mà?'], [1, 8, 'Khách cũng phải vỗ. Ghi trong vé.']],
      [[0, 10, 'Trời ơi, màn hình to hơn nhà tao!'], [1, 10, 'Chỉ để chiếu mặt tao lúc ghi bàn thôi.'], [0, 10, 'Vậy hôm nay nó được nghỉ cả buổi.']],
      [[1, 5, 'Khoan, thảm đỏ chưa trải xong!'], [0, 6, 'Đừng trải lên cỏ! Cỏ ngộp!'], [1, 5, 'Cỏ giả đó bạn.'], [0, 6, '…Cho tao về.']],
    ],
    half: [[1, 8, 'Giờ nghỉ, mời khán giả ngắm tao uống nước.'], [0, 7, 'Tin nóng đây: nó uống nước lọc!']],
    won: [[1, 8, 'Cắt! Màn hình hư rồi, nó chiếu tao thua!'], [0, 0, 'Màn hình tốt đó chứ.'], [1, 8, '…Đổi góc quay giùm tao.']], lost: [[1, 10, 'DANH! DANH! DANH! Chiếu lại mười lần cho tao!'], [0, 0, 'Nhật ơi, tìm coi ổ cắm của cái màn hình ở đâu.']],
    chat: ['Máy quay bên nào vậy?', 'Đèn rọi vô tao nè!', 'Khán giả hét to lên!', 'Tóc tao lên màn hình chưa?', 'Cắt! Diễn lại pha đó!', 'Ai canh vòi tưới giùm cái!'],
  },
  dinhthap: {
    start: ['Loa leo chín trăm chín mươi chín bậc… cho loa thở cái đã… Bóng lăn rồi…', 'Alo! Trên này cao quá, loa nói một câu nghe vọng lại ba câu!'],
    idle: ['Không khí loãng, loa nói hai câu là phải nghỉ một câu.', 'Xin đừng nhặt mây về nhà. Dưới kia có bán.', 'Thang máy cổng sau nghỉ lúc năm giờ. Ai lỡ thì đi bộ, tốt cho tim.', 'Khán giả ở đây vỗ tay theo công thức: ba cái, nghỉ một nhịp.'],
    wide: ['Cú sút sai ba độ. Cả khán đài ghi vô tập.', 'Bóng bay ra ngoài, gió gửi lời xin lỗi.'],
    on: ['Chuông kêu rồi! Gió tới! Giữ tóc, giữ nón, giữ luôn trọng tài!', 'Gió giật! Bóng bổng bay đi đâu là quyền của gió!'], off: ['Lặng gió. Ai nhặt được cái nón của loa, xin gửi dưới bậc năm trăm.', 'Gió nghỉ giải lao. Thầy Nghiêm tìm lại được cuốn sổ.'],
    call: 'GIÓ GIẬT!', hint: 'Gió thổi sang {}: bóng bổng bay theo, chạy xuôi gió nhanh hơn', cry: [[0, 'Gió lên! Quen quá nè!'], [0, 'Sút bổng là bay đó tụi bây!'], [1, 'Sổ của tao! Bay hết trang rồi!'], [1, 'Tĩnh tâm… ối!']],
    out: { call: 'RỚT XUỐNG MÂY!', say: ['Bóng rớt xuống mây! Chủ nhà còn chín mươi chín trái dự trữ, chuyện thường ngày.', 'Bóng xuống núi rồi. Chín trăm chín mươi chín bậc, ai đi nhặt giơ tay!'], how: 'fall' },
    open: [
      [[0, 4, 'Chín trăm… chín mươi… chín bậc… cho tao… thở…'], [1, 8, 'Có thang máy ở cổng sau mà.'], [0, 4, '…Sao không nói sớm!']],
      [[1, 9, 'Trên này không khí loãng, bóng bay xa thêm hai mét rưỡi.'], [0, 0, 'Vậy tao sút nhẹ lại.'], [1, 9, '…Đáng lẽ tao không nên nói.']],
      [[1, 6, 'Gió hôm nay cấp bốn phẩy hai, lệch đông mười độ.'], [0, 0, 'Ừ, hồi nữa nó mới giật.'], [1, 6, '…Mày không cần máy đo hả?']],
    ],
    half: [[1, 8, 'Hiệp một sai số là do gió. Đã ghi chú.'], [0, 0, 'Gió có biết mày ghi chú không?']],
    won: [[1, 8, 'Vô lý. Gió nhà mình mà thổi giùm khách?'], [0, 0, 'Dân lái đò quen gió hết trơn.'], [1, 8, '…Môn này không có trong sách.']], lost: [[1, 6, 'Thắng. Xuống núi cẩn thận, chín trăm chín mươi chín bậc.'], [0, 4, 'Còn thang máy mà?'], [1, 6, 'Thang máy nghỉ lúc năm giờ.']],
    chat: ['Gió đông, trừ hai độ!', 'Chuông kêu là gió tới đó.', 'Rớt xuống mây là khỏi nhặt nha!', 'Áp suất thấp, bóng bay xa lắm.', 'Giữ giùm cuốn sổ, gió lật hết trang!', 'Tĩnh tâm… hít vào… thở ra…'],
  },
};
