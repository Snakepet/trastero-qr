import React, { useState } from 'react';
import { BellRing, Handshake, X } from 'lucide-react';
import { CONTAINER_TYPES, type Box, type Item } from '../types';
import { getContainerType, markBoxLoaned, markItemLoaned } from '../db/database';

interface LoanModalProps {
  item?: Item;
  box?: Box;
  onSaved: () => void;
  onClose: () => void;
}

export const LoanModal: React.FC<LoanModalProps> = ({ item, box, onSaved, onClose }) => {
  const existingLoan = item?.loan || box?.loan;
  const todayIso = new Date().toISOString().slice(0, 10);
  const [borrower, setBorrower] = useState(existingLoan?.borrower || '');
  const [loanDate, setLoanDate] = useState(
    existingLoan?.loanDate ? existingLoan.loanDate.slice(0, 10) : todayIso
  );
  const [expectedReturnDate, setExpectedReturnDate] = useState(
    existingLoan?.expectedReturnDate || ''
  );
  const [notes, setNotes] = useState(existingLoan?.notes || '');
  const [reminderEnabled, setReminderEnabled] = useState(
    existingLoan?.reminderEnabled ?? true
  );
  const [busy, setBusy] = useState(false);

  const boxTypeMeta = box ? CONTAINER_TYPES[getContainerType(box)] : null;
  const titleLabel = box ? `Prestar ${boxTypeMeta?.label.toLowerCase()}` : 'Prestar artículo';
  const subtitleLabel = box
    ? `${box.id} · ${box.name}${box.location ? ` (${box.location})` : ''}`
    : item?.name || '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!borrower.trim()) return;
    setBusy(true);
    try {
      const loanData = {
        borrower: borrower.trim(),
        loanDate: new Date(`${loanDate}T12:00:00`).toISOString(),
        expectedReturnDate: expectedReturnDate || undefined,
        notes: notes.trim() || undefined,
        reminderEnabled,
        reminderIntervalDays: 7,
      };
      if (box) {
        await markBoxLoaned(box.id, loanData);
      } else if (item) {
        await markItemLoaned(item.id, loanData);
      }
      onSaved();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Handshake className="w-5 h-5 text-amber-400" />
              {titleLabel}
            </h2>
            <p className="text-xs text-slate-400 truncate max-w-[270px]">{subtitleLabel}</p>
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
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              ¿A quién se lo prestas? *
            </label>
            <input
              type="text"
              required
              autoFocus
              value={borrower}
              onChange={(e) => setBorrower(e.target.value)}
              placeholder="Ej. Carlos, Mi hermano, Vecino 3ºB..."
              className="w-full px-3.5 py-3 rounded-xl bg-slate-800 border border-slate-700 text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Fecha de préstamo
              </label>
              <input
                type="date"
                value={loanDate}
                onChange={(e) => setLoanDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Devolución prevista
              </label>
              <input
                type="date"
                value={expectedReturnDate}
                onChange={(e) => setExpectedReturnDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Notas (opcional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej. Incluye maletín y 2 baterías"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-sm placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
            />
          </div>

          {/* Weekly reminder toggle (ON by default) */}
          <label className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 cursor-pointer">
            <div className="flex items-center gap-2.5">
              <BellRing className="w-5 h-5 text-amber-400 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-white">Recordatorio semanal (cada 7 días)</p>
                <p className="text-xs text-slate-400">
                  Muestra un aviso offline cada semana hasta que lo devuelvan.
                </p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={reminderEnabled}
              onChange={(e) => setReminderEnabled(e.target.checked)}
              className="w-5 h-5 accent-amber-500 rounded shrink-0"
            />
          </label>

          <button
            type="submit"
            disabled={busy || !borrower.trim()}
            className="w-full py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-bold active:scale-[0.98] transition"
          >
            {busy ? 'Guardando...' : 'Confirmar préstamo'}
          </button>
        </form>
      </div>
    </div>
  );
};
