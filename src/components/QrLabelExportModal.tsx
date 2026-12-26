import React, { useMemo, useState } from 'react';
import { Download, FileText, Box as BoxIcon, X, Info, Printer, Layers } from 'lucide-react';
import type { Box } from '../types';
import {
  downloadA4LabelsPdf,
  downloadQrStl,
  downloadQrSvg,
  generateQrSvgString,
  PLATE_DIMENSIONS,
  type MountType,
  type PlatePreset,
  type StlPlateOptions,
} from '../services/qrLabelService';

interface QrLabelExportModalProps {
  boxes: Box[];
  initialBox?: Box;
  onClose: () => void;
}

export const QrLabelExportModal: React.FC<QrLabelExportModalProps> = ({
  boxes,
  initialBox,
  onClose,
}) => {
  const [mode, setMode] = useState<'paper' | '3d'>('paper');
  const [selectedIds, setSelectedIds] = useState<string[]>(
    initialBox ? [initialBox.id] : boxes.map((b) => b.id)
  );
  const [active3dBoxId, setActive3dBoxId] = useState<string>(
    initialBox?.id || boxes[0]?.id || ''
  );
  const [stlOptions, setStlOptions] = useState<StlPlateOptions>({
    preset: '60x60',
    baseThickness: 2.0,
    reliefHeight: 0.8,
    mountType: 'flat',
  });
  const [busy, setBusy] = useState(false);

  const active3dBox = useMemo(
    () => boxes.find((b) => b.id === active3dBoxId) || initialBox || boxes[0],
    [boxes, active3dBoxId, initialBox]
  );

  const svgPreview = useMemo(() => {
    if (!active3dBox) return '';
    return generateQrSvgString(active3dBox, stlOptions);
  }, [active3dBox, stlOptions]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleDownloadPdf = async () => {
    const targetBoxes = boxes.filter((b) => selectedIds.includes(b.id));
    if (targetBoxes.length === 0) return;
    setBusy(true);
    try {
      await downloadA4LabelsPdf(targetBoxes);
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadStl = async () => {
    if (!active3dBox) return;
    setBusy(true);
    try {
      await downloadQrStl(active3dBox, stlOptions);
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadSvg = async () => {
    if (!active3dBox) return;
    setBusy(true);
    try {
      await downloadQrSvg(active3dBox, stlOptions);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-slate-900 dark:bg-slate-900 light:bg-white border border-slate-700/80 shadow-2xl flex flex-col">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 bg-slate-900/95 border-b border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Printer className="w-5 h-5 text-amber-400" />
              Exportar Etiquetas QR
            </h2>
            <p className="text-xs text-slate-400">
              {initialBox ? `${initialBox.id} · ${initialBox.name}` : `${boxes.length} cajas disponibles`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-slate-800 text-slate-300 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="px-5 pt-4">
          <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-slate-800/80">
            <button
              type="button"
              onClick={() => setMode('paper')}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold transition ${
                mode === 'paper'
                  ? 'bg-amber-500 text-slate-950 shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <FileText className="w-4 h-4" />
              Papel (PDF A4)
            </button>
            <button
              type="button"
              onClick={() => setMode('3d')}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold transition ${
                mode === '3d'
                  ? 'bg-amber-500 text-slate-950 shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Layers className="w-4 h-4" />
              Impresión 3D (STL)
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {mode === 'paper' ? (
            <>
              <p className="text-sm text-slate-300">
                Genera una hoja A4 en cuadrícula (8 etiquetas por página) con código QR, ID en grande,
                nombre corto y ubicación física.
              </p>

              {!initialBox && boxes.length > 1 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Cajas seleccionadas ({selectedIds.length}/{boxes.length})</span>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedIds(
                          selectedIds.length === boxes.length ? [] : boxes.map((b) => b.id)
                        )
                      }
                      className="text-amber-400 font-semibold"
                    >
                      {selectedIds.length === boxes.length ? 'Deseleccionar todas' : 'Seleccionar todas'}
                    </button>
                  </div>
                  <div className="max-h-52 overflow-y-auto space-y-1.5 pr-1">
                    {boxes.map((b) => {
                      const checked = selectedIds.includes(b.id);
                      return (
                        <label
                          key={b.id}
                          className={`flex items-center gap-3 p-2.5 rounded-xl border cursor-pointer transition ${
                            checked
                              ? 'bg-amber-500/10 border-amber-500/50'
                              : 'bg-slate-800/60 border-slate-700/60'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSelect(b.id)}
                            className="w-4 h-4 accent-amber-500 rounded"
                          />
                          <span className="font-mono text-xs font-bold text-amber-400">{b.id}</span>
                          <span className="text-sm text-white truncate flex-1">{b.name}</span>
                          <span className="text-xs text-slate-400 truncate max-w-[100px]">
                            {b.location}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={busy || selectedIds.length === 0}
                onClick={handleDownloadPdf}
                className="w-full py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition"
              >
                <Download className="w-5 h-5" />
                {busy
                  ? 'Generando PDF...'
                  : `Descargar PDF A4 (${selectedIds.length} ${
                      selectedIds.length === 1 ? 'etiqueta' : 'etiquetas'
                    })`}
              </button>
            </>
          ) : (
            <>
              {/* Selector de caja si hay varias */}
              {!initialBox && boxes.length > 1 && (
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5">
                    Caja para generar placa 3D
                  </label>
                  <select
                    value={active3dBoxId}
                    onChange={(e) => setActive3dBoxId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-sm"
                  >
                    {boxes.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.id} — {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Live SVG Preview */}
              {active3dBox && (
                <div className="flex flex-col items-center p-4 rounded-2xl bg-slate-800/70 border border-slate-700">
                  <div
                    className="w-40 h-40 flex items-center justify-center [&>svg]:max-w-full [&>svg]:max-h-full [&>svg]:rounded-lg [&>svg]:shadow-lg"
                    dangerouslySetInnerHTML={{ __html: svgPreview }}
                  />
                  <span className="mt-2 text-xs text-slate-400">
                    Vista previa · {PLATE_DIMENSIONS[stlOptions.preset].label} · Total{' '}
                    {(stlOptions.baseThickness + stlOptions.reliefHeight).toFixed(1)} mm
                  </span>
                </div>
              )}

              {/* Size preset */}
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1.5">
                  Tamaño de placa
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(Object.keys(PLATE_DIMENSIONS) as PlatePreset[]).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setStlOptions((prev) => ({ ...prev, preset }))}
                      className={`py-2 px-2 rounded-xl text-xs font-bold border transition ${
                        stlOptions.preset === preset
                          ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                          : 'bg-slate-800 border-slate-700 text-slate-300'
                      }`}
                    >
                      {preset.replace('x', ' × ')} mm
                    </button>
                  ))}
                </div>
              </div>

              {/* Thickness & Relief */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">
                    Grosor base: <span className="text-amber-400">{stlOptions.baseThickness.toFixed(1)} mm</span>
                  </label>
                  <input
                    type="range"
                    min="1.2"
                    max="4.0"
                    step="0.2"
                    value={stlOptions.baseThickness}
                    onChange={(e) =>
                      setStlOptions((prev) => ({
                        ...prev,
                        baseThickness: parseFloat(e.target.value),
                      }))
                    }
                    className="w-full accent-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">
                    Relieve QR/ID: <span className="text-amber-400">{stlOptions.reliefHeight.toFixed(1)} mm</span>
                  </label>
                  <input
                    type="range"
                    min="0.4"
                    max="2.0"
                    step="0.2"
                    value={stlOptions.reliefHeight}
                    onChange={(e) =>
                      setStlOptions((prev) => ({
                        ...prev,
                        reliefHeight: parseFloat(e.target.value),
                      }))
                    }
                    className="w-full accent-amber-500"
                  />
                </div>
              </div>

              {/* Mounting options */}
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1.5">
                  Sujeción de la placa
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { key: 'flat', label: 'Lisa (cinta)' },
                      { key: 'holes', label: '2 agujeros' },
                      { key: 'slot', label: 'Ranura colgar' },
                    ] as { key: MountType; label: string }[]
                  ).map((m) => (
                    <button
                      key={m.key}
                      type="button"
                      onClick={() => setStlOptions((prev) => ({ ...prev, mountType: m.key }))}
                      className={`py-2 px-2 rounded-xl text-xs font-semibold border transition ${
                        stlOptions.mountType === m.key
                          ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                          : 'bg-slate-800 border-slate-700 text-slate-300'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  disabled={busy || !active3dBox}
                  onClick={handleDownloadStl}
                  className="w-full py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition"
                >
                  <BoxIcon className="w-5 h-5" />
                  Descargar .STL para Impresión 3D
                </button>

                {/* Mandatory Filament Tip */}
                <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs leading-relaxed">
                  <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <p>
                    <strong>Tip:</strong> Para máximo contraste en el escáner, configura un cambio de
                    color de filamento al terminar la capa base (base blanca mate + relieve negro mate
                    para evitar reflejos).
                  </p>
                </div>

                <button
                  type="button"
                  disabled={busy || !active3dBox}
                  onClick={handleDownloadSvg}
                  className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold text-sm flex items-center justify-center gap-2 transition"
                >
                  <Download className="w-4 h-4" />
                  Descargar QR vectorial (.SVG)
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
