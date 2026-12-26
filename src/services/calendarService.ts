import { CONTAINER_TYPES, type Box, type Item, type LoanInfo } from '../types';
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

async function exportWeeklyLoanIcs(options: {
  uid: string;
  title: string;
  filenameSlug: string;
  loan: LoanInfo;
  descriptionLines: string[];
}): Promise<void> {
  const loanDate = new Date(options.loan.loanDate);
  // Primer recordatorio: 7 días después de la fecha de préstamo a las 10:00 local
  const firstReminder = new Date(
    (Number.isNaN(loanDate.getTime()) ? Date.now() : loanDate.getTime()) +
      7 * 24 * 60 * 60 * 1000
  );
  firstReminder.setHours(10, 0, 0, 0);
  const endReminder = new Date(firstReminder.getTime() + 30 * 60 * 1000);

  const summary = `Recordatorio préstamo: ${options.title} (${options.loan.borrower})`;
  const icsContent = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//TrasteroQR//Recordatorio Prestamo//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${options.uid}@trasteroqr.local`,
    `DTSTAMP:${formatIcsDateUtc(new Date())}`,
    `DTSTART:${formatIcsDateUtc(firstReminder)}`,
    `DTEND:${formatIcsDateUtc(endReminder)}`,
    'RRULE:FREQ=WEEKLY;INTERVAL=1',
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(options.descriptionLines.filter(Boolean).join('\n'))}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT15M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(summary)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const slug = options.filenameSlug.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  await saveOrShareFile({
    filename: `recordatorio-${slug}.ics`,
    blob,
    mimeType: 'text/calendar;charset=utf-8',
    title: summary,
    share: true,
  });
}

/**
 * Descarga un archivo .ics con evento recurrente semanal (RRULE:FREQ=WEEKLY)
 * para recordar la devolución de un artículo prestado.
 */
export async function downloadWeeklyLoanReminderIcs(item: Item, box?: Box): Promise<void> {
  if (!item.loan) return;
  const containerTypeLabel = box ? CONTAINER_TYPES[box.type || 'box'].label : 'Caja';

  await exportWeeklyLoanIcs({
    uid: `loan-item-${item.id}`,
    title: item.name,
    filenameSlug: item.name,
    loan: item.loan,
    descriptionLines: [
      `Artículo prestado: ${item.name} (x${item.quantity})`,
      `Prestado a: ${item.loan.borrower}`,
      `${containerTypeLabel} original: ${box ? `${box.id} - ${box.name}` : item.boxId}`,
      box?.location ? `Balda / Ubicación: ${box.location}` : '',
      `Fecha préstamo: ${new Date(item.loan.loanDate).toLocaleDateString('es-ES')}`,
      item.loan.expectedReturnDate ? `Fecha prevista: ${item.loan.expectedReturnDate}` : '',
      item.loan.notes ? `Notas: ${item.loan.notes}` : '',
    ],
  });
}

/**
 * Descarga un archivo .ics semanal para una caja, maletín u objeto suelto prestado.
 */
export async function downloadWeeklyBoxLoanReminderIcs(box: Box): Promise<void> {
  if (!box.loan) return;
  const typeMeta = CONTAINER_TYPES[box.type || 'box'];

  await exportWeeklyLoanIcs({
    uid: `loan-box-${box.id}`,
    title: `${typeMeta.label} ${box.name}`,
    filenameSlug: `${box.id}-${box.name}`,
    loan: box.loan,
    descriptionLines: [
      `${typeMeta.label} prestado/a: ${box.id} - ${box.name}`,
      `Prestado a: ${box.loan.borrower}`,
      box.location ? `Balda / Ubicación original: ${box.location}` : '',
      `Fecha préstamo: ${new Date(box.loan.loanDate).toLocaleDateString('es-ES')}`,
      box.loan.expectedReturnDate ? `Fecha prevista: ${box.loan.expectedReturnDate}` : '',
      box.loan.notes ? `Notas: ${box.loan.notes}` : '',
    ],
  });
}
