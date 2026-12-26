import React from 'react';
import { BellRing, BellOff, CheckCircle2, Clock } from 'lucide-react';
import type { Box, Item } from '../types';
import {
  getLoanDaysElapsed,
  markItemReturned,
  muteLoanReminder,
  snoozeLoanReminder,
} from '../db/database';

interface LoanReminderBannerProps {
  dueItems: Item[];
  boxMap: Map<string, Box>;
  onFeedback?: (msg: string) => void;
}

export const LoanReminderBanner: React.FC<LoanReminderBannerProps> = ({
  dueItems,
  boxMap,
  onFeedback,
}) => {
  if (dueItems.length === 0) return null;

  return (
    <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 space-y-3">
      <div className="flex items-center gap-2 text-amber-300 font-bold text-sm">
        <BellRing className="w-5 h-5 text-amber-400 shrink-0 animate-bounce" />
        <span>
          Revisión semanal: {dueItems.length}{' '}
          {dueItems.length === 1 ? 'préstamo pendiente' : 'préstamos pendientes'}
        </span>
      </div>

      <div className="space-y-2.5">
        {dueItems.map((item) => {
          const box = boxMap.get(item.boxId);
          const days = item.loan ? getLoanDaysElapsed(item.loan) : 0;
          return (
            <div
              key={item.id}
              className="rounded-xl bg-slate-900/80 border border-slate-700/70 p-3 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-white text-sm">{item.name}</p>
                  <p className="text-xs text-slate-300">
                    Prestado a <strong className="text-amber-300">{item.loan?.borrower}</strong> ·
                    hace {days} {days === 1 ? 'día' : 'días'}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Caja: {box ? `${box.id} (${box.name})` : item.boxId}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={async () => {
                    await markItemReturned(item.id);
                    onFeedback?.(`"${item.name}" devuelto a ${item.boxId}.`);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 text-xs font-semibold active:scale-95 transition"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Marcar como devuelto
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await snoozeLoanReminder(item.id);
                    onFeedback?.(`Recordatorio pospuesto 7 días para "${item.name}".`);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-xs font-semibold active:scale-95 transition"
                >
                  <Clock className="w-3.5 h-3.5" />
                  Posponer 7 días
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await muteLoanReminder(item.id);
                    onFeedback?.(`Avisos silenciados para "${item.name}".`);
                  }}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800/70 hover:bg-slate-700 text-slate-400 text-xs active:scale-95 transition"
                >
                  <BellOff className="w-3.5 h-3.5" />
                  Silenciar avisos
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
