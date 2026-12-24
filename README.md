# Bến Gió FC

Game bóng đá học đường 3D trên trình duyệt, ưu tiên điện thoại cầm ngang. Dự án cá nhân.

## Chạy

```
npm install
npm run dev      # chơi tại máy
npm test         # kiểm tra lõi mô phỏng
npm run build    # đóng gói vào dist/
```

## Trận đấu

- Luật, chỉ số, tính cách, tuyệt chiêu: `src/data/squads.ts`. Lời thoại và loa phường: `src/match/lines.ts`. Sửa hai tệp này là đổi được phần lớn chất hài.
- Lõi trận (không hình): `src/sim/match`. Đạo diễn góc máy, đạo cụ, phản ứng: `src/match/show.ts`. Động tác té ngã: `src/character/gags.ts`.
- Cân bằng: `node tools/league.ts 100` cho máy đá với máy; `node tools/league.ts 60 150 mid 0.4` có người chơi giả (độ khó, tay nghề).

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
