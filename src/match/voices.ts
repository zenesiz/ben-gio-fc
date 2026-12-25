import type { Cmd, RivalId } from '../data/squads.ts';

type Tell = Partial<Record<Exclude<Cmd, 'move'>, string[]>>;
type Talk = [number, number, string][];
/** Giọng của một trường: câu khịa riêng, chuyện phiếm, màn đối đáp trước trận, giờ nghỉ và sau trận. Phe 0 là Bến Gió. */
export interface Voice {
  tell: Tell; chat: string[]; open: Talk[]; half: Talk[]; won: Talk; lost: Talk;
  up: string[]; down: string[]; form?: string[];
  /** Một dòng giới thiệu và lời dặn trước trận, hiện ở màn giải đấu. */
  about: string; hint: string;
}

export const VOICE: Record<RivalId, Voice> = {
  gaxep: {
    about: 'Học trò thị trấn nhà ga. Cướp được bóng là phóng như tàu tốc hành.', hint: 'Đừng dâng hết đội lên, coi chừng phản công.',
    tell: { slide: ['Tàu không phanh, xoạc nha!'], stand: ['Ga này đóng cửa, miễn qua.'], meg: ['Đường hầm thông rồi, tàu chui nha!'], dribble: ['Tàu đổi đường ray, né ra!'], power: ['Đầu máy nóng rồi, tránh xa!'], stay: ['Tao đứng ở ke số một, khỏi đi đâu.'], left: ['Chuyến này chạy bên {} nha!'], right: ['Chuyến này chạy bên {} nha!'], mid: ['Tàu chạy thẳng, không rẽ!'], gleft: ['Rào chắn bên {} hạ rồi đó!'], gright: ['Rào chắn bên {} hạ rồi đó!'], gmid: ['Nhân viên ga đứng giữa ke, miễn qua.'] },
    chat: ['Sân gì mà gió dữ vậy!', 'Tàu về lúc mấy giờ ta?', 'Biết vậy ở nhà ngủ trưa.', 'Đội trưởng, em muốn uống nước!', 'Nắng quá, da em đen hết!', 'Ở ga xép không có biển đẹp vầy.'],
    open: [
      [[1, 8, 'Tụi tao đi tàu ba tiếng xuống đây, không về tay không đâu!'], [0, 0, 'Tàu chạy ba tiếng, hay mày lên nhầm chuyến?'], [1, 8, '…Cả hai.']],
      [[1, 10, 'Cú sút của tao mạnh như đầu tàu!'], [0, 10, 'Đầu tàu nhà mày hôm qua chết máy giữa đèo mà?'], [1, 10, '…Nó nghỉ mệt.']],
      [[1, 5, 'Tao chạy nhanh nhất tỉnh!'], [0, 4, 'Vậy chạy ra cổng mua giùm ổ bánh mì đi.'], [1, 5, '…Có thêm trứng không?']],
      [[0, 2, 'Hôm nay tao có chiến thuật mới, gồm bốn mươi hai bước, bước một…'], [1, 6, 'Khoan, để tao chép.'], [0, 0, 'Đừng chép! Tụi tao còn chưa hiểu bước một!']],
    ],
    half: [[[1, 8, 'Hiệp hai tao mới đá thật nè.'], [0, 8, 'Hiệp một mày cũng nói hiệp hai vậy.'], [1, 8, '…Thì để dành.']]],
    won: [[1, 8, 'Tụi tao thua vì tàu về sớm đó nha!'], [0, 0, 'Tám giờ tối mới có tàu mà?'], [1, 8, '…Vậy cho tụi tao ở lại ăn chè.']],
    lost: [[1, 10, 'Tu tu! Tàu thắng xin chào tàu thua!'], [0, 10, 'Đá lại! Trống tao còn chưa gõ!']],
    up: ['Ga Xép nối thêm toa, cả đoàn tàu kéo lên!'], down: ['Ga Xép lùi hết về ga, đóng rào chắn!'],
  },
  doiche: {
    about: 'Lễ phép nhất giải. Chuyền ngắn không ngừng, vừa cướp bóng vừa xin lỗi.', hint: 'Đừng chạy theo bóng. Giữ GỌI KÈM để chặn đường chuyền.',
    tell: {
      slide: ['Dạ, mình xin phép xoạc bạn một cái ạ.', 'Bạn nhấc chân giùm mình chút nha.'], clamp: ['Mình khép chân rồi, bạn thông cảm nha.', 'Cửa nhà mình đóng rồi ạ, mai bạn ghé.'], stand: ['Bạn cứ tự nhiên, mình đứng đây thưởng trà.', 'Mình đứng yên cho bạn dễ đá ạ.'],
      dribble: ['Cho mình đi nhờ bên này một chút ạ.', 'Mình xin lách qua, cảm ơn bạn trước.'], meg: ['Bạn giữ nguyên dáng đứng nha, đẹp lắm ạ.'], flick: ['Bạn ngắm mây với mình không ạ?'],
      power: ['Cú này hơi nóng, bạn cẩn thận phỏng tay ạ.'], chip: ['Mình sút nhẹ như hơi trà thôi ạ.'], fake: ['Mình sút thật đó ạ, mình đâu biết nói dối.'],
      dive: ['Mình xin phép bay ạ.'], stay: ['Bạn cứ từ từ, trà còn nóng.'], rush: ['Để mình ra tận cửa đón bạn ạ.'],
      left: ['Mình xin phép sút bên này ạ {}', 'Bạn trông giùm góc kia nha, mình đá bên {} ạ.'], right: ['Mình xin phép sút bên này ạ {}', 'Bạn trông giùm góc kia nha, mình đá bên {} ạ.'], mid: ['Mình gửi bóng ngay giữa, bạn ôm giùm ạ.'],
      gleft: ['Mình xin phép bay bên này ạ {}'], gright: ['Mình xin phép bay bên này ạ {}'], gmid: ['Mình đứng giữa pha trà, bạn cứ sút ạ.'],
    },
    chat: ['Bạn có mệt không, nghỉ chút nha?', 'Chuyền cho mình với ạ!', 'Cảm ơn bạn đã chuyền!', 'Dạ không có chi!', 'Gió ở đây thơm mùi cá ghê ạ.', 'Xin lỗi, mình lỡ chạy nhanh quá.'],
    open: [
      [[1, 8, 'Dạ, hôm nay tụi mình xin phép thắng các bạn ạ.'], [0, 10, 'Nó xin phép kìa! Cho không ta?'], [0, 0, '…Đừng cho, Trọng ơi.']],
      [[1, 10, 'Chào các bạn, mình là Búp.'], [0, 3, 'Búp?! Nó cao hơn cột cờ trường mình!'], [1, 10, 'Dạ, má mình đặt từ hồi mình còn nhỏ ạ.']],
      [[1, 6, 'Trước trận, mời các bạn chén trà cho ấm bụng.'], [0, 4, 'Có bánh kèm không?'], [1, 6, 'Dạ có, mà ăn xong là buồn ngủ lắm ạ.']],
    ],
    half: [[[1, 8, 'Hiệp một các bạn đá hay quá ạ.'], [0, 9, '…Nó khen kiểu gì mà tao lạnh lưng.']], [[1, 6, 'Các bạn uống thêm chén nữa nha?'], [0, 4, 'Chén thứ sáu rồi, bụng tao kêu óc ách nè!']]],
    won: [[1, 8, 'Dạ, cảm ơn các bạn đã thắng tụi mình ạ.'], [0, 8, '…Thắng mà thấy có lỗi ghê.'], [1, 10, 'Tặng các bạn ký trà. Uống xong nhớ ngủ sớm ạ.']],
    lost: [[1, 8, 'Dạ, tụi mình xin lỗi vì đã thắng ạ.'], [0, 0, 'Xin lỗi gì mà cười tươi dữ vậy!']],
    up: ['Đồi Chè dâng lên, vừa đi vừa xin lỗi từng cọng cỏ!'], down: ['Đồi Chè lùi về pha ấm trà mới.'],
  },
  mothan: {
    about: 'To con, ít lời, lùi sâu trước khung thành. Hiền khô, chỉ hay đói.', hint: 'Kéo hậu vệ ra biên, tạt bổng hoặc sút xa. Họ hay xoạc, nhớ vuốt né.',
    tell: {
      slide: ['Xoạc. Hết.', 'Đá tao còn đào, sợ gì cỏ.'], clamp: ['Khép. Như cửa hầm.', 'Kẹt đó. Khỏi chui.'], stand: ['Tao là núi.', 'Đứng. Mệt gì đâu.'],
      dribble: ['Tránh đường ray.', 'Goòng tới. Né.'], meg: ['Hầm mày thiếu cột chống kìa.'], flick: ['Ngước lên coi. Trần cao ghê.'],
      power: ['Tao khoan một lỗ trong lưới.'], chip: ['Nhẹ. Mà… nhẹ là sao ta?'], fake: ['Sút. Thiệt. Tao không biết xạo… hình như vậy.'],
      dive: ['Nặng vầy chứ tao bay được đó.'], stay: ['Đứng. Khung thành chật rồi.'], rush: ['Tao lăn ra nha. Né.'],
      left: ['Góc này. {}', 'Khoan bên {}. Hết.'], right: ['Góc này. {}', 'Khoan bên {}. Hết.'], mid: ['Giữa. Khỏi né.'],
      gleft: ['Lăn bên này. {}'], gright: ['Lăn bên này. {}'], gmid: ['Đứng giữa. Kín hết. Khỏi lo.'],
    },
    chat: ['Đói.', 'Sáng quá. Chói mắt.', 'Cỏ. Mềm ghê.', 'Biển to thiệt.', 'Ai có cơm nắm không?', 'Ở dưới hầm mát hơn.'],
    open: [
      [[1, 8, 'Chào.'], [0, 2, 'Có vậy thôi hả? Để tao nói giùm: hôm nay trời đẹp, sân đẹp, gió đẹp…'], [1, 8, '…Nó nói nhiều hơn cả làng tao.']],
      [[0, 3, 'Mặt mày dính gì đen thui vậy?'], [1, 4, 'Than. Rửa rồi đó.'], [0, 3, '…Trước khi rửa chắc tao không thấy mày luôn.']],
      [[1, 10, 'Sáng nay mỗi đứa tao ăn một nồi cơm.'], [0, 4, 'Cho tao chuyển trường được không?'], [0, 0, 'ĐẠT!']],
    ],
    half: [[[1, 8, 'Nghỉ. Ăn.'], [0, 4, 'Bạn tôi ơi, ngồi đây!']], [[0, 5, 'Theo luật, giờ nghỉ là để bàn chiến thuật.'], [1, 2, 'Cơm là chiến thuật.'], [0, 5, '…Để tao ghi lại.']]],
    won: [[1, 8, 'Thua.'], [0, 2, 'Rồi cảm nghĩ sao, nói nghe coi?'], [1, 8, 'Đói.'], [0, 4, 'Bạn tôi ơi!']],
    lost: [[1, 10, 'Thắng.'], [0, 0, 'Nó nói có một chữ mà đau ghê.']],
    up: ['Mỏ Than kéo cả mỏ lên rồi! Đất rung nha bà con!'], down: ['Mỏ Than xếp mười người trước khung thành. Muỗi cũng khó qua!'],
  },
  anhden: {
    about: 'Lúc nào cũng tưởng có máy quay. Kỹ thuật cá nhân, nhiều chiêu nhất giải.', hint: 'Đứa nào cũng ba xạo, nghe khịa thì hiểu ngược. Để dành khí thế mà phòng thủ.',
    tell: {
      slide: ['Cảnh này quay một lần ăn luôn nha!', 'Xoạc nè, nhớ quay cận mặt!'], clamp: ['Đôi chân này quý lắm, khép cho chắc!'], stand: ['Ánh sáng đang đẹp, tao đứng yên cho họ quay.', 'Góc này lên hình đẹp, không đi đâu hết!'],
      dribble: ['Mời xem tiết mục: lướt qua khán giả!', 'Nhạc đâu? Lên nhạc tao mới rê!'], meg: ['Khép chân lại, lên hình xấu lắm!… À thôi cứ để vậy.'], flick: ['Nhìn lên máy quay trên kia, cười cái coi!'],
      power: ['Cú này lên trang nhất ngày mai!'], chip: ['Quay chậm nha, bóng bay mới đẹp.'], fake: ['Sút thật! Không diễn! Danh dự diễn viên!'],
      dive: ['Cú bay này tao tập trước gương cả tuần!'], stay: ['Tao đứng tạo dáng, mày sút nhanh giùm.'], rush: ['Máy quay theo tao! Cảnh rượt đuổi!'],
      left: ['Chiếu đèn góc này giùm {}', 'Khán giả bên {} chuẩn bị vỗ tay nha!'], right: ['Chiếu đèn góc này giùm {}', 'Khán giả bên {} chuẩn bị vỗ tay nha!'], mid: ['Chính giữa sân khấu, chỗ của ngôi sao!'],
      gleft: ['Cú bay để đời sẽ ở bên này {}'], gright: ['Cú bay để đời sẽ ở bên này {}'], gmid: ['Đứng giữa cho dễ lên hình!'],
    },
    chat: ['Tóc tao còn đẹp không?', 'Quay bên trái, bên trái đẹp hơn!', 'Khán giả đâu, vỗ tay đi chứ!', 'Cảnh vừa rồi quay lại được không?', 'Ai cầm gương của tao?', 'Đợi chút, tao chưa sẵn sàng lên hình!'],
    open: [
      [[1, 8, 'Khoan! Quay lại cảnh tụi mày bước vào, lần này ngạc nhiên hơn chút!'], [0, 0, 'Ai đang quay đâu?'], [1, 8, 'Luôn luôn có người quay. Trong lòng tao.']],
      [[1, 10, 'Muốn chữ ký không? Tao ký sẵn năm trăm tấm rồi.'], [0, 8, 'Gói bánh mì được không?'], [1, 10, '…Giấy xịn đó nha!']],
      [[1, 0, 'Tóc tao xịt keo hai tiếng, đứa nào sút trúng đầu là đền!'], [0, 10, 'Tao nhắm đúng cái đầu được chưa?'], [1, 0, '…Nhắm góc đi. Góc nào cũng được.']],
    ],
    half: [[[1, 8, 'Giờ nghỉ, mời xem quảng cáo.'], [0, 7, 'Quảng cáo gì?'], [1, 8, 'Tao.']], [[1, 5, 'Hiệp hai tao đổi kiểu tóc.'], [0, 0, 'Đổi kiểu đá thì hơn!']]],
    won: [[1, 8, 'Cắt! Kịch bản đâu có ghi tao thua!'], [0, 8, 'Còn phần hai, phần hai mày thua tiếp.'], [1, 8, '…Phần hai có bán vé không?']],
    lost: [[1, 8, 'Cảm ơn khán giả! Cảm ơn mẹ, cảm ơn cây lược!'], [0, 0, 'Đá lại. Lần này cắt hết cảnh của nó.']],
    up: ['Ánh Đèn lên sân khấu hết rồi! Ai canh nhà không biết!'], down: ['Ánh Đèn lui vào cánh gà, chắc đi dặm phấn.'],
  },
  dinhthap: {
    about: 'Tính toán mọi thứ, ghi chép thói quen của bạn và đổi sơ đồ giữa trận.', hint: 'Đừng chọn mãi một thẻ. Thấy họ đổi sơ đồ thì đổi thế trận theo.',
    tell: {
      slide: ['Xác suất tao xoạc: chín mươi hai phẩy bốn phần trăm.'], clamp: ['Khoảng cách hai đầu gối: bằng không. Đã đo.'], stand: ['Vật đang đứng yên thì cứ đứng yên. Sách ghi vậy.'],
      dribble: ['Đường ngắn nhất là đi vòng qua mày.'], meg: ['Hai chân mày tạo góc bốn mươi độ. Đủ rồi.'], flick: ['Đường cong này tao vẽ hồi lớp bảy.'],
      power: ['Lực bằng khối lượng nhân… thôi né đi.'], chip: ['Vận tốc nhỏ, kết quả lớn.'], fake: ['Kết luận: tao sẽ sút. Chứng minh xong.'],
      dive: ['Tao tính rồi, bay là vừa.'], stay: ['Đứng giữa là trung bình cộng của hai góc.'], rush: ['Tao ra, góc sút của mày còn mười một độ.'],
      left: ['Theo tính toán thì bên này tối ưu {}', 'Xác suất bên {} là sáu mươi hai phần trăm.'], right: ['Theo tính toán thì bên này tối ưu {}', 'Xác suất bên {} là sáu mươi hai phần trăm.'], mid: ['Trung điểm của khung thành. Dễ nhớ.'],
      gleft: ['Góc tới hạn nằm bên {}, đã chứng minh.'], gright: ['Góc tới hạn nằm bên {}, đã chứng minh.'], gmid: ['Đứng giữa thì hai bên cách đều nhau.'],
    },
    chat: ['Sai số cho phép là hai phần trăm.', 'Ai lấy thước của tao?', 'Theo bảng ba, cột bốn…', 'Gió này làm tròn được không?', 'Mai thi rồi mà còn đá banh.', 'Ghi vào: số bảy hay vấp chân trái.'],
    open: [
      [[1, 8, 'Theo tính toán, tụi tao thắng ba phẩy hai trên không phẩy sáu.'], [0, 0, 'Phẩy hai bàn là ghi kiểu gì?'], [1, 8, '…Để tao tính lại.']],
      [[1, 6, 'Đề bài: hai mươi hai người, một trái bóng. Tìm người thắng.'], [0, 5, 'Đề thiếu dữ kiện: gió cấp ba!'], [1, 6, '…Ủa, nó nói đúng.']],
      [[1, 10, 'Tao chưa bao giờ dưới mười điểm.'], [0, 7, 'Tên mày là Điểm mà, ai dám trừ.'], [1, 10, '…Cũng có lý.']],
    ],
    half: [[[1, 8, 'Số liệu hiệp một rất đẹp. Để tao vẽ biểu đồ.'], [0, 4, 'Biểu đồ bánh hả? Bánh gì?']], [[1, 6, 'Hiệp hai dùng phương án B.'], [0, 7, 'Phương án A đâu?'], [1, 6, 'Con chó tha mất rồi.']]],
    won: [[1, 8, 'Vô lý. Tao tính hết rồi mà. Thiếu biến số nào?'], [0, 0, 'Thiếu con Vện.'], [1, 8, '…Con Vện. Ghi vào, tụi bây.']],
    lost: [[1, 6, 'Kết quả khớp với tính toán. Sai số bằng không.'], [0, 5, 'Cho tao chép với… à nhầm, đá lại!']],
    up: ['Đỉnh Tháp dồn lên theo đúng công thức!'], down: ['Đỉnh Tháp lùi về kiểm tra lại đáp số.'], form: ['Đỉnh Tháp đổi sơ đồ! Họ vừa giơ tấm bảng, trên đó toàn dấu căn.', 'Đỉnh Tháp đổi đội hình lần nữa. Loa phường xin phép chóng mặt.'],
  },
};

/** Màn nâng cúp cuối giải. */
export const FINALE: Talk = [[0, 0, 'Cúp nè tụi bây! Cúp Trái Dừa Vàng!'], [0, 4, 'Ủa… bên trong có nước không?'], [0, 2, 'ĐỪNG KHUI CÁI CÚP!'], [0, 4, '…Ngọt lắm. Uống miếng không?']];
/** Giờ nghỉ của riêng Bến Gió, gặp đội nào cũng dùng được. */
export const HALF_HOME: Talk[] = [
  [[0, 4, 'Ai ăn bánh mì của tao?'], [0, 2, 'Tao đâu có biết… *nhồm nhoàm*'], [0, 0, 'Tập trung! Ra sân! Bánh mì tính sau!']],
  [[0, 8, 'Tao có hai chiếc vớ khác màu, hên lắm!'], [0, 5, 'Theo luật thì… thôi bỏ đi.']],
  [[0, 3, 'Sau khung thành có tiếng gì đó. Hay là ma?'], [0, 9, '…'], [0, 3, 'VŨ! Đừng đứng im lặng sau lưng tao!']],
];
