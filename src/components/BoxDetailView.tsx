import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  ArrowRightLeft,
  Briefcase,
  CalendarPlus,
  Camera,
  CheckCircle2,
  CheckSquare,
  Edit3,
  Handshake,
  History,
  MapPin,
  PackagePlus,
  Printer,
  RotateCcw,
  Square,
  Trash2,
  Wrench,
} from 'lucide-react';
import { CONTAINER_TYPES, type Box, type Item, type Photo } from '../types';
import {
  addPhoto,
  deleteBox,
  deleteItem,
  deletePhoto,
  getContainerType,
  getLoanDaysElapsed,
  markBoxReturned,
  markItemReturned,
} from '../db/database';
import { downloadWeeklyBoxLoanReminderIcs } from '../services/calendarService';
import { compressImageFile } from '../services/imageCompression';
import { BoxFormModal } from './BoxFormModal';
import { ItemFormModal } from './ItemFormModal';
import { LoanModal } from './LoanModal';
import { MoveItemModal } from './MoveItemModal';
import { PhotoLightbox } from './PhotoLightbox';
import { QrLabelExportModal } from './QrLabelExportModal';

interface BoxDetailViewProps {
  box: Box;
  allBoxes: Box[];
  items: Item[];
  photos: Photo[];
  onBack: () => void;
  onFeedback: (msg: string) => void;
}

const TYPE_ICONS = {
  box: Archive,
  case: Briefcase,
  loose: Wrench,
};

