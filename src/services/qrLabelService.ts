import QRCode from 'qrcode';
import { jsPDF } from 'jspdf';
import type { Box } from '../types';
import { saveOrShareFile } from './nativeFileService';

export type PlatePreset = '50x50' | '60x60' | '80x50';
export type MountType = 'flat' | 'holes' | 'slot';

export interface StlPlateOptions {
  preset: PlatePreset;
  baseThickness: number; // mm, e.g. 2.0
  reliefHeight: number; // mm, e.g. 0.8 or 1.0
  mountType: MountType;
}

export const PLATE_DIMENSIONS: Record<PlatePreset, { width: number; height: number; label: string }> = {
  '50x50': { width: 50, height: 50, label: '50 × 50 mm (Compacta)' },
  '60x60': { width: 60, height: 60, label: '60 × 60 mm (Estándar)' },
  '80x50': { width: 80, height: 50, label: '80 × 50 mm (Panorámica)' },
};

// Minimal crisp 5x7 bitmap font for embossed Box ID (uppercase, digits, dash, space)
const FONT_5X7: Record<string, string[]> = {
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['01110', '10000', '11110', '10001', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11100', '10010', '10001', '10001', '10001', '10010', '11100'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
};

export function getQrMatrix(text: string): { size: number; data: Uint8Array } {
  const qr = QRCode.create(text, { errorCorrectionLevel: 'M' });
  return { size: qr.modules.size, data: qr.modules.data };
}

export async function generateQrDataUrl(text: string, width = 320): Promise<string> {
  return QRCode.toDataURL(text, {
    errorCorrectionLevel: 'M',
    margin: 2,
    width,
    color: { dark: '#000000', light: '#ffffff' },
  });
}

/**
 * 1. MODO PAPEL (PDF / A4)
 * Genera una cuadrícula lista para imprimir en A4 (2x4 = 8 etiquetas por hoja)
 * con QR, ID de caja en grande, nombre corto y ubicación física.
 */
export async function downloadA4LabelsPdf(boxes: Box[]): Promise<void> {
  if (boxes.length === 0) return;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = 210;
  const pageH = 297;
  const marginX = 12;
  const marginY = 12;
  const cols = 2;
  const rows = 4;
  const gapX = 6;
  const gapY = 6;
  const cardW = (pageW - marginX * 2 - gapX * (cols - 1)) / cols; // ~90mm
  const cardH = (pageH - marginY * 2 - gapY * (rows - 1)) / rows; // ~63.75mm

  for (let idx = 0; idx < boxes.length; idx++) {
    const posInPage = idx % (cols * rows);
    if (idx > 0 && posInPage === 0) {
      doc.addPage();
    }

    const col = posInPage % cols;
    const row = Math.floor(posInPage / cols);
    const x = marginX + col * (cardW + gapX);
    const y = marginY + row * (cardH + gapY);
    const box = boxes[idx];

    // Cut guide border
    doc.setDrawColor(180, 180, 180);
    doc.setLineDashPattern([2, 2], 0);
    doc.roundedRect(x, y, cardW, cardH, 3, 3, 'S');
    doc.setLineDashPattern([], 0);

    // QR Code on left side of label
    const qrDataUrl = await generateQrDataUrl(box.id, 300);
    const qrSize = Math.min(cardH - 10, 46);
    const qrX = x + 4;
    const qrY = y + (cardH - qrSize) / 2;
    doc.addImage(qrDataUrl, 'PNG', qrX, qrY, qrSize, qrSize);

    // Right column: Large Box ID, short name, physical location
    const textX = qrX + qrSize + 4;
    const maxTextW = x + cardW - textX - 3;

    // Color accent bar
    doc.setFillColor(box.color || '#f59e0b');
    doc.rect(textX, y + 7, maxTextW, 2.2, 'F');

    // Box ID large
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.text(box.id, textX, y + 17, { maxWidth: maxTextW });

    // Short name
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    const nameLines = doc.splitTextToSize(box.name || 'Sin nombre', maxTextW).slice(0, 2);
    doc.text(nameLines, textX, y + 25);

    // Location
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    const locText = box.location ? `Ubic.: ${box.location}` : 'Sin ubicación';
    const locLines = doc.splitTextToSize(locText, maxTextW).slice(0, 2);
    doc.text(locLines, textX, y + 40);

    // Category footer
    doc.setFontSize(7.5);
    doc.setTextColor(120, 120, 130);
    doc.text(box.category || 'Trastero QR', textX, y + cardH - 5, { maxWidth: maxTextW });
  }

  const filename =
    boxes.length === 1
      ? `etiqueta_${boxes[0].id}.pdf`
      : `etiquetas_trastero_${boxes.length}_cajas.pdf`;
  const pdfBlob = doc.output('blob');
  await saveOrShareFile({
    filename,
    blob: pdfBlob,
    mimeType: 'application/pdf',
    title: filename,
    share: true,
  });
}

interface Triangle {
  v1: [number, number, number];
  v2: [number, number, number];
  v3: [number, number, number];
}

function addCuboid(
  tris: Triangle[],
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number
): void {
  // 8 vertices of axis-aligned box
  const p000: [number, number, number] = [x0, y0, z0];
  const p100: [number, number, number] = [x1, y0, z0];
  const p110: [number, number, number] = [x1, y1, z0];
  const p010: [number, number, number] = [x0, y1, z0];
  const p001: [number, number, number] = [x0, y0, z1];
  const p101: [number, number, number] = [x1, y0, z1];
  const p111: [number, number, number] = [x1, y1, z1];
  const p011: [number, number, number] = [x0, y1, z1];

  // Bottom (-Z)
  tris.push({ v1: p000, v2: p010, v3: p110 });
  tris.push({ v1: p000, v2: p110, v3: p100 });
  // Top (+Z)
  tris.push({ v1: p001, v2: p101, v3: p111 });
  tris.push({ v1: p001, v2: p111, v3: p011 });
  // Front (-Y)
  tris.push({ v1: p000, v2: p100, v3: p101 });
  tris.push({ v1: p000, v2: p101, v3: p001 });
  // Back (+Y)
  tris.push({ v1: p010, v2: p011, v3: p111 });
  tris.push({ v1: p010, v2: p111, v3: p110 });
  // Left (-X)
  tris.push({ v1: p000, v2: p001, v3: p011 });
  tris.push({ v1: p000, v2: p011, v3: p010 });
  // Right (+X)
  tris.push({ v1: p100, v2: p110, v3: p111 });
  tris.push({ v1: p100, v2: p111, v3: p101 });
}

function buildBinaryStl(tris: Triangle[], headerText: string): ArrayBuffer {
  const bufferLength = 84 + tris.length * 50;
  const buffer = new ArrayBuffer(bufferLength);
  const view = new DataView(buffer);

  // 80-byte ASCII header
  for (let i = 0; i < 80; i++) {
    view.setUint8(i, i < headerText.length ? headerText.charCodeAt(i) & 0x7f : 32);
  }
  view.setUint32(80, tris.length, true);

  let offset = 84;
  for (const t of tris) {
    // Outward normal = normalize((v2 - v1) x (v3 - v1))
    const ux = t.v2[0] - t.v1[0];
    const uy = t.v2[1] - t.v1[1];
    const uz = t.v2[2] - t.v1[2];
    const vx = t.v3[0] - t.v1[0];
    const vy = t.v3[1] - t.v1[1];
    const vz = t.v3[2] - t.v1[2];

    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;

    view.setFloat32(offset, nx, true);
    view.setFloat32(offset + 4, ny, true);
    view.setFloat32(offset + 8, nz, true);

    view.setFloat32(offset + 12, t.v1[0], true);
    view.setFloat32(offset + 16, t.v1[1], true);
    view.setFloat32(offset + 20, t.v1[2], true);

    view.setFloat32(offset + 24, t.v2[0], true);
    view.setFloat32(offset + 28, t.v2[1], true);
    view.setFloat32(offset + 32, t.v2[2], true);

    view.setFloat32(offset + 36, t.v3[0], true);
    view.setFloat32(offset + 40, t.v3[1], true);
    view.setFloat32(offset + 44, t.v3[2], true);

    view.setUint16(offset + 48, 0, true);
    offset += 50;
  }

  return buffer;
}

/**
 * Construye la placa base con agujeros físicos reales (sin superposiciones)
 * descomponiendo la base en franjas limpias cuando hay ranura o 2 agujeros.
 */
function addBasePlateWithMount(
  tris: Triangle[],
  width: number,
  height: number,
  baseZ: number,
  mountType: MountType
): void {
  if (mountType === 'flat') {
    addCuboid(tris, 0, 0, 0, width, height, baseZ);
    return;
  }

  if (mountType === 'slot') {
    // Top hanging slot: 14mm wide x 4mm tall, 3mm below top edge (Y = height)
    const slotW = 14;
    const slotH = 4;
    const topMargin = 3;
    const slotX0 = (width - slotW) / 2;
    const slotX1 = slotX0 + slotW;
    const slotY1 = height - topMargin;
    const slotY0 = slotY1 - slotH;

    // Bottom main body
    addCuboid(tris, 0, 0, 0, width, slotY0, baseZ);
    // Top strip above slot
    addCuboid(tris, 0, slotY1, 0, width, height, baseZ);
    // Left pillar next to slot
    addCuboid(tris, 0, slotY0, 0, slotX0, slotY1, baseZ);
    // Right pillar next to slot
    addCuboid(tris, slotX1, slotY0, 0, width, slotY1, baseZ);
    return;
  }

  // mountType === 'holes': 2 square/octagonal-friendly 4x4mm screw/zip-tie holes
  // Positioned symmetrically at left & right margins at vertical center (or top corners)
  const holeSize = 4;
  const edgeMargin = 3.5;
  const hy0 = height / 2 - holeSize / 2;
  const hy1 = height / 2 + holeSize / 2;
  const lx0 = edgeMargin;
  const lx1 = edgeMargin + holeSize;
  const rx0 = width - edgeMargin - holeSize;
  const rx1 = width - edgeMargin;

  // Below holes
  addCuboid(tris, 0, 0, 0, width, hy0, baseZ);
  // Above holes
  addCuboid(tris, 0, hy1, 0, width, height, baseZ);
  // Left outer bridge
  addCuboid(tris, 0, hy0, 0, lx0, hy1, baseZ);
  // Center bridge between the 2 holes
  addCuboid(tris, lx1, hy0, 0, rx0, hy1, baseZ);
  // Right outer bridge
  addCuboid(tris, rx1, hy0, 0, width, hy1, baseZ);
}

/**
 * 2. MODO IMPRESIÓN 3D (STL binario válido)
 * Genera una placa imprimible en 3D con el código QR y el ID de caja en relieve.
 */
export function generateQrStlArrayBuffer(box: Box, options: StlPlateOptions): ArrayBuffer {
  const { width, height } = PLATE_DIMENSIONS[options.preset];
  const baseZ = Math.max(0.8, options.baseThickness);
  const topZ = baseZ + Math.max(0.4, options.reliefHeight);

  const tris: Triangle[] = [];

  // 1. Base plate (with physical cutout if holes/slot)
  addBasePlateWithMount(tris, width, height, baseZ, options.mountType);

  // 2. Calculate usable area for QR + bottom ID text
  const topReserved = options.mountType === 'slot' ? 9.5 : 3;
  const sideReserved = options.mountType === 'holes' ? 9.5 : 3.5;
  const bottomTextBand = 9.5; // mm reserved at bottom for embossed BOX-001

  const availW = width - sideReserved * 2;
  const availH = height - topReserved - bottomTextBand - 2;
  const qrPhysicalSize = Math.max(20, Math.min(availW, availH));

  const qrStartX = (width - qrPhysicalSize) / 2;
  const qrStartY = bottomTextBand + 1 + (availH - qrPhysicalSize) / 2;

  const { size, data } = getQrMatrix(box.id);
  const cellSize = qrPhysicalSize / size;

  // Extrude QR dark modules (merge horizontal runs for smaller & cleaner STL)
  for (let row = 0; row < size; row++) {
    let runStart = -1;
    for (let col = 0; col <= size; col++) {
      const isDark = col < size && data[row * size + col] === 1;
      if (isDark && runStart === -1) {
        runStart = col;
      } else if (!isDark && runStart !== -1) {
        const x0 = qrStartX + runStart * cellSize;
        const x1 = qrStartX + col * cellSize;
        // Flip Y so row 0 is at the top of the plate (+Y)
        const y1 = qrStartY + (size - row) * cellSize;
        const y0 = qrStartY + (size - row - 1) * cellSize;
        addCuboid(tris, x0, y0, baseZ, x1, y1, topZ);
        runStart = -1;
      }
    }
  }

  // 3. Embossed Box ID text at bottom band (Y from ~2mm to ~8mm)
  const labelText = box.id.toUpperCase().slice(0, 10);
  const charCols = 5;
  const charRows = 7;
  const charGap = 1;
  const totalGridCols = labelText.length * (charCols + charGap) - charGap;
  const maxTextWidth = width - sideReserved * 2;
  const pixelSize = Math.min(0.85, maxTextWidth / Math.max(1, totalGridCols), 6.2 / charRows);
  const textPhysicalW = totalGridCols * pixelSize;
  const textPhysicalH = charRows * pixelSize;
  const textStartX = (width - textPhysicalW) / 2;
  const textStartY = (bottomTextBand - textPhysicalH) / 2 + 0.5;

  for (let ci = 0; ci < labelText.length; ci++) {
    const ch = labelText[ci];
    const glyph = FONT_5X7[ch] || FONT_5X7[' '];
    const charOffsetX = textStartX + ci * (charCols + charGap) * pixelSize;

    for (let r = 0; r < charRows; r++) {
      const rowStr = glyph[r];
      for (let c = 0; c < charCols; c++) {
        if (rowStr[c] === '1') {
          const x0 = charOffsetX + c * pixelSize;
          const x1 = x0 + pixelSize;
          const y1 = textStartY + (charRows - r) * pixelSize;
          const y0 = y1 - pixelSize;
          addCuboid(tris, x0, y0, baseZ, x1, y1, topZ);
        }
      }
    }
  }

  return buildBinaryStl(tris, `TrasteroQR 3D Label ${box.id} ${width}x${height}mm`);
}

export async function downloadQrStl(box: Box, options: StlPlateOptions): Promise<void> {
  const buffer = generateQrStlArrayBuffer(box, options);
  const blob = new Blob([buffer], { type: 'application/octet-stream' });
  const filename = `${box.id}_${options.preset}_${options.mountType}.stl`;
  await saveOrShareFile({
    filename,
    blob,
    mimeType: 'application/octet-stream',
    title: `Placa 3D ${box.id}`,
    share: true,
  });
}

/**
 * 3. MODO VECTORIAL (.SVG limpio)
 */
export function generateQrSvgString(box: Box, options: StlPlateOptions): string {
  const { width, height } = PLATE_DIMENSIONS[options.preset];
  const topReserved = options.mountType === 'slot' ? 9.5 : 3;
  const sideReserved = options.mountType === 'holes' ? 9.5 : 3.5;
  const bottomTextBand = 9.5;

  const availW = width - sideReserved * 2;
  const availH = height - topReserved - bottomTextBand - 2;
  const qrPhysicalSize = Math.max(20, Math.min(availW, availH));
  const qrStartX = (width - qrPhysicalSize) / 2;
  const qrStartY = topReserved + (availH - qrPhysicalSize) / 2;

  const { size, data } = getQrMatrix(box.id);
  const cellSize = qrPhysicalSize / size;

  const rects: string[] = [];
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (data[row * size + col] === 1) {
        const rx = (qrStartX + col * cellSize).toFixed(3);
        const ry = (qrStartY + row * cellSize).toFixed(3);
        const rw = (cellSize + 0.02).toFixed(3);
        rects.push(`<rect x="${rx}" y="${ry}" width="${rw}" height="${rw}" fill="#000000"/>`);
      }
    }
  }

  let mountSvg = '';
  if (options.mountType === 'holes') {
    const cy = (height / 2).toFixed(2);
    mountSvg = `
    <circle cx="5.5" cy="${cy}" r="2" fill="none" stroke="#94a3b8" stroke-width="0.4"/>
    <circle cx="${(width - 5.5).toFixed(2)}" cy="${cy}" r="2" fill="none" stroke="#94a3b8" stroke-width="0.4"/>`;
  } else if (options.mountType === 'slot') {
    const sx = ((width - 14) / 2).toFixed(2);
    mountSvg = `<rect x="${sx}" y="3" width="14" height="4" rx="2" fill="none" stroke="#94a3b8" stroke-width="0.4"/>`;
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="0 0 ${width} ${height}">
  <rect x="0.2" y="0.2" width="${width - 0.4}" height="${height - 0.4}" rx="2" fill="#ffffff" stroke="#0f172a" stroke-width="0.4"/>
  ${mountSvg}
  <g id="qr-modules">
    ${rects.join('\n    ')}
  </g>
  <text x="${width / 2}" y="${(height - 3.2).toFixed(2)}" text-anchor="middle" font-family="monospace, sans-serif" font-weight="700" font-size="5.5" fill="#000000">${box.id}</text>
</svg>`;
}

export async function downloadQrSvg(box: Box, options: StlPlateOptions): Promise<void> {
  const svg = generateQrSvgString(box, options);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const filename = `${box.id}_${options.preset}.svg`;
  await saveOrShareFile({
    filename,
    blob,
    mimeType: 'image/svg+xml;charset=utf-8',
    title: `QR SVG ${box.id}`,
    share: true,
  });
}
