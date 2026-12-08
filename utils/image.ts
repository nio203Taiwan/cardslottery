const loadImage = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = reject;
  img.src = src;
});

function toJpeg(img: CanvasImageSource, w: number, h: number, maxSide: number, quality: number): string {
  const scale = Math.min(1, maxSide / Math.max(w, h));
  const cw = Math.round(w * scale), ch = Math.round(h * scale);
  const canvas = document.createElement('canvas');
  canvas.width = cw; canvas.height = ch;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 無法使用');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, cw, ch);
  ctx.drawImage(img, 0, 0, cw, ch);
  return canvas.toDataURL('image/jpeg', quality);
}

// 匯入時壓縮成顯示用版本（長邊 1600px 對 1080p 投影已足夠，並可放大朗讀）
export async function compressFile(file: File, maxSide = 1600, quality = 0.82): Promise<string> {
  if ('createImageBitmap' in window) {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions);
      const out = toJpeg(bmp, bmp.width, bmp.height, maxSide, quality);
      bmp.close();
      return out;
    } catch { /* 部分格式不支援，改用 Image */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    return toJpeg(img, img.naturalWidth, img.naturalHeight, maxSide, quality);
  } finally {
    URL.revokeObjectURL(url);
  }
}

// 送 AI 用的小圖：長邊 1024px，約 100–200KB
export async function downscale(dataUrl: string, maxSide = 1024, quality = 0.8): Promise<string> {
  const img = await loadImage(dataUrl);
  return toJpeg(img, img.naturalWidth, img.naturalHeight, maxSide, quality);
}

export const cardId = (f: File) => `${f.name}_${f.size}_${f.lastModified}`;
