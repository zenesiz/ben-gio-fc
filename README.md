# Bến Gió FC

Game bóng đá học đường 3D trên trình duyệt, ưu tiên điện thoại cầm ngang. Dự án cá nhân, trường, nhân vật, lời thoại, hình và tiếng đều sáng tác riêng.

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

## Giải Mùa Hè

- Luật giải, bảy bài tập, giá điểm, chiêu mở theo vòng, học lỏm, mã lưu 20 ký tự: `src/cup/cup.ts` (không dính giao diện, có bài thử). Màn hình: `src/cup/screen.ts`. Tiểu phẩm lúc tập: `src/cup/skits.ts`.
- Trận trong giải bắt buộc phân thắng bại: hòa thì đá hiệp phụ bàn thắng vàng (`golden` trong `makeMatch`).
- Lối đá của đối thủ là các hệ số `Style` trong `squads.ts`; chúng chỉ đổi cách máy quyết định, không cộng chỉ số ngầm. Đỉnh Tháp đổi sơ đồ giữa trận (`FORMS`, hàm `reform`).
- Màn diễn của chiêu đội bạn: `src/match/stunts.ts`. Đạo cụ và phụ kiện đội đầu: `src/render/gagProps.ts`. Áo đấu và bảng màu từng trường: `src/character/look.ts`.
- Cân bằng: `node tools/season.ts 14 150 mid 0.4` cho người chơi giả đá trọn giải, có thưởng điểm và tập luyện thật; `node tools/league.ts 60 150 mid 0.4 0 full mothan 3` đá với một trường, cộng sẵn 3 điểm chỉ số.

### Thêm một trường mới

1. Thêm đội hình (đúng thứ tự vị trí như `SQUAD_GAXEP`) và lối đá trong `squads.ts`, rồi thêm vào `RIVALS`, `LADDER`.
2. Thêm giọng trong `voices.ts`, áo và bảng màu trong `look.ts`, huy hiệu trong `src/ui/crest.ts`, phụ kiện (nếu có) trong `GEAR_OF` của `src/game.ts`.
3. Chiêu mới: khai báo trong `MOVES`, câu hô trong `MOVE_SAY`, màn diễn trong `stunts.ts`, kiểu té của nạn nhân trong `loserGag` của `duel.ts`. Chạy `npm test`: thiếu gì bài thử sẽ báo.

## Điều khiển

- `src/input/input.ts` gom cảm ứng, vuốt, bàn phím, tay cầm thành một trạng thái nhập; `src/sim/match/human.ts` biến nó thành thao tác trong trận.
- Qua người, xoạc: `src/sim/match/skill.ts` và `src/sim/trick.ts`. Sút liền mạch: `startLive` trong `src/sim/match/shots.ts`. Chọc khe, tạt: `src/sim/match/ai.ts`.
- Bảng nút cho người chơi đọc: `src/ui/guide.ts`. Đổi thao tác thì sửa cả bảng này.
- Cân bằng có thao tác nâng cao: `node tools/league.ts 40 150 mid 0.5 0.6 off` (tay nghề, mức dùng thao tác nâng cao, kiểu dừng hình).

## Thêm hoặc sửa nhân vật

1. Tạo hình trong VRoid Studio (nền Masc, áo phông trắng, quần đùi, giày Basketball Sneakers), xuất VRM 1.0, giữ nguyên các mục giảm đa giác ở 0.
2. Khai báo màu da, tóc, mắt, số áo trong `src/character/look.ts` với một mã riêng, ví dụ `hai`.
3. Đổi sang tệp của game: `node tools/vrm/convert.ts duong/dan/Hai.vrm hai`. Kết quả nằm trong `public/char/`.
4. Xem nhanh bằng `viewer2.html` khi đang chạy `npm run dev`.

VRoid chỉ quyết định hình khối. Màu da, tóc, mắt, áo đấu, tất, giày do mã tô, nên đổi đội không cần xuất lại.

## Cấu trúc

- `src/sim`: lõi mô phỏng 60 nhịp mỗi giây, không dính đồ họa; `src/sim/match` là trận 11 đấu 11.
- `src/character`: xương, động tác, mặt mũi, áo đấu.
- `src/render`: sân, trời, bến cảng, camera, vật liệu hoạt hình.
- `tools`: bộ đổi VRM và các kịch bản chụp ảnh kiểm tra.
