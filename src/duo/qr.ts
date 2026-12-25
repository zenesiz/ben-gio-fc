import qrcode from 'qrcode-generator';

/** Vẽ mã QR nét căng, chừa lề trắng bốn ô để camera nào cũng bắt được. */
export function drawCode(c: HTMLCanvasElement, text: string): void {
  const q = qrcode(0, 'M'); q.addData(text); q.make(); const n = q.getModuleCount(), k = Math.floor(560 / (n + 8)), s = k * (n + 8), g = c.getContext('2d')!; c.width = c.height = s; g.fillStyle = '#fff'; g.fillRect(0, 0, s, s); g.fillStyle = '#17324d';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) g.fillRect((x + 4) * k, (y + 4) * k, k, k);
}

/** Mở camera sau và đọc mã tới khi `hit` nhận. Trả về hàm tắt. Bộ đọc chỉ tải về lúc cần. */
export async function readCode(v: HTMLVideoElement, hit: (text: string) => boolean): Promise<() => void> {
  const [{ default: jsQR }, stream] = await Promise.all([import('jsqr'), navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } } })]);
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true })!; let on = true; v.srcObject = stream; v.muted = true; v.playsInline = true; await v.play();
  const stop = (): void => { on = false; for (const t of stream.getTracks()) t.stop(); v.srcObject = null; };
  const look = (): void => { if (!on) return; if (v.videoWidth) { const w = 520, h = Math.round((w * v.videoHeight) / v.videoWidth); c.width = w; c.height = h; g.drawImage(v, 0, 0, w, h); const r = jsQR(g.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' }); if (r?.data && hit(r.data)) return; } setTimeout(look, 120); }; look(); return stop;
}