export const BoxDetailView: React.FC<BoxDetailViewProps> = ({
  box,
  allBoxes,
  items,
  photos,
  onBack,
  onFeedback,
}) => {
  const [editingBox, setEditingBox] = useState(false);
  const [addingItem, setAddingItem] = useState(false);
  const [editingItem, setEditingItem] = useState<Item | null>(null);
  const [loaningItem, setLoaningItem] = useState<Item | null>(null);
  const [loaningBox, setLoaningBox] = useState(false);
  const [movingSingleItem, setMovingSingleItem] = useState<Item | null>(null);
  const [batchMoving, setBatchMoving] = useState(false);
  const [exportingQr, setExportingQr] = useState(false);
  const [showLooseAccessories, setShowLooseAccessories] = useState(false);

  // Batch selection mode
  const [selectMode, setSelectMode] = useState(false);
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);

  // Lightbox state
  const [lightboxState, setLightboxState] = useState<{
    entityType: 'box' | 'item';
    entityId: string;
    initialIndex: number;
  } | null>(null);

  const containerType = getContainerType(box);
  const typeMeta = CONTAINER_TYPES[containerType];
  const TypeIcon = TYPE_ICONS[containerType];
  const isLoose = containerType === 'loose';
  const isBoxLoaned = box.status === 'loaned' && Boolean(box.loan);

  const boxPhotos = useMemo(
    () => photos.filter((p) => p.entityType === 'box' && p.entityId === box.id),
    [photos, box.id]
  );

  const itemPhotosMap = useMemo(() => {
    const map = new Map<string, Photo[]>();
    for (const p of photos) {
      if (p.entityType === 'item') {
        const list = map.get(p.entityId) || [];
        list.push(p);
        map.set(p.entityId, list);
      }
    }
    return map;
  }, [photos]);

  const lightboxPhotos = useMemo(() => {
    if (!lightboxState) return [];
    if (lightboxState.entityType === 'box') return boxPhotos;
    return itemPhotosMap.get(lightboxState.entityId) || [];
  }, [lightboxState, boxPhotos, itemPhotosMap]);

  const toggleItemSelection = (id: string) => {
    setSelectedItemIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleAddPhotosToEntity = async (
    entityType: 'box' | 'item',
    entityId: string,
    files: FileList
  ) => {
    for (const file of Array.from(files)) {
      const dataUrl = await compressImageFile(file);
      await addPhoto(entityType, entityId, dataUrl);
    }
    onFeedback('Foto guardada y comprimida.');
  };

  const handleDeleteBox = async () => {
    const extra = items.length > 0 ? ` y sus ${items.length} artículos` : '';
    const confirmed = window.confirm(
      `¿Eliminar ${typeMeta.label.toLowerCase()} ${box.id} ("${box.name}")${extra}?`
    );
    if (!confirmed) return;
    await deleteBox(box.id);
    onFeedback(`${typeMeta.label} ${box.id} eliminado.`);
    onBack();
  };

  const selectedItemsList = useMemo(
    () => items.filter((i) => selectedItemIds.includes(i.id)),
    [items, selectedItemIds]
  );

  const showItemsSection = !isLoose || items.length > 0 || showLooseAccessories;

  return (
    <div className="space-y-4 pb-28">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-200 text-sm font-semibold"
        >
          <ArrowLeft className="w-4 h-4" />
          Volver
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setExportingQr(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-xs font-bold"
          >
            <Printer className="w-4 h-4" />
            Etiqueta QR
          </button>
          <button
            type="button"
            onClick={() => setEditingBox(true)}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200"
            aria-label="Editar"
          >
            <Edit3 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleDeleteBox}
            className="p-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-400"
            aria-label="Eliminar"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Container / Loose Object Summary Card */}
      <div className="rounded-3xl bg-slate-900 border border-slate-800 p-4 space-y-3.5 shadow-lg">
        <div className="flex items-start gap-3">
          <div
            className="w-3 self-stretch rounded-full shrink-0"
            style={{ backgroundColor: box.color || '#f59e0b' }}
          />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold">
                <TypeIcon className="w-3.5 h-3.5 text-amber-400" />
                {typeMeta.label}
              </span>
              <span className="px-2 py-0.5 rounded-lg bg-amber-500/20 text-amber-300 font-mono text-xs font-extrabold">
                {box.id}
              </span>
              <span className="px-2 py-0.5 rounded-lg bg-slate-800/80 text-slate-300 text-xs">
                {box.category}
              </span>
            </div>
            <h1 className="text-xl font-extrabold text-white mt-1.5 break-words">{box.name}</h1>

            {/* Highlighted shelf / location */}
            <div className="mt-2 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs font-semibold">
              <MapPin className="w-4 h-4 text-amber-400 shrink-0" />
              <span>{box.location || 'Sin balda / ubicación asignada'}</span>
            </div>

            {box.notes && <p className="text-xs text-slate-400 mt-2">{box.notes}</p>}
          </div>
        </div>

        {/* Direct Loan Status / Action Block */}
        {isBoxLoaned && box.loan ? (
          <div className="rounded-2xl bg-rose-500/10 border border-rose-500/40 p-3.5 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-sm font-extrabold text-rose-300 flex items-center gap-1.5">
                  <Handshake className="w-4 h-4" />
                  Prestado a {box.loan.borrower}
                </p>
                <p className="text-xs text-slate-300 mt-0.5">
                  Desde {new Date(box.loan.loanDate).toLocaleDateString('es-ES')} (
                  {getLoanDaysElapsed(box.loan)}{' '}
                  {getLoanDaysElapsed(box.loan) === 1 ? 'día' : 'días'})
                  {box.loan.expectedReturnDate && <> · Previsto: {box.loan.expectedReturnDate}</>}
                </p>
                {box.loan.notes && (
                  <p className="text-xs text-slate-400 mt-1">{box.loan.notes}</p>
                )}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={async () => {
                  await markBoxReturned(box.id);
                  onFeedback(`"${box.name}" marcado como devuelto a su balda.`);
                }}
                className="flex-1 min-w-[140px] py-2 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 active:scale-95 transition"
              >
                <CheckCircle2 className="w-4 h-4" />
                Marcar como devuelto
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await downloadWeeklyBoxLoanReminderIcs(box);
                    onFeedback('Archivo .ics semanal listo para tu calendario.');
                  } catch {
                    onFeedback('No se pudo exportar el archivo .ics.');
                  }
                }}
                className="py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 font-semibold text-xs flex items-center gap-1.5"
              >
                <CalendarPlus className="w-4 h-4" />
                Aviso .ics
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
              En balda
            </span>
            <button
              type="button"
              onClick={() => setLoaningBox(true)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold active:scale-95 transition ${
                isLoose || containerType === 'case'
                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                  : 'bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300'
              }`}
            >
              <Handshake className="w-4 h-4" />
              Prestar {typeMeta.label.toLowerCase()}
            </button>
          </div>
        )}

        {/* Photos Strip */}
        <div className="flex items-center gap-2 overflow-x-auto pt-1">
          {boxPhotos.map((ph, idx) => (
            <button
              key={ph.id}
              type="button"
              onClick={() =>
                setLightboxState({ entityType: 'box', entityId: box.id, initialIndex: idx })
              }
              className="w-16 h-16 rounded-xl overflow-hidden border border-slate-700 shrink-0 active:scale-95 transition"
            >
              <img src={ph.dataUrl} alt="" className="w-full h-full object-cover" />
            </button>
          ))}
          <label className="w-16 h-16 rounded-xl border border-dashed border-slate-600 bg-slate-800/60 hover:bg-slate-800 flex flex-col items-center justify-center text-slate-400 hover:text-amber-400 cursor-pointer shrink-0 transition">
            <Camera className="w-5 h-5" />
            <span className="text-[10px] mt-0.5">Foto</span>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) {
                  handleAddPhotosToEntity('box', box.id, e.target.files);
                  e.target.value = '';
                }
              }}
            />
          </label>
        </div>
      </div>

      {/* Loose objects only show accessories section when populated or requested */}
      {isLoose && !showItemsSection ? (
        <button
          type="button"
          onClick={() => {
            setShowLooseAccessories(true);
            setAddingItem(true);
          }}
          className="w-full py-3 px-4 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-dashed border-slate-700 text-slate-300 text-xs font-semibold flex items-center justify-center gap-2 transition"
        >
          <PackagePlus className="w-4 h-4 text-amber-400" />
          Añadir accesorio / pieza (opcional)
        </button>
      ) : (
        <>
          {/* Items Header & Actions */}
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-white">
              {isLoose ? `Accesorios / piezas (${items.length})` : `Artículos (${items.length})`}
            </h2>
            <div className="flex items-center gap-2">
              {items.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectMode((v) => !v);
                    setSelectedItemIds([]);
                  }}
                  className={`px-3 py-2 rounded-xl text-xs font-bold border transition ${
                    selectMode
                      ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                      : 'bg-slate-800 border-slate-700 text-slate-200'
                  }`}
                >
                  {selectMode ? 'Cancelar' : 'Seleccionar'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setAddingItem(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold active:scale-95 transition"
              >
                <PackagePlus className="w-4 h-4" />
                Añadir
              </button>
            </div>
          </div>

          {/* Batch Action Bar */}
          {selectMode && (
            <div className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-amber-500/15 border border-amber-500/40">
              <span className="text-xs font-bold text-amber-200">
                {selectedItemIds.length} seleccionados
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedItemIds(
                      selectedItemIds.length === items.length ? [] : items.map((i) => i.id)
                    )
                  }
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-200 text-xs font-semibold"
                >
                  {selectedItemIds.length === items.length ? 'Ninguno' : 'Todos'}
                </button>
                <button
                  type="button"
                  disabled={selectedItemIds.length === 0}
                  onClick={() => setBatchMoving(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 disabled:opacity-40 text-slate-950 text-xs font-extrabold"
                >
                  <ArrowRightLeft className="w-3.5 h-3.5" />
                  Mover seleccionados
                </button>
              </div>
            </div>
          )}

          {/* Items List */}
          {items.length === 0 ? (
            <div className="rounded-3xl bg-slate-900/60 border border-dashed border-slate-700 p-8 text-center space-y-3">
              <p className="text-sm text-slate-400">
                {isLoose
                  ? 'Todavía no hay accesorios añadidos.'
                  : `Est${containerType === 'case' ? 'e maletín' : 'a caja'} todavía no tiene artículos.`}
              </p>
              <button
                type="button"
                onClick={() => setAddingItem(true)}
                className="px-4 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-sm"
              >
                + Añadir o dictar artículos
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {items.map((item) => {
                const itemPhotos = itemPhotosMap.get(item.id) || [];
                const isSelected = selectedItemIds.includes(item.id);
                const lastMove =
                  item.moveHistory?.length > 0
                    ? item.moveHistory[item.moveHistory.length - 1]
                    : null;

                return (
                  <div
                    key={item.id}
                    onClick={selectMode ? () => toggleItemSelection(item.id) : undefined}
                    className={`rounded-2xl bg-slate-900 border p-3.5 space-y-2.5 transition ${
                      selectMode ? 'cursor-pointer' : ''
                    } ${isSelected ? 'border-amber-400 bg-amber-500/10' : 'border-slate-800'}`}
                  >
                    <div className="flex items-start gap-3">
                      {selectMode && (
                        <div className="pt-1 text-amber-400">
                          {isSelected ? (
                            <CheckSquare className="w-5 h-5" />
                          ) : (
                            <Square className="w-5 h-5 text-slate-500" />
                          )}
                        </div>
                      )}

                      {/* Square thumbnail */}
                      {itemPhotos.length > 0 ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setLightboxState({
                              entityType: 'item',
                              entityId: item.id,
                              initialIndex: 0,
                            });
                          }}
                          className="relative w-14 h-14 rounded-xl overflow-hidden border border-slate-700 shrink-0"
                        >
                          <img
                            src={itemPhotos[0].dataUrl}
                            alt={item.name}
                            className="w-full h-full object-cover"
                          />
                          {itemPhotos.length > 1 && (
                            <span className="absolute bottom-0.5 right-0.5 px-1 rounded bg-black/75 text-[10px] text-white font-bold">
                              +{itemPhotos.length - 1}
                            </span>
                          )}
                        </button>
                      ) : (
                        <label
                          onClick={(e) => e.stopPropagation()}
                          className="w-14 h-14 rounded-xl border border-dashed border-slate-700 bg-slate-800/50 flex items-center justify-center text-slate-500 hover:text-amber-400 cursor-pointer shrink-0"
                          title="Añadir foto"
                        >
                          <Camera className="w-5 h-5" />
                          <input
                            type="file"
                            accept="image/*"
                            capture="environment"
                            className="hidden"
                            onChange={(e) => {
                              if (e.target.files?.length) {
                                handleAddPhotosToEntity('item', item.id, e.target.files);
                                e.target.value = '';
                              }
                            }}
                          />
                        </label>
                      )}

                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-bold text-white text-sm break-words">{item.name}</h3>
                          <span className="px-2 py-0.5 rounded-md bg-slate-800 text-amber-400 font-mono text-xs font-bold">
                            ×{item.quantity}
                          </span>
                          {item.status === 'loaned' && (
                            <span className="px-2 py-0.5 rounded-md bg-rose-500/20 border border-rose-500/40 text-rose-300 text-[11px] font-bold">
                              Prestado a {item.loan?.borrower}
                            </span>
                          )}
                        </div>
                        {item.description && (
                          <p className="text-xs text-slate-400 mt-0.5 line-clamp-2">
                            {item.description}
                          </p>
                        )}
                        {item.tags.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1.5">
                            {item.tags.map((tag) => (
                              <span
                                key={tag}
                                className="px-2 py-0.5 rounded-md bg-slate-800/90 text-slate-300 text-[11px]"
                              >
                                #{tag}
                              </span>
                            ))}
                          </div>
                        )}
                        {lastMove && (
                          <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-1">
                            <History className="w-3 h-3" />
                            Último mov.: {lastMove.fromBoxId} → {lastMove.toBoxId} (×{lastMove.qty})
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Action buttons (hidden in select mode) */}
                    {!selectMode && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-800/80">
                        <button
                          type="button"
                          onClick={() => setMovingSingleItem(item)}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-300 text-xs font-semibold"
                        >
                          <ArrowRightLeft className="w-3.5 h-3.5" />
                          Mover
                        </button>

                        {item.status === 'loaned' ? (
                          <button
                            type="button"
                            onClick={async () => {
                              await markItemReturned(item.id);
                              onFeedback(`"${item.name}" devuelto a ${box.id}.`);
                            }}
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-xs font-semibold"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Devuelto
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setLoaningItem(item)}
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-semibold"
                          >
                            <Handshake className="w-3.5 h-3.5" />
                            Prestar
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setEditingItem(item)}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold ml-auto"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Editar
                        </button>

                        <button
                          type="button"
                          onClick={async () => {
                            if (!window.confirm(`¿Eliminar "${item.name}"?`)) return;
                            await deleteItem(item.id);
                            onFeedback(`"${item.name}" eliminado.`);
                          }}
                          className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400"
                          aria-label="Eliminar artículo"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Modals */}
      {editingBox && (
        <BoxFormModal
          existingBox={box}
          onSaved={() => onFeedback(`${box.id} actualizado.`)}
          onClose={() => setEditingBox(false)}
        />
      )}

      {(addingItem || editingItem) && (
        <ItemFormModal
          boxId={box.id}
          existingItem={editingItem || undefined}
          onSaved={onFeedback}
          onClose={() => {
            setAddingItem(false);
            setEditingItem(null);
          }}
        />
      )}

      {loaningItem && (
        <LoanModal
          item={loaningItem}
          onSaved={() => onFeedback(`"${loaningItem.name}" marcado como prestado.`)}
          onClose={() => setLoaningItem(null)}
        />
      )}

      {loaningBox && (
        <LoanModal
          box={box}
          onSaved={() => onFeedback(`"${box.name}" marcado como prestado.`)}
          onClose={() => setLoaningBox(false)}
        />
      )}

      {movingSingleItem && (
        <MoveItemModal
          boxes={allBoxes}
          sourceBoxId={box.id}
          singleItem={movingSingleItem}
          onMoved={onFeedback}
          onClose={() => setMovingSingleItem(null)}
        />
      )}

      {batchMoving && (
        <MoveItemModal
          boxes={allBoxes}
          sourceBoxId={box.id}
          batchItems={selectedItemsList}
          onMoved={(msg) => {
            onFeedback(msg);
            setSelectMode(false);
            setSelectedItemIds([]);
          }}
          onClose={() => setBatchMoving(false)}
        />
      )}

      {exportingQr && (
        <QrLabelExportModal
          boxes={[box]}
          initialBox={box}
          onClose={() => setExportingQr(false)}
        />
      )}

      {lightboxState && lightboxPhotos.length > 0 && (
        <PhotoLightbox
          photos={lightboxPhotos}
          initialIndex={lightboxState.initialIndex}
          onClose={() => setLightboxState(null)}
          onDeletePhoto={async (photoId) => {
            await deletePhoto(photoId);
            onFeedback('Foto eliminada.');
          }}
          onAddPhotos={async (files) => {
            await handleAddPhotosToEntity(
              lightboxState.entityType,
              lightboxState.entityId,
              files
            );
          }}
        />
      )}
    </div>
  );
};
