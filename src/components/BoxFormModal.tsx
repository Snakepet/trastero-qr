import React, { useEffect, useState } from 'react';
import { Archive, Briefcase, Camera, ImagePlus, Trash2, Wrench, X } from 'lucide-react';
import {
  BOX_CATEGORIES,
  BOX_COLORS,
  CONTAINER_TYPES,
  type Box,
  type ContainerType,
} from '../types';
import { addPhoto, createBox, getContainerType, getNextBoxId, updateBox } from '../db/database';
import { compressImageFile } from '../services/imageCompression';

interface BoxFormModalProps {
  existingBox?: Box;
  initialType?: ContainerType;
  onSaved: (box: Box) => void;
  onClose: () => void;
}

const TYPE_OPTIONS: { key: ContainerType; Icon: React.FC<{ className?: string }> }[] = [
  { key: 'box', Icon: Archive },
  { key: 'case', Icon: Briefcase },
  { key: 'loose', Icon: Wrench },
];

export const BoxFormModal: React.FC<BoxFormModalProps> = ({
  existingBox,
  initialType = 'box',
  onSaved,
  onClose,
}) => {
  const [type, setType] = useState<ContainerType>(
    existingBox ? getContainerType(existingBox) : initialType
  );
  const [boxId, setBoxId] = useState(existingBox?.id || '');
  const [idEditedManually, setIdEditedManually] = useState(false);
  const [name, setName] = useState(existingBox?.name || '');
  const [location, setLocation] = useState(existingBox?.location || '');
  const [category, setCategory] = useState(existingBox?.category || BOX_CATEGORIES[0]);
  const [color, setColor] = useState(existingBox?.color || BOX_COLORS[0].hex);
  const [notes, setNotes] = useState(existingBox?.notes || '');
  const [pendingPhotos, setPendingPhotos] = useState<string[]>([]);
  const [compressing, setCompressing] = useState(false);
  const [busy, setBusy] = useState(false);

  const typeMeta = CONTAINER_TYPES[type];

  useEffect(() => {
    if (!existingBox && !idEditedManually) {
      getNextBoxId(type).then(setBoxId);
    }
  }, [existingBox, type, idEditedManually]);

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
    try {
      let savedBox: Box;
      if (existingBox) {
        await updateBox(existingBox.id, {
          type,
          name: name.trim(),
          location: location.trim(),
          category,
          color,
          notes: notes.trim(),
        });
        savedBox = {
          ...existingBox,
          type,
          name: name.trim(),
          location: location.trim(),
          category,
          color,
          notes: notes.trim(),
          updatedAt: new Date().toISOString(),
        };
      } else {
        savedBox = await createBox({
          id: boxId.trim().toUpperCase() || undefined,
          type,
          name: name.trim(),
          location: location.trim(),
          category,
          color,
          notes: notes.trim(),
        });
      }

      for (const dataUrl of pendingPhotos) {
        await addPhoto('box', savedBox.id, dataUrl);
      }

      onSaved(savedBox);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-slate-900 border border-slate-700 shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 bg-slate-900/95 border-b border-slate-800">
          <h2 className="text-lg font-bold text-white">
            {existingBox ? `Editar ${existingBox.id}` : typeMeta.newTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-slate-800 text-slate-300 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Type Selector: Caja / Maletín / Objeto suelto */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Tipo de elemento
            </label>
            <div className="grid grid-cols-3 gap-2">
              {TYPE_OPTIONS.map(({ key, Icon }) => {
                const meta = CONTAINER_TYPES[key];
                const active = type === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setType(key)}
                    className={`flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-2xl border text-xs font-bold transition active:scale-95 ${
                      active
                        ? 'bg-amber-500/20 border-amber-400 text-amber-300 ring-1 ring-amber-400/50'
                        : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <Icon className={`w-5 h-5 ${active ? 'text-amber-400' : 'text-slate-400'}`} />
                    <span>{meta.shortLabel}</span>
                    <span className="font-mono text-[10px] opacity-70">{meta.prefix}-###</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">ID QR</label>
              <input
                type="text"
                value={boxId}
                disabled={Boolean(existingBox)}
                onChange={(e) => {
                  setIdEditedManually(true);
                  setBoxId(e.target.value.toUpperCase());
                }}
                placeholder={`${typeMeta.prefix}-001`}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-amber-400 font-mono font-bold text-sm uppercase disabled:opacity-60"
              />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Nombre / Etiqueta *
              </label>
              <input
                type="text"
                required
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={typeMeta.namePlaceholder}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-sm placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-amber-300 mb-1">
              Balda / Ubicación física en el trastero
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder={typeMeta.locationPlaceholder}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-amber-500/40 text-white text-sm placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Categoría</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-sm"
            >
              {BOX_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Color identificativo
            </label>
            <div className="flex flex-wrap gap-2.5">
              {BOX_COLORS.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => setColor(c.hex)}
                  className={`w-9 h-9 rounded-full border-2 transition ${
                    color === c.hex
                      ? 'border-white scale-110 ring-2 ring-amber-400/60'
                      : 'border-transparent opacity-80'
                  }`}
                  style={{ backgroundColor: c.hex }}
                  title={c.label}
                />
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Notas</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={
                type === 'loose'
                  ? 'Marca, peso, estado, cables o accesorios incluidos...'
                  : 'Peso aproximado, frágil, color de caja...'
              }
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-sm placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
            />
          </div>

          {/* Photo capture */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-300">
              Fotos (compresión automática WebP/JPEG)
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-400 text-xs font-semibold cursor-pointer">
                <Camera className="w-4 h-4" />
                Hacer foto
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
                Galería (múltiple)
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
            {compressing && <p className="text-xs text-amber-400">Comprimiendo imágenes...</p>}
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

          <button
            type="submit"
            disabled={busy || compressing || !name.trim()}
            className="w-full py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-bold active:scale-[0.98] transition"
          >
            {busy ? 'Guardando...' : existingBox ? 'Guardar cambios' : `Guardar ${typeMeta.label}`}
          </button>
        </form>
      </div>
    </div>
  );
};
