import React from 'react';
import {
  Archive,
  ArrowRightLeft,
  BookOpen,
  Camera,
  Cloud,
  Handshake,
  Mic,
  Printer,
  QrCode,
  Search,
  WifiOff,
  X,
} from 'lucide-react';

interface HelpGuideModalProps {
  onClose: () => void;
}

const GUIDE_SECTIONS = [
  {
    icon: Archive,
    color: 'text-amber-400',
    bg: 'bg-amber-500/15 border-amber-500/30',
    title: '1. Registra cajas, maletines u objetos sueltos',
    steps: [
      'Pulsa "+ Nuevo" en Inicio o Inventario y elige: Caja (BOX-001), Maletín (MAL-001) u Objeto suelto (OBJ-001).',
      'Indica claramente la balda / ubicación física (ej. "Estantería A · Balda 2" o "Pared izquierda · Suelo").',
      'Dentro de su ficha pulsa "Etiqueta QR" para descargar el PDF A4 (papel) o el archivo 3D (.STL / .SVG).',
      'Para imprimir varias etiquetas a la vez, ve a Inventario → Etiquetas.',
    ],
  },
  {
    icon: QrCode,
    color: 'text-amber-400',
    bg: 'bg-amber-500/15 border-amber-500/30',
    title: '2. Escanea con linterna en el trastero',
    steps: [
      'Pulsa el botón central grande de QR en la barra inferior.',
      'Apunta al código de cualquier caja para abrir su contenido al instante.',
      'Si hay poca luz, usa el botón grande "Encender Linterna" abajo (en algunos iPhone Safari puede no soportarlo, pero el escáner sigue funcionando).',
      'Si una etiqueta está dañada, pulsa el icono de teclado para escribir el ID (ej. BOX-001).',
    ],
  },
  {
    icon: Mic,
    color: 'text-sky-400',
    bg: 'bg-sky-500/15 border-sky-500/30',
    title: '3. Añade artículos por voz y fotos comprimidas',
    steps: [
      'Dentro de una caja, pulsa "+ Añadir".',
      'Pulsa el micrófono para dictar en español. Puedes dictar varios a la vez diciendo comas o "y" (ej. "taladro, brocas y cinta aislante") y se crearán por separado.',
      'Haz fotos con "Cámara trasera" o "Galería": la app las comprime automáticamente para que no llenen el móvil.',
      'Toca cualquier miniatura de foto para verla en pantalla completa, añadir más o borrarla.',
    ],
  },
  {
    icon: Search,
    color: 'text-emerald-400',
    bg: 'bg-emerald-500/15 border-emerald-500/30',
    title: '4. Encuentra cualquier objeto al segundo',
    steps: [
      'En Inicio escribe (o dicta con el micrófono) el nombre del objeto, etiqueta o balda.',
      'No importan las mayúsculas ni las tildes.',
      'Te dirá exactamente en qué caja está y su ubicación física. Toca el resultado para abrir la caja.',
    ],
  },
  {
    icon: ArrowRightLeft,
    color: 'text-violet-400',
    bg: 'bg-violet-500/15 border-violet-500/30',
    title: '5. Mueve objetos entre cajas (uno, parcial o en lote)',
    steps: [
      'En un artículo pulsa "Mover". Si tienes más de 1 unidad, puedes elegir cuántas mover.',
      'Pulsa "Escanear QR destino" para apuntar directamente a la caja donde lo vas a meter.',
      'Para mover varios a la vez, pulsa "Seleccionar" dentro de la caja, márcalos y pulsa "Mover seleccionados".',
    ],
  },
  {
    icon: Handshake,
    color: 'text-rose-400',
    bg: 'bg-rose-500/15 border-rose-500/30',
    title: '6. Controla préstamos y avisos semanales',
    steps: [
      'Pulsa "Prestar" en cualquier caja, maletín, objeto suelto o artículo individual e indica a quién se lo dejas.',
      'El recordatorio semanal (cada 7 días) viene activado por defecto y te avisará en Inicio y en Prestados.',
      'Desde la pestaña Prestados puedes marcarlo como devuelto (vuelve a su balda original) o descargar el aviso semanal (.ics) para tu calendario.',
    ],
  },
  {
    icon: Cloud,
    color: 'text-cyan-400',
    bg: 'bg-cyan-500/15 border-cyan-500/30',
    title: '7. Funciona sin cobertura + Copias de seguridad',
    steps: [
      'Todo se guarda en tu móvil: puedes usar la app al 100% sin internet ni cobertura.',
      'En Ajustes puedes descargar una copia local (.json) cuando quieras o pegar tu URL de Google Apps Script (tienes el botón para copiar/descargar Code.gs ahí mismo) para sincronizar con Google Drive.',
    ],
  },
];

export const HelpGuideModal: React.FC<HelpGuideModalProps> = ({ onClose }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full max-w-lg max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 bg-slate-900/95 border-b border-slate-800">
          <div>
            <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-amber-400" />
              Guía rápida de uso
            </h2>
            <p className="text-xs text-slate-400">Cómo sacar partido a Trastero QR</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-slate-800 text-slate-300 hover:text-white"
            aria-label="Cerrar guía"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 space-y-3.5 overflow-y-auto">
          {/* Quick offline badge */}
          <div className="flex items-center gap-2.5 p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>
              <strong>100% Offline:</strong> Todo se guarda en tu teléfono. No necesitas cobertura
              en el trastero.
            </span>
          </div>

          {GUIDE_SECTIONS.map((sec) => {
            const Icon = sec.icon;
            return (
              <div
                key={sec.title}
                className="rounded-2xl bg-slate-800/60 border border-slate-700/70 p-4 space-y-2.5"
              >
                <div className="flex items-center gap-2.5">
                  <div className={`p-2 rounded-xl border ${sec.bg}`}>
                    <Icon className={`w-4 h-4 ${sec.color}`} />
                  </div>
                  <h3 className="font-bold text-sm text-white">{sec.title}</h3>
                </div>
                <ul className="space-y-1.5 text-xs text-slate-300 leading-relaxed list-disc pl-5">
                  {sec.steps.map((step, idx) => (
                    <li key={idx}>{step}</li>
                  ))}
                </ul>
              </div>
            );
          })}

          {/* Tip for 3D & Paper */}
          <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs leading-relaxed">
            <Printer className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <p>
              <strong>Consejo para etiquetas 3D:</strong> imprime la base en blanco mate y haz un
              cambio de filamento a negro mate en la capa del relieve para que el escáner lo lea al
              instante sin reflejos.
            </p>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-slate-400 px-1">
            <Camera className="w-3.5 h-3.5 shrink-0" />
            <span>
              Recuerda instalar la app en tu pantalla de inicio (Chrome en Android / Safari en
              iPhone) para abrirla como una app nativa.
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-800 bg-slate-900/95">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm active:scale-[0.98] transition"
          >
            ¡Entendido!
          </button>
        </div>
      </div>
    </div>
  );
};
