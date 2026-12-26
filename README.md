# Bến Gió FC

Game bóng đá học đường 3D trên trình duyệt, ưu tiên điện thoại cầm ngang. Dự án cá nhân, trường, nhân vật, lời thoại, hình và tiếng đều sáng tác riêng.

Chơi tại https://ben-gio-fc.vercel.app

## Chạy

```
npm install
npm run dev      # chơi tại máy
npm test         # kiểm tra lõi mô phỏng
npm run build    # đóng gói vào dist/
```

## Trận đấu

- Đội hình sáu trường, lối đá, chỉ số, tính cách, tuyệt chiêu: `src/data/squads.ts`. Lời thoại chung và loa phường: `src/match/lines.ts`. Giọng riêng của từng trường (câu khịa, đối đáp trước, giữa và sau trận): `src/match/voices.ts`. Sửa ba tệp này là đổi được phần lớn chất hài.
- Lõi trận (không hình): `src/sim/match`. Đạo diễn góc máy, đạo cụ, phản ứng: `src/match/show.ts`. Động tác té ngã: `src/character/gags.ts`.
- Cân bằng: `node tools/league.ts 100` cho máy đá với máy; `node tools/league.ts 60 150 mid 0.4` có người chơi giả (độ khó, tay nghề).

### Phạm lỗi

- Luật: `src/sim/match/foul.ts`. Xoạc trúng người thì có xác suất bị thổi (`risk`): từ sau lưng dễ dính nhất, chạm bóng trước thì hay được bỏ qua. Lỗi giữa sân đá lại ngay; gần khung thành là sút phạt có hàng rào ba người; trong vòng cấm là phạt đền.
- Xoạc sau lưng hoặc phá pha ngon ăn thì bị ghi sổ. Có tên hai lần thì ra góc sân đứng khoanh tay 20 giây (`FOUL.stand`), đội đá thiếu người. Màn hỏi tội đầy đủ cách nhau ít nhất 40 giây (`FOUL.rest`), chạm màn hình để bỏ qua.
- Thầy giám thị Nghiêm chỉ có hình, không nằm trong lõi trận: `src/match/referee.ts`. Lời của thầy và của thủ phạm: `REF_SAY` trong `src/match/lines.ts`.

### Luân lưu

- `src/sim/match/pens.ts`: năm lượt rồi đá từng cặp. Dùng khi hiệp phụ vẫn hòa, và là kiểu chơi riêng ở màn chuẩn bị.
- Người sút chọn góc, thủ môn chọn hướng bay, rồi hai bên cùng canh nhịp. Trật hướng thì gần như chắc vào (`penChance` trong `shots.ts`). Trái và phải luôn tính theo mắt người đang bấm (`MIRROR`, `CATCH` trong `squads.ts`).
- Máy khịa một câu trước khi sút hoặc bay, thật hay xạo tùy tính cách. Nó nhớ thói quen của người chơi (`habits` trong `duel.ts`).
- Phạt đền và sút phạt trong trận dùng chung phần này (`startPen`).

### Xem lại bàn thắng

- `src/match/replay.ts`: `Tape` luôn nhớ hơn năm giây vừa đá, mỗi nhịp ghi dáng 22 người và đường bóng; `Reel` chiếu lại hai góc quay chậm. Góc máy nằm trong nhánh `replay` của `src/render/cameraRig.ts`.
- Thời gian ăn mừng và chiếu lại là `CHEER` trong `state.ts`, thuộc lõi trận để hai máy cùng giao bóng một lúc.

### Sân khách và trò quậy

- Sáu sân: Bến Gió và sân của năm trường. Mỗi sân khách là một tệp trong `src/render/venues/`, chỉ tải khi cần; đồ dùng chung (ghế, núi, nước, đèn, chim, sương) nằm trong `venues/kit.ts`. Trời, nắng, màu cỏ: `src/render/mood.ts`.
- Mỗi sân khách có một trò quậy ảnh hưởng tới trận: tàu chạy qua làm đất rung và bóng nảy lung tung, trâu đi ngang sân, cúp điện, vòi tưới bật làm cỏ trơn, gió giật thổi lệch bóng bổng. Luật nằm trong lõi trận (`src/sim/match/prank.ts`), hai đội cùng chịu như nhau và hai máy thấy cùng một lúc.
- Loa phường, lời đối đáp và tiếng kêu của từng sân: `src/match/grounds.ts`.
- Giải đấu luôn đá ở sân đối thủ. Đá nhanh và phòng hai người thì tự chọn. Thêm `?venue=mothan` vào địa chỉ để xem thử một sân.

### Bài nhập môn

