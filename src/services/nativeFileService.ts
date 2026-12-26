import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const sub = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...sub);
  }
  return btoa(binary);
}

async function blobToBase64(blob: Blob): Promise<string> {
  try {
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = String(reader.result || '');
        const idx = result.indexOf(',');
        resolve(idx >= 0 ? result.slice(idx + 1) : result);
      };
      reader.onerror = () => reject(reader.error || new Error('No se pudo leer el archivo.'));
      reader.readAsDataURL(blob);
    });
  } catch {
    const buffer = await blob.arrayBuffer();
    return arrayBufferToBase64(buffer);
  }
}

export function isNativeAndroid(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export interface SaveOrShareOptions {
  filename: string;
  blob: Blob;
  mimeType?: string;
  title?: string;
  share?: boolean;
}

export interface SaveOrShareResult {
  filename: string;
  shared: boolean;
  native: boolean;
  canceled?: boolean;
  savedPath?: string;
}

/**
 * Guarda y/o comparte un archivo tanto en el APK nativo Android (Capacitor)
 * como en navegadores web / PWA.
 */
export async function saveOrShareFile({
  filename,
  blob,
  mimeType = 'application/octet-stream',
  title,
  share = false,
}: SaveOrShareOptions): Promise<SaveOrShareResult> {
  const safeName = String(filename || 'archivo').replace(/[\\/:*?"<>|]+/g, '-');
  const fileBlob = blob.type ? blob : new Blob([blob], { type: mimeType });

  if (isNativeAndroid()) {
    const base64Data = await blobToBase64(fileBlob);

    const cacheRes = await Filesystem.writeFile({
      path: safeName,
      data: base64Data,
      directory: Directory.Cache,
      recursive: true,
    });

    // Copia persistente en Documentos/TrasteroQR (o fallback en Data)
    let savedPath = '';
    try {
      await Filesystem.writeFile({
        path: `TrasteroQR/${safeName}`,
        data: base64Data,
        directory: Directory.Documents,
        recursive: true,
      });
      savedPath = `Documentos/TrasteroQR/${safeName}`;
    } catch {
      try {
        await Filesystem.writeFile({
          path: `TrasteroQR/${safeName}`,
          data: base64Data,
          directory: Directory.Data,
          recursive: true,
        });
      } catch {
        // Ignorar si tampoco se puede escribir copia interna
      }
    }

    try {
      await Share.share({
        title: title || safeName,
        files: [cacheRes.uri],
        dialogTitle: share ? 'Compartir archivo' : 'Abrir o guardar archivo',
      });
      return { filename: safeName, shared: true, native: true, savedPath };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/cancel/i.test(msg)) {
        return {
          filename: safeName,
          shared: false,
          canceled: true,
          native: true,
          savedPath,
        };
      }
      if (savedPath) {
        return { filename: safeName, shared: false, native: true, savedPath };
      }
      throw err;
    }
  }

  if (share && typeof navigator !== 'undefined' && navigator.share && navigator.canShare) {
    const file = new File([fileBlob], safeName, { type: mimeType || fileBlob.type });
    if (navigator.canShare({ files: [file] })) {
      await navigator.share({
        title: title || safeName,
        files: [file],
      });
      return { filename: safeName, shared: true, native: false };
    }
  }

  const url = URL.createObjectURL(fileBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = safeName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return { filename: safeName, shared: false, native: false };
}
