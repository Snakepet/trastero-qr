import React from 'react';
import { BellOff, BellRing, CheckCircle2, Clock } from 'lucide-react';
import { CONTAINER_TYPES, type Box, type Item } from '../types';
import {
  getContainerType,
  getLoanDaysElapsed,
  markBoxReturned,
  markItemReturned,
  muteBoxLoanReminder,
  muteLoanReminder,
  snoozeBoxLoanReminder,
  snoozeLoanReminder,
} from '../db/database';

interface LoanReminderBannerProps {
  dueItems: Item[];
  dueBoxes?: Box[];
  boxMap: Map<string, Box>;
  onFeedback?: (msg: string) => void;
}

export const LoanReminderBanner: React.FC<LoanReminderBannerProps> = ({
  dueItems,
  dueBoxes = [],
  boxMap,
  onFeedback,
}) => {
  const totalDue = dueItems.length + dueBoxes.length;
  if (totalDue === 0) return null;

  return (
    <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 space-y-3">
      <div className="flex items-center gap-2 text-amber-300 font-bold text-sm">
        <BellRing className="w-5 h-5 text-amber-400 shrink-0 animate-bounce" />
        <span>
          Revisión semanal: {totalDue}{' '}
          {totalDue === 1 ? 'préstamo pendiente' : 'préstamos pendientes'}
        </span>
      </div>

      <div className="space-y-2.5">
        {dueBoxes.map((box) => {
          const typeMeta = CONTAINER_TYPES[getContainerType(box)];
          const days = box.loan ? getLoanDaysElapsed(box.loan) : 0;
          return (
            <div
              key={`box-${box.id}`}
              className="rounded-xl bg-slate-900/80 border border-slate-700/70 p-3 space-y-2.5"
            >
              <div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-bold">
                    {typeMeta.shortLabel}
                  </span>
                  <span className="font-mono text-[11px] font-bold text-amber-400">{box.id}</span>
                  <p className="font-semibold text-white text-sm">{box.name}</p>
                </div>
                <p className="text-xs text-slate-300 mt-0.5">
                  Prestado a <strong className="text-amber-300">{box.loan?.borrower}</strong> · hace{' '}
                  {days} {days === 1 ? 'día' : 'días'}
                </p>
                <p className="text-[11px] text-slate-400">
                  Balda: {box.location || 'Sin ubicación'}
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={async () => {
                    await markBoxReturned(box.id);
                    onFeedback?.(`"${box.name}" devuelto a su balda.`);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 text-xs font-semibold active:scale-95 transition"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Marcar como devuelto
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await snoozeBoxLoanReminder(box.id);
                    onFeedback?.(`Recordatorio pospuesto 7 días para "${box.name}".`);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-xs font-semibold active:scale-95 transition"
                >
                  <Clock className="w-3.5 h-3.5" />
                  Posponer 7 días
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await muteBoxLoanReminder(box.id);
                    onFeedback?.(`Avisos silenciados para "${box.name}".`);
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
                    {box
                      ? `${CONTAINER_TYPES[getContainerType(box)].shortLabel}: ${box.id} (${box.name})${
                          box.location ? ` · ${box.location}` : ''
                        }`
                      : item.boxId}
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
