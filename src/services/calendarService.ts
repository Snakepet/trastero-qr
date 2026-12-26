import type { Box, Item } from '../types';
import { saveOrShareFile } from './nativeFileService';

function formatIcsDateUtc(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
  );
}

function escapeIcsText(str: string): string {
  return str
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

/**
 * Descarga un archivo .ics con evento recurrente semanal (RRULE:FREQ=WEEKLY)
 * para recordar la devolución de un artículo prestado.
 */
export async function downloadWeeklyLoanReminderIcs(item: Item, box?: Box): Promise<void> {
  if (!item.loan) return;

  const loanDate = new Date(item.loan.loanDate);
  // Primer recordatorio: 7 días después de la fecha de préstamo a las 10:00 local
  const firstReminder = new Date(
    (Number.isNaN(loanDate.getTime()) ? Date.now() : loanDate.getTime()) +
      7 * 24 * 60 * 60 * 1000
  );
  firstReminder.setHours(10, 0, 0, 0);
  const endReminder = new Date(firstReminder.getTime() + 30 * 60 * 1000);

  const summary = `Recordatorio préstamo: ${item.name} (${item.loan.borrower})`;
  const descriptionLines = [
    `Artículo prestado: ${item.name} (x${item.quantity})`,
    `Prestado a: ${item.loan.borrower}`,
    `Caja original: ${box ? `${box.id} - ${box.name}` : item.boxId}`,
    box?.location ? `Ubicación: ${box.location}` : '',
    `Fecha préstamo: ${new Date(item.loan.loanDate).toLocaleDateString('es-ES')}`,
    item.loan.expectedReturnDate
      ? `Fecha prevista: ${item.loan.expectedReturnDate}`
      : '',
    item.loan.notes ? `Notas: ${item.loan.notes}` : '',
  ].filter(Boolean);

  const icsContent = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//TrasteroQR//Recordatorio Prestamo//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:loan-${item.id}@trasteroqr.local`,
    `DTSTAMP:${formatIcsDateUtc(new Date())}`,
    `DTSTART:${formatIcsDateUtc(firstReminder)}`,
    `DTEND:${formatIcsDateUtc(endReminder)}`,
    'RRULE:FREQ=WEEKLY;INTERVAL=1',
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(descriptionLines.join('\n'))}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT15M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(summary)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const filename = `recordatorio-${item.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.ics`;
  await saveOrShareFile({
    filename,
    blob,
    mimeType: 'text/calendar;charset=utf-8',
    title: summary,
    share: true,
  });
}
