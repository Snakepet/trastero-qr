import React, { useMemo, useState } from 'react';
import { ArrowRightLeft, MapPin, QrCode, Search, X } from 'lucide-react';
import { CONTAINER_TYPES, type Box, type Item } from '../types';
import { batchMoveItems, getContainerType, moveItemUnits, normalizeText } from '../db/database';
import { QrScannerModal } from './QrScannerModal';

interface MoveItemModalProps {
  boxes: Box[];
  sourceBoxId: string;
  /** Si se pasa singleItem, permite cantidad parcial. Si se pasa batchItems, mueve en lote. */
  singleItem?: Item;
  batchItems?: Item[];
  onMoved: (summary: string) => void;
  onClose: () => void;
}

export const MoveItemModal: React.FC<MoveItemModalProps> = ({
  boxes,
  sourceBoxId,
  singleItem,
  batchItems,
  onMoved,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [targetBoxId, setTargetBoxId] = useState<string>('');
  const [qty, setQty] = useState<number>(singleItem?.quantity || 1);
  const [scanningQr, setScanningQr] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const availableBoxes = useMemo(() => {
    const q = normalizeText(query);
    return boxes.filter((b) => {
      if (b.id === sourceBoxId) return false;
      // Solo cajas y maletines son contenedores destino válidos
      if (getContainerType(b) === 'loose') return false;
      if (!q) return true;
      return (
        normalizeText(b.id).includes(q) ||
        normalizeText(b.name).includes(q) ||
        normalizeText(b.location).includes(q) ||
        normalizeText(CONTAINER_TYPES[getContainerType(b)].label).includes(q)
      );
    });
  }, [boxes, sourceBoxId, query]);

  const handleConfirm = async () => {
    if (!targetBoxId) {
      setError('Selecciona una caja o maletín de destino.');
      return;
    }
    setBusy(true);
    try {
      if (singleItem) {
        await moveItemUnits(singleItem.id, targetBoxId, qty);
        onMoved(
          qty < singleItem.quantity
            ? `Movidas ${qty} uds. de "${singleItem.name}" a ${targetBoxId}.`
            : `"${singleItem.name}" movido a ${targetBoxId}.`
        );
      } else if (batchItems && batchItems.length > 0) {
        const count = await batchMoveItems(
          batchItems.map((i) => i.id),
          targetBoxId
        );
        onMoved(`${count} artículos movidos a ${targetBoxId}.`);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al mover.');
    } finally {
      setBusy(false);
    }
  };

  const handleQrTarget = (scannedCode: string) => {
    setScanningQr(false);
    const normalized = scannedCode.trim().toUpperCase();
    const match = boxes.find((b) => b.id.toUpperCase() === normalized);
    if (!match) {
      setError(`No existe ninguna caja o maletín con el código "${normalized}".`);
      return;
    }
    if (getContainerType(match) === 'loose') {
      setError(`"${match.id}" es un objeto suelto, no un contenedor.`);
      return;
    }
    if (match.id === sourceBoxId) {
      setError(`${match.id} es el mismo contenedor de origen.`);
      return;
    }
    setError(null);
    setTargetBoxId(match.id);
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-xs p-0 sm:p-4">
        <div className="w-full max-w-md max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <ArrowRightLeft className="w-5 h-5 text-amber-400" />
                {singleItem ? 'Mover artículo' : `Mover ${batchItems?.length || 0} artículos`}
              </h2>
              <p className="text-xs text-slate-400 truncate max-w-[260px]">
                {singleItem
                  ? `${singleItem.name} (Origen: ${sourceBoxId})`
                  : `Origen: ${sourceBoxId}`}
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

          <div className="p-5 space-y-4 overflow-y-auto">
            {/* Partial quantity selector */}
            {singleItem && singleItem.quantity > 1 && (
              <div className="p-3.5 rounded-2xl bg-slate-800/80 border border-slate-700 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-300">
                    Cantidad a mover (total: {singleItem.quantity})
                  </span>
                  <span className="font-mono font-bold text-amber-400 text-sm">
                    {qty} / {singleItem.quantity}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    className="w-10 h-10 rounded-xl bg-slate-700 text-white font-bold text-lg"
                  >
                    −
                  </button>
                  <input
                    type="range"
                    min={1}
                    max={singleItem.quantity}
                    value={qty}
                    onChange={(e) => setQty(parseInt(e.target.value, 10))}
                    className="flex-1 accent-amber-500"
                  />
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.min(singleItem.quantity, q + 1))}
                    className="w-10 h-10 rounded-xl bg-slate-700 text-white font-bold text-lg"
                  >
                    +
                  </button>
                </div>
                {qty < singleItem.quantity && (
                  <p className="text-[11px] text-amber-300/90">
                    Quedarán {singleItem.quantity - qty} uds. en {sourceBoxId} y se moverán {qty} al
                    destino.
                  </p>
                )}
              </div>
            )}

            {/* Scan QR Destination Button */}
            <button
              type="button"
              onClick={() => setScanningQr(true)}
              className="w-full py-3 px-4 rounded-2xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 font-bold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition"
            >
              <QrCode className="w-5 h-5" />
              Escanear QR destino
            </button>

            {/* Search destination box/case */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar caja o maletín destino..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-amber-400"
              />
            </div>

            {error && (
              <p className="text-xs text-rose-300 bg-rose-500/15 border border-rose-500/30 rounded-xl px-3 py-2">
                {error}
              </p>
            )}

            {/* Box/case list */}
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {availableBoxes.length === 0 ? (
                <p className="text-center text-sm text-slate-400 py-6">
                  No hay otras cajas o maletines disponibles. Crea uno primero.
                </p>
              ) : (
                availableBoxes.map((b) => {
                  const selected = targetBoxId === b.id;
                  const meta = CONTAINER_TYPES[getContainerType(b)];
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => {
                        setTargetBoxId(b.id);
                        setError(null);
                      }}
                      className={`w-full text-left p-3 rounded-2xl border flex items-center gap-3 transition ${
                        selected
                          ? 'bg-amber-500/20 border-amber-400 ring-1 ring-amber-400'
                          : 'bg-slate-800/70 border-slate-700/70 hover:bg-slate-800'
                      }`}
                    >
                      <span
                        className="w-3 h-10 rounded-full shrink-0"
                        style={{ backgroundColor: b.color || '#f59e0b' }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="px-1.5 py-0.5 rounded bg-slate-700/80 text-slate-200 text-[10px] font-semibold">
                            {meta.shortLabel}
                          </span>
                          <span className="font-mono text-xs font-bold text-amber-400">{b.id}</span>
                          <span className="font-semibold text-sm text-white truncate">
                            {b.name}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 flex items-center gap-1 mt-0.5 truncate">
                          <MapPin className="w-3 h-3 shrink-0" />
                          {b.location || 'Sin balda'}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            <button
              type="button"
              disabled={!targetBoxId || busy}
              onClick={handleConfirm}
              className="w-full py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-bold text-sm active:scale-[0.98] transition"
            >
              {busy ? 'Moviendo...' : `Confirmar movimiento${targetBoxId ? ` a ${targetBoxId}` : ''}`}
            </button>
          </div>
        </div>
      </div>

      {scanningQr && (
        <QrScannerModal
          title="Escanear destino"
          subtitle="Apunta al QR de la caja o maletín destino"
          onDetected={handleQrTarget}
          onClose={() => setScanningQr(false)}
        />
      )}
    </>
  );
};
