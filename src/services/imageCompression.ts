const MAX_DIMENSION = 800;
const QUALITY = 0.7;

/**
 * Redimensiona la imagen en un <canvas> oculto (máx. 800px en el lado mayor)
 * y la comprime en WebP (con respaldo automático JPEG) a calidad 0.7.
 */
export async function compressImageFile(file: File): Promise<string> {
  const bitmapOrImg = await loadImage(file);
  const srcWidth = bitmapOrImg.width;
  const srcHeight = bitmapOrImg.height;

  let targetWidth = srcWidth;
  let targetHeight = srcHeight;

  if (srcWidth > MAX_DIMENSION || srcHeight > MAX_DIMENSION) {
    if (srcWidth >= srcHeight) {
      targetWidth = MAX_DIMENSION;
      targetHeight = Math.round((srcHeight * MAX_DIMENSION) / srcWidth);
    } else {
      targetHeight = MAX_DIMENSION;
      targetWidth = Math.round((srcWidth * MAX_DIMENSION) / srcHeight);
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, targetWidth);
  canvas.height = Math.max(1, targetHeight);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('No se pudo inicializar el lienzo de compresión.');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmapOrImg, 0, 0, canvas.width, canvas.height);

  if ('close' in bitmapOrImg && typeof bitmapOrImg.close === 'function') {
    bitmapOrImg.close();
  }

  // Try WebP first, fall back to JPEG if unsupported
  const webpDataUrl = canvas.toDataURL('image/webp', QUALITY);
  if (webpDataUrl.startsWith('data:image/webp')) {
    return webpDataUrl;
  }
  return canvas.toDataURL('image/jpeg', QUALITY);
}

function loadImage(file: File): Promise<HTMLImageElement | ImageBitmap> {
  if (typeof createImageBitmap === 'function') {
    return createImageBitmap(file).catch(() => loadViaHtmlImage(file));
  }
  return loadViaHtmlImage(file);
}

function loadViaHtmlImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('No se pudo leer la imagen seleccionada.'));
    };
    img.src = url;
  });
}

export function estimateDataUrlSizeKB(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  return Math.round((base64.length * 3) / 4 / 1024);
}
