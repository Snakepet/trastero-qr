import React, { useMemo, useState } from 'react';
import { Archive, Briefcase, Handshake, MapPin, Plus, Printer, Wrench } from 'lucide-react';
import { CONTAINER_TYPES, type Box, type ContainerType, type Item, type Photo } from '../types';
import { getContainerType } from '../db/database';
import { QrLabelExportModal } from '../components/QrLabelExportModal';

interface BoxesViewProps {
  boxes: Box[];
  items: Item[];
  photos: Photo[];
  onSelectBox: (boxId: string) => void;
  onCreateBox: () => void;
}

const TYPE_ICONS: Record<ContainerType, React.FC<{ className?: string }>> = {
  box: Archive,
  case: Briefcase,
  loose: Wrench,
};

export const BoxesView: React.FC<BoxesViewProps> = ({
  boxes,
  items,
  photos,
  onSelectBox,
  onCreateBox,
}) => {
  const [selectedType, setSelectedType] = useState<'all' | ContainerType>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('Todas');
  const [showExportModal, setShowExportModal] = useState(false);

  const counts = useMemo(() => {
    let box = 0;
    let caseCount = 0;
    let loose = 0;
    for (const b of boxes) {
      const t = getContainerType(b);
      if (t === 'case') caseCount++;
      else if (t === 'loose') loose++;
      else box++;
    }
    return { all: boxes.length, box, case: caseCount, loose };
  }, [boxes]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    boxes.forEach((b) => set.add(b.category || 'Otros'));
    return ['Todas', ...Array.from(set).sort()];
  }, [boxes]);

  const boxCoverMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of photos) {
      if (p.entityType === 'box' && !map.has(p.entityId)) {
        map.set(p.entityId, p.dataUrl);
      }
    }
    return map;
  }, [photos]);

  const itemCountMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const it of items) {
      map.set(it.boxId, (map.get(it.boxId) || 0) + 1);
    }
    return map;
  }, [items]);

  const loanedItemCountMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const it of items) {
      if (it.status === 'loaned') {
        map.set(it.boxId, (map.get(it.boxId) || 0) + 1);
      }
    }
    return map;
  }, [items]);

  const filteredBoxes = useMemo(() => {
    return boxes
      .filter((b) => (selectedType === 'all' ? true : getContainerType(b) === selectedType))
      .filter((b) =>
        selectedCategory === 'Todas' ? true : (b.category || 'Otros') === selectedCategory
      )
      .sort((a, b) => a.id.localeCompare(b.id));
  }, [boxes, selectedType, selectedCategory]);

  const typeTabs: { key: 'all' | ContainerType; label: string; count: number }[] = [
    { key: 'all', label: 'Todos', count: counts.all },
    { key: 'box', label: 'Cajas', count: counts.box },
    { key: 'case', label: 'Maletines', count: counts.case },
    { key: 'loose', label: 'Sueltos', count: counts.loose },
  ];

  return (
    <div className="space-y-4 pb-28">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold">Inventario</h1>
          <p className="text-xs text-slate-400">
            {counts.box} cajas · {counts.case} maletines · {counts.loose} sueltos
          </p>
        </div>
        <div className="flex items-center gap-2">
          {boxes.length > 0 && (
            <button
              type="button"
              onClick={() => setShowExportModal(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-400 text-xs font-bold"
            >
              <Printer className="w-4 h-4" />
              Etiquetas
            </button>
          )}
          <button
            type="button"
            onClick={onCreateBox}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs active:scale-95 transition"
          >
            <Plus className="w-4 h-4" />
            Nuevo
          </button>
        </div>
      </div>

      {/* Type Filter Pills */}
      <div className="grid grid-cols-4 gap-1.5">
        {typeTabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setSelectedType(tab.key)}
            className={`py-2 px-1 rounded-xl text-[11px] font-bold transition flex flex-col items-center leading-tight border ${
              selectedType === tab.key
                ? 'bg-amber-500 text-slate-950 border-amber-400 shadow'
                : 'bg-slate-900 border-slate-800 text-slate-300'
            }`}
          >
            <span>{tab.label}</span>
            <span
              className={`font-mono text-[10px] mt-0.5 ${
                selectedType === tab.key ? 'text-slate-950/80' : 'text-amber-400'
              }`}
            >
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* Category Filter Pills */}
      {categories.length > 2 && (
        <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
                selectedCategory === cat
                  ? 'bg-slate-700 text-white border border-amber-400/60'
                  : 'bg-slate-900 border border-slate-800 text-slate-300'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {/* Grid of boxes/cases/loose items */}
      {filteredBoxes.length === 0 ? (
        <div className="rounded-3xl bg-slate-900/60 border border-dashed border-slate-700 p-10 text-center space-y-3">
          <Archive className="w-10 h-10 text-slate-500 mx-auto" />
          <p className="text-sm text-slate-400">
            {boxes.length === 0
              ? 'No hay nada registrado todavía.'
              : 'No hay elementos con este filtro.'}
          </p>
          <button
            type="button"
            onClick={onCreateBox}
            className="px-4 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-sm"
          >
            + Añadir caja, maletín u objeto
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {filteredBoxes.map((box) => {
            const type = getContainerType(box);
            const meta = CONTAINER_TYPES[type];
            const TypeIcon = TYPE_ICONS[type];
            const cover = boxCoverMap.get(box.id);
            const count = itemCountMap.get(box.id) || 0;
            const loanedInside = loanedItemCountMap.get(box.id) || 0;
            const isLoaned = box.status === 'loaned' && Boolean(box.loan);

            return (
              <button
                key={box.id}
                type="button"
                onClick={() => onSelectBox(box.id)}
                className={`text-left rounded-2xl bg-slate-900 hover:bg-slate-800/90 border p-3.5 flex items-center gap-3 active:scale-[0.99] transition shadow ${
                  isLoaned ? 'border-rose-500/50' : 'border-slate-800'
                }`}
              >
                {cover ? (
                  <img
                    src={cover}
                    alt={box.name}
                    className="w-14 h-14 rounded-xl object-cover shrink-0 border border-slate-700"
                  />
                ) : (
                  <div
                    className="w-14 h-14 rounded-xl flex flex-col items-center justify-center shrink-0 text-slate-950"
                    style={{ backgroundColor: box.color || '#f59e0b' }}
                  >
                    <TypeIcon className="w-5 h-5" />
                    <span className="font-mono font-extrabold text-[10px] leading-none mt-0.5">
                      {box.id.split('-')[1] || box.id}
                    </span>
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-200 text-[10px] font-bold">
                      {meta.shortLabel}
                    </span>
                    <span className="font-mono text-xs font-bold text-amber-400">{box.id}</span>
                  </div>
                  <h3 className="font-bold text-white text-sm truncate mt-0.5">{box.name}</h3>
                  <p className="text-xs text-amber-200/90 flex items-center gap-1 mt-0.5 truncate">
                    <MapPin className="w-3 h-3 text-amber-400 shrink-0" />
                    {box.location || 'Sin balda'}
                  </p>
                  {isLoaned ? (
                    <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-md bg-rose-500/20 border border-rose-500/40 text-rose-300 text-[10px] font-bold">
                      <Handshake className="w-3 h-3" />
                      Prestado a {box.loan?.borrower}
                    </span>
                  ) : loanedInside > 0 ? (
                    <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-300 text-[10px] font-bold">
                      <Handshake className="w-3 h-3" />
                      {loanedInside} prest.
                    </span>
                  ) : null}
                </div>

                <div className="text-right shrink-0">
                  {type === 'loose' && count === 0 ? (
                    isLoaned ? (
                      <span className="px-2 py-1 rounded-lg bg-rose-500/20 text-rose-300 text-[10px] font-bold">
                        Fuera
                      </span>
                    ) : (
                      <span className="px-2 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 text-[10px] font-bold">
                        En balda
                      </span>
                    )
                  ) : (
                    <>
                      <div className="text-lg font-extrabold text-white leading-none">{count}</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        {type === 'loose'
                          ? count === 1
                            ? 'pieza'
                            : 'piezas'
                          : count === 1
                          ? 'artículo'
                          : 'artículos'}
                      </div>
                    </>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {showExportModal && (
        <QrLabelExportModal boxes={boxes} onClose={() => setShowExportModal(false)} />
      )}
    </div>
  );
};
