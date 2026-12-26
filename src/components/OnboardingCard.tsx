import React from 'react';
import { Archive, CloudDownload, PlusCircle, ShieldCheck } from 'lucide-react';

interface OnboardingCardProps {
  onStartFresh: () => void;
  onRecoverInventory: () => void;
}

export const OnboardingCard: React.FC<OnboardingCardProps> = ({
  onStartFresh,
  onRecoverInventory,
}) => {
  return (
    <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-amber-950/30 border border-amber-500/30 p-6 shadow-2xl space-y-5">
      <div className="flex items-center gap-3">
        <div className="w-14 h-14 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center shrink-0">
          <Archive className="w-7 h-7 text-amber-400" />
        </div>
        <div>
          <h2 className="text-xl font-extrabold text-white">Bienvenido a Trastero QR</h2>
          <p className="text-xs text-slate-300 mt-0.5">
            100% offline-first · Tu inventario siempre contigo, incluso sin cobertura.
          </p>
        </div>
      </div>

      <p className="text-sm text-slate-300 leading-relaxed">
        Tu base de datos local está vacía (<strong className="text-white">0 cajas</strong>). ¿Cómo
        quieres empezar?
      </p>

      <div className="space-y-3">
        <button
          type="button"
          onClick={onStartFresh}
          className="w-full p-4 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold flex items-center gap-3 active:scale-[0.98] transition text-left"
        >
          <PlusCircle className="w-6 h-6 shrink-0" />
          <div>
            <div className="text-base">Empezar un inventario nuevo</div>
            <div className="text-xs font-medium text-slate-900/80">
              Crea tu primera caja (BOX-001) y genera su etiqueta QR
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={onRecoverInventory}
          className="w-full p-4 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-bold flex items-center gap-3 active:scale-[0.98] transition text-left"
        >
          <CloudDownload className="w-6 h-6 text-amber-400 shrink-0" />
          <div>
            <div className="text-base">Recuperar mi inventario</div>
            <div className="text-xs font-normal text-slate-300">
              Desde Google Drive o un archivo local (.json)
            </div>
          </div>
        </button>
      </div>

      <div className="flex items-center gap-2 text-[11px] text-slate-400 pt-1">
        <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
        <span>Tus datos y fotos comprimidas se guardan localmente en IndexedDB.</span>
      </div>
    </div>
  );
};
