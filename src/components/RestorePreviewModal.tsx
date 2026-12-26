import React from 'react';
import {
  Archive,
  CalendarClock,
  Camera,
  CloudDownload,
  GitMerge,
  Handshake,
  Package,
  RefreshCw,
  X,
} from 'lucide-react';
import type { BackupSummary } from '../types';

interface RestorePreviewModalProps {
  sourceLabel: string;
  summary: BackupSummary;
  progress: { percent: number; message: string } | null;
  onReplaceAll: () => void;
  onMergeByDate: () => void;
  onClose: () => void;
}

export const RestorePreviewModal: React.FC<RestorePreviewModalProps> = ({
  sourceLabel,
  summary,
  progress,
  onReplaceAll,
  onMergeByDate,
  onClose,
}) => {
  const formattedDate = (() => {
    const d = new Date(summary.exportedAt);
    return Number.isNaN(d.getTime())
      ? summary.exportedAt
      : d.toLocaleString('es-ES', {
          dateStyle: 'medium',
          timeStyle: 'short',
        });
  })();

  const isRunning = progress !== null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-slate-900 border border-slate-700 p-5 shadow-2xl space-y-4">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <CloudDownload className="w-5 h-5 text-amber-400" />
              Previsualizar copia
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">{sourceLabel}</p>
          </div>
          {!isRunning && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-full bg-slate-800 text-slate-300 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Backup Timestamp */}
        <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-slate-800/90 border border-slate-700 text-sm text-slate-200">
          <CalendarClock className="w-4 h-4 text-amber-400 shrink-0" />
          <span>
            Fecha de copia: <strong className="text-white">{formattedDate}</strong>
          </span>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="p-3 rounded-2xl bg-slate-800/70 border border-slate-700/70 flex items-center gap-3">
            <Archive className="w-6 h-6 text-amber-400" />
            <div>
              <div className="text-xl font-bold text-white">{summary.boxesCount}</div>
              <div className="text-xs text-slate-400">Cajas</div>
            </div>
          </div>
          <div className="p-3 rounded-2xl bg-slate-800/70 border border-slate-700/70 flex items-center gap-3">
            <Package className="w-6 h-6 text-sky-400" />
            <div>
              <div className="text-xl font-bold text-white">{summary.itemsCount}</div>
              <div className="text-xs text-slate-400">Artículos</div>
            </div>
          </div>
          <div className="p-3 rounded-2xl bg-slate-800/70 border border-slate-700/70 flex items-center gap-3">
            <Handshake className="w-6 h-6 text-rose-400" />
            <div>
              <div className="text-xl font-bold text-white">{summary.activeLoansCount}</div>
              <div className="text-xs text-slate-400">Préstamos activos</div>
            </div>
          </div>
          <div className="p-3 rounded-2xl bg-slate-800/70 border border-slate-700/70 flex items-center gap-3">
            <Camera className="w-6 h-6 text-emerald-400" />
            <div>
              <div className="text-xl font-bold text-white">{summary.photosCount}</div>
              <div className="text-xs text-slate-400">Fotos</div>
            </div>
          </div>
        </div>

        {/* Real Progress Bar */}
        {isRunning ? (
          <div className="space-y-2 py-2">
            <div className="flex justify-between text-xs text-slate-300">
              <span>{progress.message}</span>
              <span className="font-mono font-bold text-amber-400">{progress.percent}%</span>
            </div>
            <div className="w-full h-3 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-amber-400 transition-all duration-300 rounded-full"
                style={{ width: `${Math.min(100, Math.max(4, progress.percent))}%` }}
              />
            </div>
          </div>
        ) : (
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={onMergeByDate}
              className="w-full py-3.5 px-4 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition"
            >
              <GitMerge className="w-5 h-5" />
              Fusionar por fecha (updatedAt)
            </button>
            <button
              type="button"
              onClick={onReplaceAll}
              className="w-full py-3 px-4 rounded-2xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 font-semibold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition"
            >
              <RefreshCw className="w-4 h-4" />
              Reemplazar todo el inventario local
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