- `src/match/lesson.ts`: chín bước, chạy trên lõi trận thật nên học sao đá vậy. Mỗi bước là một mục trong `plan()`: dựng cảnh (`set`), nút nào được bấm (`allow`), làm được gì thì qua (`ok`), hỏng thì nói vì sao (`miss`).
- Cờ `tutor` của trận bật lên thì làm đúng động tác là chắc chắn ăn, không ai cướp bóng, không thổi lỗi. Bố cục hai nút bỏ bài chọc khe và học áp sát thay cho xoạc.
- Vòng sáng và mũi tên chỉ chỗ: `src/render/beacon.ts`.

## Giải Mùa Hè

- Luật giải, bảy bài tập, giá điểm, chiêu mở theo vòng, học lỏm, mã lưu 20 ký tự: `src/cup/cup.ts` (không dính giao diện, có bài thử). Màn hình: `src/cup/screen.ts`. Tiểu phẩm lúc tập: `src/cup/skits.ts`.
- Trận trong giải bắt buộc phân thắng bại: hòa thì đá hiệp phụ bàn thắng vàng (`golden` trong `makeMatch`), vẫn hòa thì luân lưu.
- Lối đá của đối thủ là các hệ số `Style` trong `squads.ts`; chúng chỉ đổi cách máy quyết định, không cộng chỉ số ngầm. Đỉnh Tháp đổi sơ đồ giữa trận (`FORMS`, hàm `reform`).
- Màn diễn của chiêu đội bạn: `src/match/stunts.ts`. Đạo cụ và phụ kiện đội đầu: `src/render/gagProps.ts`. Áo đấu và bảng màu từng trường: `src/character/look.ts`.
- Cân bằng: `node tools/season.ts 14 150 mid 0.4` cho người chơi giả đá trọn giải, có thưởng điểm và tập luyện thật; `node tools/league.ts 60 150 mid 0.4 0 full mothan 3` đá với một trường, cộng sẵn 3 điểm chỉ số.

### Thêm một trường mới

1. Thêm đội hình (đúng thứ tự vị trí như `SQUAD_GAXEP`) và lối đá trong `squads.ts`, rồi thêm vào `RIVALS`, `LADDER`.
2. Thêm giọng trong `voices.ts`, áo trong `look.ts`, mười một khuôn mặt trong `rivals.ts`, lời kỷ yếu trong `yearbook.ts`, phù hiệu trên áo trong `kit.ts`, huy hiệu trong `src/ui/crest.ts`, phụ kiện (nếu có) trong `GEAR_OF` của `src/game.ts`.
3. Sân khách: một tệp trong `src/render/venues/`, trời và nắng trong `mood.ts`, trò quậy trong `PRANK_OF` của `prank.ts`, lời của sân trong `grounds.ts`.
4. Chiêu mới: khai báo trong `MOVES`, câu hô trong `MOVE_SAY`, màn diễn trong `stunts.ts`, kiểu té của nạn nhân trong `loserGag` của `duel.ts`. Chạy `npm test`: thiếu gì bài thử sẽ báo.

## Điều khiển

- `src/input/input.ts` gom cảm ứng, vuốt, bàn phím, tay cầm thành một trạng thái nhập; `src/sim/match/human.ts` biến nó thành thao tác trong trận.
- Qua người, xoạc: `src/sim/match/skill.ts` và `src/sim/trick.ts`. Sút liền mạch: `startLive` trong `src/sim/match/shots.ts`. Chọc khe, tạt: `src/sim/match/ai.ts`.
- Bảng nút cho người chơi đọc: `src/ui/guide.ts`. Đổi thao tác thì sửa cả bảng này.
- Cân bằng có thao tác nâng cao: `node tools/league.ts 40 150 mid 0.5 0.6 off` (tay nghề, mức dùng thao tác nâng cao, kiểu dừng hình).

## Đá 2 người trên hai điện thoại

Mỗi máy tự chạy trọn một trận giống hệt nhau, hai máy chỉ gửi cho nhau nút bấm (8 byte mỗi nhịp). Vì vậy đường truyền rất nhẹ, và trận không bao giờ "mỗi máy thấy một kiểu".

