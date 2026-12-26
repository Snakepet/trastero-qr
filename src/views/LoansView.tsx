import React, { useMemo } from 'react';
import {
  Archive,
  BellOff,
  BellRing,
  Briefcase,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Handshake,
  MapPin,
  Wrench,
} from 'lucide-react';
import { CONTAINER_TYPES, type Box, type ContainerType, type Item } from '../types';
import {
  getContainerType,
  getLoanDaysElapsed,
  isBoxLoanReminderDue,
  isLoanReminderDue,
  markBoxReturned,
  markItemReturned,
  muteBoxLoanReminder,
  muteLoanReminder,
  snoozeBoxLoanReminder,
  snoozeLoanReminder,
} from '../db/database';
import {
  downloadWeeklyBoxLoanReminderIcs,
  downloadWeeklyLoanReminderIcs,
} from '../services/calendarService';
import { LoanReminderBanner } from '../components/LoanReminderBanner';

interface LoansViewProps {
  boxes: Box[];
  items: Item[];
  onSelectBox: (boxId: string) => void;
  onFeedback: (msg: string) => void;
}

const TYPE_ICONS: Record<ContainerType, React.FC<{ className?: string }>> = {
  box: Archive,
  case: Briefcase,
  loose: Wrench,
};

export const LoansView: React.FC<LoansViewProps> = ({
  boxes,
  items,
  onSelectBox,
  onFeedback,
}) => {
  const boxMap = useMemo(() => new Map(boxes.map((b) => [b.id, b])), [boxes]);

  const loanedBoxes = useMemo(
    () =>
      boxes
        .filter((b) => b.status === 'loaned' && b.loan)
        .sort((a, b) => (a.loan?.loanDate || '').localeCompare(b.loan?.loanDate || '')),
    [boxes]
  );

  const loanedItems = useMemo(
    () =>
      items
        .filter((i) => i.status === 'loaned' && i.loan)
        .sort((a, b) => (a.loan?.loanDate || '').localeCompare(b.loan?.loanDate || '')),
    [items]
  );

  const dueBoxes = useMemo(() => loanedBoxes.filter((b) => isBoxLoanReminderDue(b)), [loanedBoxes]);
  const dueLoans = useMemo(() => loanedItems.filter((i) => isLoanReminderDue(i)), [loanedItems]);
  const totalLoans = loanedBoxes.length + loanedItems.length;

  return (
    <div className="space-y-4 pb-28">
      <div>
        <h1 className="text-2xl font-extrabold flex items-center gap-2">
          Prestados
          <span className="px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300 text-sm font-mono font-bold">
            {totalLoans}
          </span>
        </h1>
        <p className="text-xs text-slate-400">
          Cajas, maletines, objetos sueltos y artículos prestados
        </p>
      </div>

      <LoanReminderBanner
        dueItems={dueLoans}
        dueBoxes={dueBoxes}
        boxMap={boxMap}
        onFeedback={onFeedback}
      />

      {totalLoans === 0 ? (
        <div className="rounded-3xl bg-slate-900/60 border border-dashed border-slate-700 p-10 text-center space-y-2">
          <Handshake className="w-10 h-10 text-slate-500 mx-auto" />
          <p className="text-sm font-semibold text-slate-300">No hay nada prestado</p>
          <p className="text-xs text-slate-400">
            Puedes prestar cualquier caja, maletín, objeto suelto o artículo desde su ficha.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Loaned boxes / cases / loose objects */}
          {loanedBoxes.map((box) => {
            const loan = box.loan!;
            const type = getContainerType(box);
            const meta = CONTAINER_TYPES[type];
            const TypeIcon = TYPE_ICONS[type];
            const days = getLoanDaysElapsed(loan);
            const due = isBoxLoanReminderDue(box);

            return (
              <div
                key={`box-${box.id}`}
                className={`rounded-2xl bg-slate-900 border p-4 space-y-3 ${
                  due ? 'border-amber-500/60' : 'border-slate-800'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap mb-1">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-300 text-[10px] font-bold">
                        <TypeIcon className="w-3 h-3" />
                        {meta.label}
                      </span>
                    </div>
                    <h3 className="font-bold text-white text-base">{box.name}</h3>
                    <p className="text-sm text-amber-300 font-semibold mt-0.5">
                      Prestado a: {loan.borrower}
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Desde {new Date(loan.loanDate).toLocaleDateString('es-ES')} ({days}{' '}
                      {days === 1 ? 'día' : 'días'})
                      {loan.expectedReturnDate && <> · Previsto: {loan.expectedReturnDate}</>}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectBox(box.id)}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-400 font-mono text-xs font-bold flex items-center gap-1 shrink-0"
                  >
                    <TypeIcon className="w-3.5 h-3.5" />
                    {box.id}
                  </button>
                </div>

                <p className="text-xs text-slate-400 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  Balda original:{' '}
                  <strong className="text-slate-200">{box.location || 'Sin balda'}</strong>
                </p>

                {loan.notes && (
                  <p className="text-xs text-slate-300 bg-slate-800/70 rounded-xl px-3 py-2">
                    {loan.notes}
                  </p>
                )}

                <div className="flex items-center gap-2 text-xs text-slate-400">
                  {loan.reminderEnabled ? (
                    <span className="flex items-center gap-1 text-emerald-400">
                      <BellRing className="w-3.5 h-3.5" />
                      Aviso semanal activo (cada {loan.reminderIntervalDays || 7} días)
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-slate-500">
                      <BellOff className="w-3.5 h-3.5" />
                      Avisos silenciados
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-2 pt-1 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={async () => {
                      await markBoxReturned(box.id);
                      onFeedback(`"${box.name}" devuelto a su balda.`);
                    }}
                    className="flex-1 min-w-[150px] py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 active:scale-95 transition"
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
                    className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 font-semibold text-xs flex items-center gap-1.5 active:scale-95 transition"
                  >
                    <CalendarPlus className="w-4 h-4" />
                    Aviso semanal (.ics)
                  </button>

                  {loan.reminderEnabled && (
                    <>
                      <button
                        type="button"
                        onClick={async () => {
                          await snoozeBoxLoanReminder(box.id);
                          onFeedback('Recordatorio pospuesto 7 días.');
                        }}
                        className="py-2 px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs flex items-center gap-1"
                      >
                        <Clock className="w-3.5 h-3.5" />
                        +7d
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await muteBoxLoanReminder(box.id);
                          onFeedback('Avisos silenciados para este préstamo.');
                        }}
                        className="py-2 px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 text-xs"
                        title="Silenciar avisos"
                      >
                        <BellOff className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}

          {/* Loaned individual items */}
          {loanedItems.map((item) => {
            const loan = item.loan!;
            const box = boxMap.get(item.boxId);
            const days = getLoanDaysElapsed(loan);
            const due = isLoanReminderDue(item);
            const meta = box ? CONTAINER_TYPES[getContainerType(box)] : CONTAINER_TYPES.box;

            return (
              <div
                key={item.id}
                className={`rounded-2xl bg-slate-900 border p-4 space-y-3 ${
                  due ? 'border-amber-500/60' : 'border-slate-800'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-bold text-white text-base">{item.name}</h3>
                    <p className="text-sm text-amber-300 font-semibold mt-0.5">
                      Prestado a: {loan.borrower}
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Desde {new Date(loan.loanDate).toLocaleDateString('es-ES')} ({days}{' '}
                      {days === 1 ? 'día' : 'días'})
                      {loan.expectedReturnDate && <> · Previsto: {loan.expectedReturnDate}</>}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectBox(item.boxId)}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-400 font-mono text-xs font-bold flex items-center gap-1 shrink-0"
                  >
                    <Archive className="w-3.5 h-3.5" />
                    {item.boxId}
                  </button>
                </div>

                {box && (
                  <p className="text-xs text-slate-400">
                    {meta.shortLabel} original:{' '}
                    <strong className="text-slate-200">{box.name}</strong>
                    {box.location ? ` · ${box.location}` : ''}
                  </p>
                )}

                {loan.notes && (
                  <p className="text-xs text-slate-300 bg-slate-800/70 rounded-xl px-3 py-2">
                    {loan.notes}
                  </p>
                )}

                <div className="flex items-center gap-2 text-xs text-slate-400">
                  {loan.reminderEnabled ? (
                    <span className="flex items-center gap-1 text-emerald-400">
                      <BellRing className="w-3.5 h-3.5" />
                      Aviso semanal activo (cada {loan.reminderIntervalDays || 7} días)
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-slate-500">
                      <BellOff className="w-3.5 h-3.5" />
                      Avisos silenciados
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-2 pt-1 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={async () => {
                      await markItemReturned(item.id);
                      onFeedback(`"${item.name}" devuelto a ${item.boxId}.`);
                    }}
                    className="flex-1 min-w-[150px] py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 active:scale-95 transition"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Marcar como devuelto
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await downloadWeeklyLoanReminderIcs(item, box);
                        onFeedback('Archivo .ics semanal listo para tu calendario.');
                      } catch {
                        onFeedback('No se pudo exportar el archivo .ics.');
                      }
                    }}
                    className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 font-semibold text-xs flex items-center gap-1.5 active:scale-95 transition"
                  >
                    <CalendarPlus className="w-4 h-4" />
                    Aviso semanal (.ics)
                  </button>

                  {loan.reminderEnabled && (
                    <>
                      <button
                        type="button"
                        onClick={async () => {
                          await snoozeLoanReminder(item.id);
                          onFeedback('Recordatorio pospuesto 7 días.');
                        }}
                        className="py-2 px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs flex items-center gap-1"
                      >
                        <Clock className="w-3.5 h-3.5" />
                        +7d
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await muteLoanReminder(item.id);
                          onFeedback('Avisos silenciados para este préstamo.');
                        }}
                        className="py-2 px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 text-xs"
                        title="Silenciar avisos"
                      >
                        <BellOff className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
