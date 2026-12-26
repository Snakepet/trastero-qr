import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Trash2, X } from 'lucide-react';
import type { Photo } from '../types';

interface PhotoLightboxProps {
  photos: Photo[];
  initialIndex?: number;
  onClose: () => void;
  onDeletePhoto?: (photoId: string) => Promise<void> | void;
  onAddPhotos?: (files: FileList) => Promise<void> | void;
}

export const PhotoLightbox: React.FC<PhotoLightboxProps> = ({
  photos,
  initialIndex = 0,
  onClose,
  onDeletePhoto,
  onAddPhotos,
}) => {
  const [index, setIndex] = useState(Math.min(initialIndex, Math.max(0, photos.length - 1)));
  const current = photos[index];

  const handleDelete = async () => {
    if (!current || !onDeletePhoto) return;
    if (!window.confirm('¿Eliminar esta foto?')) return;
    await onDeletePhoto(current.id);
    if (photos.length <= 1) {
      onClose();
    } else if (index >= photos.length - 1) {
      setIndex(Math.max(0, index - 1));
    }
  };

  if (!current) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/95 flex flex-col justify-between">
      {/* Top Bar */}
      <div className="flex items-center justify-between px-4 py-3 text-white">
        <span className="text-sm font-medium text-slate-300">
          Foto {index + 1} de {photos.length}
        </span>
        <div className="flex items-center gap-2">
          {onAddPhotos && (
            <label className="p-2.5 rounded-full bg-slate-800 hover:bg-slate-700 cursor-pointer text-amber-400">
              <Plus className="w-5 h-5" />
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    onAddPhotos(e.target.files);
                    e.target.value = '';
                  }
                }}
              />
            </label>
          )}
          {onDeletePhoto && (
            <button
              type="button"
              onClick={handleDelete}
              className="p-2.5 rounded-full bg-rose-500/20 hover:bg-rose-500/30 text-rose-400"
              aria-label="Eliminar foto"
            >
              <Trash2 className="w-5 h-5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="p-2.5 rounded-full bg-slate-800 hover:bg-slate-700 text-white"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Main Image */}
      <div className="relative flex-1 flex items-center justify-center px-4 overflow-hidden">
        <img
          src={current.dataUrl}
          alt="Foto de inventario"
          className="max-w-full max-h-[78vh] object-contain rounded-xl shadow-2xl"
        />

        {photos.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => setIndex((i) => (i > 0 ? i - 1 : photos.length - 1))}
              className="absolute left-3 p-3 rounded-full bg-black/60 text-white hover:bg-black/80"
              aria-label="Anterior"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <button
              type="button"
              onClick={() => setIndex((i) => (i < photos.length - 1 ? i + 1 : 0))}
              className="absolute right-3 p-3 rounded-full bg-black/60 text-white hover:bg-black/80"
              aria-label="Siguiente"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </>
        )}
      </div>

      {/* Thumbnails Strip */}
      {photos.length > 1 && (
        <div className="flex items-center justify-center gap-2 p-4 overflow-x-auto">
          {photos.map((p, idx) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setIndex(idx)}
              className={`w-12 h-12 rounded-lg overflow-hidden border-2 shrink-0 transition ${
                idx === index ? 'border-amber-400 scale-105' : 'border-transparent opacity-60'
              }`}
            >
              <img src={p.dataUrl} alt="" className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