- Gặp nhau: máy thứ nhất tạo phòng, hiện mã QR và bốn số; máy thứ hai quét hoặc gõ số. Hai máy được máy chủ phòng giới thiệu cho nhau rồi nối thẳng bằng WebRTC. Không nối thẳng được thì mọi thứ đi vòng qua máy chủ phòng. Mã: `src/net/link.ts` (đường nối), `server/rooms.js` (phòng), `api/ws.js` (hàm Vercel).
- Chạy khớp: `src/net/lockstep.ts`. Bước nào có đủ nút của cả hai người mới chạy; nút bấm được dời trễ 2 tới 16 nhịp, tự chỉnh theo mạng. Cứ 120 nhịp hai máy so dấu vân tay của trận, lệch thì máy vào phòng lấy lại trận của chủ phòng (`src/sim/match/copy.ts`).
- Vì hai máy phải tính ra cùng một số, mọi thứ trong `src/sim` chỉ được dùng `sin`, `cos`, `atan2`, `hypot`, `exp` của `src/sim/math.ts` và số ngẫu nhiên của `m.rng`. Không gọi `Math.sin`, `Math.random` hay đồng hồ ở đó: hai trình duyệt có thể ra số khác nhau ở chữ số cuối.
- Người chơi làm gì mà đổi được trận đấu thì phải đi qua `Order` trong `src/net/frame.ts`. Màn diễn, âm thanh, lời thoại thì mỗi máy tự diễn.
- Mỗi người cầm một bàn điều khiển `m.pads[0]` và `m.pads[1]`. Máy cầm đội khách xoay cả sân nửa vòng để đội mình luôn đá sang phải.
- Luật riêng: cả hai cùng chọn thẻ kín, chọn xong được khịa một câu; cú sút thì cả người sút lẫn thủ môn đều phải canh nhịp; hòa thì đá hiệp phụ bàn thắng vàng rồi luân lưu. Chỉ số hai đội được kéo lại ngang nhau trong `src/data/even.ts`.
- Thử tại máy: `npm run build` rồi `node tools/serve.mjs 5300`, mở hai cửa sổ. Cân sức: `node tools/duo.ts 100`. Bài thử mạng xấu nằm trong `tests/duo.test.ts`.

## Đưa lên Vercel

`vercel.json` đã khai báo đủ: dựng bằng Vite, máy chủ phòng đặt ở Singapore. Kho `zenesiz/ben-gio-fc` đã nối với Vercel: đẩy mã lên nhánh `main` là trang tự lên bản mới sau khoảng nửa phút. Đổi tên miền thì sửa `SITE` trong `src/duo/screen.ts`.

Cảm ứng trục trặc trên máy nào thì mở `/cham.html` trên máy đó: trang này dùng đúng bộ theo dõi ngón tay của game (`src/input/fingers.ts`), vẽ ra những gì máy thật sự báo về và nói hỏng ở luồng nào.

Khó vào phòng thì mở `/mang.html`: trang này tự tạo phòng rồi tự vào phòng mười lượt, báo từng lượt mất bao lâu và có nối thẳng được không.

## Tạo hình nhân vật

Chỉ Hải có tóc làm trong VRoid. 65 người còn lại dùng chung khuôn mặt gốc rồi được nặn và làm tóc bằng mã lúc nạp, nên không phải tải thêm tệp nào.

- Khai báo từng người: Bến Gió trong `src/character/look.ts` (`BENGIO`), các trường bạn trong `src/character/rivals.ts` (bảng `ROWS`, một dòng một người).
- `src/character/groom.ts`: thợ làm tóc. `lock` là lọn mọc tự do theo hướng và trọng lực, `trail` là lọn đi qua các mốc [kinh độ, vĩ độ, cách da đầu], `shell`, `ball`, `loft` là khối liền. Kiểu tóc nằm trong `hairs.ts` (Bến Gió) và `hairsRival.ts`.
- `src/character/mold.ts`: nặn mặt (hàm, cằm, má, mắt, mày, mũi, miệng, tai). Biểu cảm tính lại theo khuôn mặt mới. `temper` pha sẵn nét mặt mặc định theo tính cách.
- `src/character/fringe.ts`: vẽ bóng mái tóc đổ lên trán của từng người, một lần lúc nạp.
- `src/character/wear.ts`: phụ kiện (khăn rằn, dây tỏi, kính, còi, mũ trưởng tàu...) và miếng dán trên mặt. Màu nằm trong đỉnh nên không tốn thêm lượt vẽ.
- `src/character/portrait.ts`: chụp chân dung từ mô hình 3D cho bảng tên, thẻ đối đầu và trang Kỷ yếu. Lời kỷ yếu: `src/data/yearbook.ts`.
- `src/character/photo.ts`: dáng đứng của cả đội ở màn hình chính.

Đổi mẫu gốc trong VRoid (nền Masc, áo phông trắng, quần đùi, giày Basketball Sneakers, xuất VRM 1.0, các mục giảm đa giác để 0): `node tools/vrm/convert.ts duong/dan/Hai.vrm hai`, kết quả nằm trong `public/char/`. Xem nhanh bằng `viewer2.html` khi đang chạy `npm run dev`.

## Cấu trúc

- `src/sim`: lõi mô phỏng 60 nhịp mỗi giây, không dính đồ họa; `src/sim/match` là trận 11 đấu 11.
- `src/character`: xương, động tác, mặt mũi, áo đấu.
- `src/render`: sáu sân bóng, trời, camera, vật liệu hoạt hình.
- `tools`: bộ đổi VRM và các kịch bản chụp ảnh kiểm tra.
