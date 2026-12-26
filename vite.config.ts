import { defineConfig } from 'vite';

// base './' để cùng một bản dựng chạy được ở mọi đường dẫn (Vercel, trang xem thử…)
const stamp = new Date().toISOString().slice(0, 16).replace(/[-:]/g, '').replace('T', '.');

export default defineConfig({
  base: './',
  define: { __BUILD__: JSON.stringify(`0.1.0+${stamp}`) },
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 900,
    modulePreload: { polyfill: false },
    // Hai trang tự kiểm tra, chỉ dùng trên Vercel: mang.html thử đường nối hai máy, cham.html thử cảm ứng
    rollupOptions: { input: ['index.html', 'mang.html', 'cham.html'] },
  },
});
