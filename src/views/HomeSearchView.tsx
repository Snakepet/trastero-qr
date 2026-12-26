import React, { useMemo, useRef, useState } from 'react';
import {
  Archive,
  Camera,
  Handshake,
  HelpCircle,
  MapPin,
  Mic,
  MicOff,
  Package,
  Plus,
  Search,
  X,
} from 'lucide-react';
import type { AppSettings, Box, Item, Photo } from '../types';
import { isLoanReminderDue, normalizeText } from '../db/database';
import { isSpeechRecognitionSupported, startSpanishDictation } from '../services/speechService';
import { LoanReminderBanner } from '../components/LoanReminderBanner';
import { OnboardingCard } from '../components/OnboardingCard';

interface HomeSearchViewProps {
  boxes: Box[];
  items: Item[];
  photos: Photo[];
  settings: AppSettings;
  onSelectBox: (boxId: string) => void;
  onCreateFirstBox: () => void;
  onGoToRecover: () => void;
  onOpenHelp: () => void;
  onFeedback: (msg: string) => void;
}

export const HomeSearchView: React.FC<HomeSearchViewProps> = ({
  boxes,
  items,
  photos,
  settings,
  onSelectBox,
  onCreateFirstBox,
  onGoToRecover,
  onOpenHelp,
  onFeedback,
}) => {
  const [query, setQuery] = useState('');
  const [listening, setListening] = useState(false);
  const stopVoiceRef = useRef<(() => void) | null>(null);

  const speechSupported = isSpeechRecognitionSupported();

  const boxMap = useMemo(() => new Map(boxes.map((b) => [b.id, b])), [boxes]);

  const itemPhotoThumbMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of photos) {
      if (p.entityType === 'item' && !map.has(p.entityId)) {
        map.set(p.entityId, p.dataUrl);
      }
    }
    return map;
  }, [photos]);

  const dueLoans = useMemo(() => items.filter((i) => isLoanReminderDue(i)), [items]);
  const activeLoansCount = useMemo(
    () => items.filter((i) => i.status === 'loaned').length,
    [items]
  );

  const normalizedQuery = normalizeText(query);

  const searchResults = useMemo(() => {
    if (!normalizedQuery) return { matchedItems: [] as Item[], matchedBoxes: [] as Box[] };

    const matchedBoxes = boxes.filter(
      (b) =>
        normalizeText(b.id).includes(normalizedQuery) ||
        normalizeText(b.name).includes(normalizedQuery) ||
        normalizeText(b.location).includes(normalizedQuery) ||
        normalizeText(b.category).includes(normalizedQuery)
    );

    const matchedItems = items.filter((item) => {
      const box = boxMap.get(item.boxId);
      const haystack = normalizeText(
        [
          item.name,
          item.description,
          ...(item.tags || []),
          box?.id || '',
          box?.name || '',
          box?.location || '',
        ].join(' ')
      );
      return haystack.includes(normalizedQuery);
    });

    return { matchedItems, matchedBoxes };
  }, [normalizedQuery, boxes, items, boxMap]);

  const toggleVoiceSearch = () => {
    if (listening) {
      stopVoiceRef.current?.();
      setListening(false);
      return;
    }
    setListening(true);
    stopVoiceRef.current = startSpanishDictation({
      onResult: (transcript) => setQuery(transcript),
      onError: (msg) => {
        onFeedback(msg);
        setListening(false);
      },
      onEnd: () => setListening(false),
    });
  };

  const showOnboarding = boxes.length === 0 && !settings.onboardingCompleted;

  return (
    <div className="space-y-5 pb-28">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Trastero QR</h1>
          <p className="text-xs text-slate-400">Buscador instantáneo offline</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenHelp}
            className="flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold text-xs active:scale-95 transition"
            aria-label="Abrir guía de ayuda"
          >
            <HelpCircle className="w-4 h-4 text-amber-400" />
            Ayuda
          </button>
          <button
            type="button"
            onClick={onCreateFirstBox}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs active:scale-95 transition"
          >
            <Plus className="w-4 h-4" />
            Nueva caja
          </button>
        </div>
      </div>

      {/* Onboarding Card when IndexedDB is empty */}
      {showOnboarding && (
        <OnboardingCard
          onStartFresh={onCreateFirstBox}
          onRecoverInventory={onGoToRecover}
        />
      )}

      {/* Instant Global Search Bar with Voice Dictation */}
      <div className="relative flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-5 h-5 text-amber-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar artículo, etiqueta, caja o balda..."
            className="w-full pl-11 pr-9 py-3.5 rounded-2xl bg-slate-900 border border-slate-700/90 text-white placeholder:text-slate-400 text-sm focus:outline-none focus:border-amber-400 shadow-lg"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full text-slate-400 hover:text-white"
              aria-label="Limpiar búsqueda"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {speechSupported && (
          <button
            type="button"
            onClick={toggleVoiceSearch}
            className={`p-3.5 rounded-2xl border shadow-lg transition active:scale-95 ${
              listening
                ? 'bg-rose-500 border-rose-400 text-white animate-pulse'
                : 'bg-slate-900 border-slate-700 text-amber-400 hover:bg-slate-800'
            }`}
            title="Buscar por voz (es-ES)"
            aria-label="Buscar por voz"
          >
            {listening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>
        )}
      </div>

      {/* Offline Weekly Loan Reminder Banner */}
      <LoanReminderBanner dueItems={dueLoans} boxMap={boxMap} onFeedback={onFeedback} />

      {/* Search Results */}
      {normalizedQuery ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>
              {searchResults.matchedItems.length} artículos · {searchResults.matchedBoxes.length}{' '}
              cajas
            </span>
          </div>

          {searchResults.matchedItems.length === 0 && searchResults.matchedBoxes.length === 0 ? (
            <div className="rounded-3xl bg-slate-900/70 border border-slate-800 p-8 text-center">
              <p className="text-sm text-slate-300">
                No se encontró nada para <strong className="text-white">"{query}"</strong>.
              </p>
            </div>
          ) : (
            <>
              {searchResults.matchedItems.length > 0 && (
                <div className="space-y-2">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Artículos encontrados
                  </h2>
                  {searchResults.matchedItems.map((item) => {
                    const box = boxMap.get(item.boxId);
                    const thumb = itemPhotoThumbMap.get(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onSelectBox(item.boxId)}
                        className="w-full text-left p-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800/90 border border-slate-800 flex items-center gap-3 active:scale-[0.99] transition"
                      >
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={item.name}
                            className="w-12 h-12 rounded-xl object-cover shrink-0 border border-slate-700"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-xl bg-slate-800 flex items-center justify-center shrink-0">
                            <Package className="w-5 h-5 text-slate-400" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm text-white truncate">
                              {item.name}
                            </span>
                            <span className="text-xs font-mono text-amber-400">
                              ×{item.quantity}
                            </span>
                            {item.status === 'loaned' && (
                              <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[10px] font-bold">
                                Prestado
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 text-xs text-amber-300 mt-0.5">
                            <Archive className="w-3.5 h-3.5 shrink-0" />
                            <span className="font-mono font-bold">{item.boxId}</span>
                            <span className="truncate text-slate-300">
                              {box?.name || 'Caja'}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 text-xs text-slate-400 mt-0.5 truncate">
                            <MapPin className="w-3 h-3 shrink-0 text-slate-500" />
                            {box?.location || 'Sin ubicación física'}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {searchResults.matchedBoxes.length > 0 && (
                <div className="space-y-2">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Cajas encontradas
                  </h2>
                  {searchResults.matchedBoxes.map((box) => (
                    <button
                      key={box.id}
                      type="button"
                      onClick={() => onSelectBox(box.id)}
                      className="w-full text-left p-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800/90 border border-slate-800 flex items-center gap-3"
                    >
                      <span
                        className="w-3 h-10 rounded-full shrink-0"
                        style={{ backgroundColor: box.color || '#f59e0b' }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-amber-400">
                            {box.id}
                          </span>
                          <span className="font-bold text-sm text-white truncate">{box.name}</span>
                        </div>
                        <p className="text-xs text-slate-400 flex items-center gap-1 mt-0.5 truncate">
                          <MapPin className="w-3 h-3 shrink-0" />
                          {box.location || 'Sin ubicación'}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      ) : (
        /* Dashboard summary when not searching */
        !showOnboarding && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800 flex items-center gap-3">
                <Archive className="w-6 h-6 text-amber-400 shrink-0" />
                <div>
                  <div className="text-xl font-extrabold text-white">{boxes.length}</div>
                  <div className="text-xs text-slate-400">Cajas</div>
                </div>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800 flex items-center gap-3">
                <Package className="w-6 h-6 text-sky-400 shrink-0" />
                <div>
                  <div className="text-xl font-extrabold text-white">{items.length}</div>
                  <div className="text-xs text-slate-400">Artículos</div>
                </div>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800 flex items-center gap-3">
                <Handshake className="w-6 h-6 text-rose-400 shrink-0" />
                <div>
                  <div className="text-xl font-extrabold text-white">{activeLoansCount}</div>
                  <div className="text-xs text-slate-400">Prestados</div>
                </div>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800 flex items-center gap-3">
                <Camera className="w-6 h-6 text-emerald-400 shrink-0" />
                <div>
                  <div className="text-xl font-extrabold text-white">{photos.length}</div>
                  <div className="text-xs text-slate-400">Fotos</div>
                </div>
              </div>
            </div>

            {boxes.length > 0 && (
              <div className="space-y-2.5">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Cajas actualizadas recientemente
                </h2>
                <div className="space-y-2">
                  {[...boxes]
                    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
                    .slice(0, 5)
                    .map((box) => {
                      const count = items.filter((i) => i.boxId === box.id).length;
                      return (
                        <button
                          key={box.id}
                          type="button"
                          onClick={() => onSelectBox(box.id)}
                          className="w-full text-left p-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800/90 border border-slate-800 flex items-center gap-3 active:scale-[0.99] transition"
                        >
                          <span
                            className="w-3 h-10 rounded-full shrink-0"
                            style={{ backgroundColor: box.color || '#f59e0b' }}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-bold text-amber-400">
                                {box.id}
                              </span>
                              <span className="font-bold text-sm text-white truncate">
                                {box.name}
                              </span>
                            </div>
                            <p className="text-xs text-slate-400 flex items-center gap-1 mt-0.5 truncate">
                              <MapPin className="w-3 h-3 shrink-0" />
                              {box.location || 'Sin ubicación'}
                            </p>
                          </div>
                          <span className="px-2.5 py-1 rounded-xl bg-slate-800 text-xs font-bold text-slate-300 shrink-0">
                            {count} {count === 1 ? 'art.' : 'arts.'}
                          </span>
                        </button>
                      );
                    })}
                </div>
              </div>
            )}
          </div>
        )
      )}
    </div>
  );
};
