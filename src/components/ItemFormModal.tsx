import React, { useRef, useState } from 'react';
import { Camera, ImagePlus, Mic, MicOff, Trash2, X } from 'lucide-react';
import type { Item } from '../types';
import { addPhoto, createItem, updateItem } from '../db/database';
import { compressImageFile } from '../services/imageCompression';
import {
  isSpeechRecognitionSupported,
  parseDictatedItems,
  startSpanishDictation,
} from '../services/speechService';

interface ItemFormModalProps {
  boxId: string;
  existingItem?: Item;
  onSaved: (message: string) => void;
  onClose: () => void;
}

export const ItemFormModal: React.FC<ItemFormModalProps> = ({
  boxId,
  existingItem,
  onSaved,
  onClose,
}) => {
  const [name, setName] = useState(existingItem?.name || '');
  const [quantity, setQuantity] = useState<number>(existingItem?.quantity || 1);
  const [description, setDescription] = useState(existingItem?.description || '');
  const [tagsText, setTagsText] = useState((existingItem?.tags || []).join(', '));
  const [pendingPhotos, setPendingPhotos] = useState<string[]>([]);
  const [compressing, setCompressing] = useState(false);
  const [busy, setBusy] = useState(false);

  // Voice dictation
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const stopDictationRef = useRef<(() => void) | null>(null);

  const speechSupported = isSpeechRecognitionSupported();
  const dictatedMultiple = !existingItem ? parseDictatedItems(name) : [];
  const isMultiCreate = !existingItem && dictatedMultiple.length > 1;

  const toggleVoice = () => {
    if (listening) {
      stopDictationRef.current?.();
      setListening(false);
      return;
    }
    setVoiceError(null);
    setListening(true);
    stopDictationRef.current = startSpanishDictation({
      onResult: (transcript) => {
        setName(transcript);
      },
      onError: (msg) => {
        setVoiceError(msg);
        setListening(false);
      },
      onEnd: () => {
        setListening(false);
      },
    });
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setCompressing(true);
    try {
      const compressed: string[] = [];
      for (const file of Array.from(files)) {
        const dataUrl = await compressImageFile(file);
        compressed.push(dataUrl);
      }
      setPendingPhotos((prev) => [...prev, ...compressed]);
    } finally {
      setCompressing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    const tags = tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    try {
      if (existingItem) {
        await updateItem(existingItem.id, {
          name: name.trim(),
          quantity: Math.max(1, quantity),
          description: description.trim(),
          tags,
        });
        for (const dataUrl of pendingPhotos) {
          await addPhoto('item', existingItem.id, dataUrl);
        }
        onSaved(`"${name.trim()}" actualizado.`);
      } else if (isMultiCreate) {
        for (const singleName of dictatedMultiple) {
          await createItem({
            boxId,
            name: singleName,
            quantity: 1,
            description: description.trim(),
            tags,
          });
        }
        onSaved(`${dictatedMultiple.length} artículos añadidos a ${boxId}.`);
      } else {
        const created = await createItem({
          boxId,
          name: name.trim(),
          quantity: Math.max(1, quantity),
          description: description.trim(),
          tags,
        });
        for (const dataUrl of pendingPhotos) {
          await addPhoto('item', created.id, dataUrl);
        }
        onSaved(`"${created.name}" añadido a ${boxId}.`);
      }
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-slate-900 border border-slate-700 shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 bg-slate-900/95 border-b border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-white">
              {existingItem ? 'Editar artículo' : 'Añadir artículo'}
            </h2>
            <p className="text-xs text-slate-400">Caja {boxId}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-slate-800 text-slate-300 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Name + Voice Dictation */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-slate-300">
                Nombre del artículo *
              </label>
              {!existingItem && speechSupported && (
                <span className="text-[11px] text-amber-400">
                  Dicta varios con comas o "y"
                </span>
              )}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                required
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={
                  existingItem
                    ? 'Nombre del artículo'
                    : 'Ej. Taladro Bosch (o dicta: taladro, brocas y cinta)'
                }
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-sm placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
              />
              {speechSupported && (
                <button
                  type="button"
                  onClick={toggleVoice}
                  className={`px-3.5 rounded-xl border flex items-center justify-center transition active:scale-95 ${
                    listening
                      ? 'bg-rose-500 border-rose-400 text-white animate-pulse'
                      : 'bg-slate-800 border-slate-700 text-amber-400 hover:bg-slate-700'
                  }`}
                  title="Dictar por voz (es-ES)"
                  aria-label="Dictar por voz"
                >
                  {listening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                </button>
              )}
            </div>
            {voiceError && <p className="text-xs text-rose-400 mt-1">{voiceError}</p>}

            {/* Multi-item preview chips */}
            {isMultiCreate && (
              <div className="mt-2 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-1.5">
                <p className="text-xs font-semibold text-amber-300">
                  Se crearán {dictatedMultiple.length} artículos por separado:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {dictatedMultiple.map((itemLabel, idx) => (
                    <span
                      key={idx}
                      className="px-2 py-0.5 rounded-lg bg-slate-800 text-xs text-white border border-slate-700"
                    >
                      {itemLabel}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {!isMultiCreate && (
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Cantidad</label>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="w-11 h-11 rounded-xl bg-slate-800 border border-slate-700 text-white font-bold text-lg"
                >
                  −
                </button>
                <input
                  type="number"
                  min={1}
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value, 10) || 1))}
                  className="w-20 text-center py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white font-mono font-bold"
                />
                <button
                  type="button"
                  onClick={() => setQuantity((q) => q + 1)}
                  className="w-11 h-11 rounded-xl bg-slate-800 border border-slate-700 text-white font-bold text-lg"
                >
                  +
                </button>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Descripción / notas
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Marca, estado, accesorios incluidos..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-sm placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Etiquetas (separadas por comas)
            </label>
            <input
              type="text"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="Ej. bricolaje, batería, 18V"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-sm placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
            />
          </div>

          {/* Photos (only for single item) */}
          {!isMultiCreate && (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-300">
                Fotos del artículo (máx. 800px WebP/JPEG)
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-400 text-xs font-semibold cursor-pointer">
                  <Camera className="w-4 h-4" />
                  Cámara trasera
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(e) => {
                      handleFiles(e.target.files);
                      e.target.value = '';
                    }}
                  />
                </label>
                <label className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold cursor-pointer">
                  <ImagePlus className="w-4 h-4" />
                  Galería
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      handleFiles(e.target.files);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
              {compressing && (
                <p className="text-xs text-amber-400">Comprimiendo imágenes...</p>
              )}
              {pendingPhotos.length > 0 && (
                <div className="flex gap-2 overflow-x-auto py-1">
                  {pendingPhotos.map((url, idx) => (
                    <div
                      key={idx}
                      className="relative w-16 h-16 rounded-xl overflow-hidden shrink-0 border border-slate-700"
                    >
                      <img src={url} alt="" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() =>
                          setPendingPhotos((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="absolute top-0.5 right-0.5 p-1 rounded-full bg-black/75 text-rose-400"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={busy || compressing || !name.trim()}
            className="w-full py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-bold active:scale-[0.98] transition"
          >
            {busy
              ? 'Guardando...'
              : existingItem
              ? 'Guardar cambios'
              : isMultiCreate
              ? `Añadir ${dictatedMultiple.length} artículos`
              : 'Añadir artículo'}
          </button>
        </form>
      </div>
    </div>
  );
};
