# Bến Gió FC

Game bóng đá học đường 3D trên trình duyệt, ưu tiên điện thoại cầm ngang. Dự án cá nhân.

## Chạy

```
npm install
npm run dev      # chơi tại máy
npm test         # kiểm tra lõi mô phỏng
npm run build    # đóng gói vào dist/
```

## Thêm hoặc sửa nhân vật

1. Tạo hình trong VRoid Studio (nền Masc, áo phông trắng, quần đùi, giày Basketball Sneakers), xuất VRM 1.0, giữ nguyên các mục giảm đa giác ở 0.
2. Khai báo màu da, tóc, mắt, số áo trong `src/character/look.ts` với một mã riêng, ví dụ `hai`.
3. Đổi sang tệp của game: `node tools/vrm/convert.ts duong/dan/Hai.vrm hai`. Kết quả nằm trong `public/char/`.
4. Xem nhanh bằng `viewer2.html` khi đang chạy `npm run dev`.

VRoid chỉ quyết định hình khối. Màu da, tóc, mắt, áo đấu, tất, giày do mã tô, nên đổi đội không cần xuất lại.

## Cấu trúc

- `src/sim`: lõi mô phỏng 60 nhịp mỗi giây, không dính đồ họa.
- `src/character`: xương, động tác, mặt mũi, áo đấu.
- `src/render`: sân, trời, bến cảng, camera, vật liệu hoạt hình.
- `tools`: bộ đổi VRM và các kịch bản chụp ảnh kiểm tra.
