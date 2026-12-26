import React, { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Archive,
  Handshake,
  QrCode,
  Search,
  Settings,
  WifiOff,
} from 'lucide-react';
import { db, DEFAULT_SETTINGS, updateSettings } from './db/database';
import type { TabKey } from './types';
import { BoxDetailView } from './components/BoxDetailView';
import { BoxFormModal } from './components/BoxFormModal';
import { HelpGuideModal } from './components/HelpGuideModal';
import { QrScannerModal } from './components/QrScannerModal';
import { BoxesView } from './views/BoxesView';
import { HomeSearchView } from './views/HomeSearchView';
import { LoansView } from './views/LoansView';
import { SettingsDriveView } from './views/SettingsDriveView';

export function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [selectedBoxId, setSelectedBoxId] = useState<string | null>(null);
  const [showScanner, setShowScanner] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [creatingBox, setCreatingBox] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  // Live IndexedDB queries (Dexie)
  const boxes = useLiveQuery(() => db.boxes.toArray(), [], []);
  const items = useLiveQuery(() => db.items.toArray(), [], []);
  const photos = useLiveQuery(() => db.photos.toArray(), [], []);
  const rawSettings = useLiveQuery(() => db.settings.get('singleton'), []);
  const settings = rawSettings || DEFAULT_SETTINGS;

  // Apply Dark / Light theme class to <html>
  useEffect(() => {
    const html = document.documentElement;
    if (settings.theme === 'light') {
      html.classList.remove('dark');
      html.classList.add('light');
    } else {
      html.classList.remove('light');
      html.classList.add('dark');
    }
  }, [settings.theme]);

  // Track online/offline status
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const showFeedback = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const activeBox = useMemo(
    () => (selectedBoxId ? boxes.find((b) => b.id === selectedBoxId) || null : null),
    [boxes, selectedBoxId]
  );

  const activeBoxItems = useMemo(
    () => (selectedBoxId ? items.filter((i) => i.boxId === selectedBoxId) : []),
    [items, selectedBoxId]
  );

  const loanedCount = useMemo(
    () =>
      items.filter((i) => i.status === 'loaned').length +
      boxes.filter((b) => b.status === 'loaned').length,
    [items, boxes]
  );

  const handleQrDetected = (decodedCode: string) => {
    setShowScanner(false);
    const normalized = decodedCode.trim().toUpperCase();
    const match = boxes.find((b) => b.id.toUpperCase() === normalized);
    if (match) {
      setSelectedBoxId(match.id);
      setActiveTab('boxes');
      showFeedback(`Abierta caja ${match.id} (${match.name})`);
    } else {
      showFeedback(`No existe ninguna caja con ID "${normalized}".`);
    }
  };

  const handleSelectBox = (boxId: string) => {
    setSelectedBoxId(boxId);
  };

  const handleStartFresh = async () => {
    await updateSettings({ onboardingCompleted: true });
    setCreatingBox(true);
  };

  const handleGoToRecover = async () => {
    await updateSettings({ onboardingCompleted: true });
    setSelectedBoxId(null);
    setActiveTab('settings');
  };

  const switchTab = (tab: TabKey) => {
    if (tab === 'scan') {
      setShowScanner(true);
      return;
    }
    setSelectedBoxId(null);
    setActiveTab(tab);
  };

  return (
    <div className="min-h-dvh bg-slate-950 text-slate-100 transition-colors duration-200">
      {/* Offline Indicator Pill */}
      {!isOnline && (
        <div className="sticky top-0 z-30 bg-amber-500 text-slate-950 text-xs font-bold py-1.5 px-4 flex items-center justify-center gap-1.5">
          <WifiOff className="w-3.5 h-3.5" />
          Modo sin conexión — Todos tus cambios se guardan localmente
        </div>
      )}

      {/* Main Content Container */}
      <main className="max-w-2xl mx-auto px-4 pt-4">
        {activeBox ? (
          <BoxDetailView
            box={activeBox}
            allBoxes={boxes}
            items={activeBoxItems}
            photos={photos}
            onBack={() => setSelectedBoxId(null)}
            onFeedback={showFeedback}
          />
        ) : activeTab === 'home' ? (
          <HomeSearchView
            boxes={boxes}
            items={items}
            photos={photos}
            settings={settings}
            onSelectBox={handleSelectBox}
            onCreateFirstBox={handleStartFresh}
            onGoToRecover={handleGoToRecover}
            onOpenHelp={() => setShowHelp(true)}
            onFeedback={showFeedback}
          />
        ) : activeTab === 'boxes' ? (
          <BoxesView
            boxes={boxes}
            items={items}
            photos={photos}
            onSelectBox={handleSelectBox}
            onCreateBox={() => setCreatingBox(true)}
          />
        ) : activeTab === 'loans' ? (
          <LoansView
            boxes={boxes}
            items={items}
            onSelectBox={handleSelectBox}
            onFeedback={showFeedback}
          />
        ) : (
          <SettingsDriveView
            boxes={boxes}
            settings={settings}
            onOpenHelp={() => setShowHelp(true)}
            onFeedback={showFeedback}
          />
        )}
      </main>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-40 max-w-[90vw] px-4 py-2.5 rounded-2xl bg-slate-800 border border-amber-500/50 text-white text-xs font-semibold shadow-2xl animate-fade-in">
          {toast}
        </div>
      )}

      {/* Native-style Bottom Navigation Bar (5 slots with large central QR button) */}
      <nav
        aria-label="Navegación principal"
        className="fixed bottom-0 inset-x-0 z-30 bg-slate-900/95 backdrop-blur-md border-t border-slate-800 pb-[env(safe-area-inset-bottom)]"
      >
        <div className="max-w-2xl mx-auto grid grid-cols-5 items-center h-16 px-1">
          <button
            type="button"
            onClick={() => switchTab('home')}
            className={`flex flex-col items-center justify-center gap-0.5 py-1 transition ${
              !activeBox && activeTab === 'home'
                ? 'text-amber-400'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Search className="w-5 h-5" />
            <span className="text-[10px] font-semibold">Inicio</span>
          </button>

          <button
            type="button"
            onClick={() => switchTab('boxes')}
            className={`flex flex-col items-center justify-center gap-0.5 py-1 transition ${
              activeBox || activeTab === 'boxes'
                ? 'text-amber-400'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Archive className="w-5 h-5" />
            <span className="text-[10px] font-semibold">Inventario</span>
          </button>

          {/* Central Large Scan QR Button */}
          <div className="flex items-center justify-center -mt-6">
            <button
              type="button"
              onClick={() => switchTab('scan')}
              className="w-15 h-15 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-xl shadow-amber-500/30 border-4 border-slate-950 flex flex-col items-center justify-center active:scale-95 transition"
              aria-label="Escanear QR"
            >
              <QrCode className="w-7 h-7 stroke-[2.4]" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => switchTab('loans')}
            className={`relative flex flex-col items-center justify-center gap-0.5 py-1 transition ${
              !activeBox && activeTab === 'loans'
                ? 'text-amber-400'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <div className="relative">
              <Handshake className="w-5 h-5" />
              {loanedCount > 0 && (
                <span className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-extrabold flex items-center justify-center">
                  {loanedCount}
                </span>
              )}
            </div>
            <span className="text-[10px] font-semibold">Prestados</span>
          </button>

          <button
            type="button"
            onClick={() => switchTab('settings')}
            className={`flex flex-col items-center justify-center gap-0.5 py-1 transition ${
              !activeBox && activeTab === 'settings'
                ? 'text-amber-400'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Settings className="w-5 h-5" />
            <span className="text-[10px] font-semibold">Ajustes</span>
          </button>
        </div>
      </nav>

      {/* Modals */}
      {showScanner && (
        <QrScannerModal
          onDetected={handleQrDetected}
          onClose={() => setShowScanner(false)}
        />
      )}

      {showHelp && <HelpGuideModal onClose={() => setShowHelp(false)} />}

      {creatingBox && (
        <BoxFormModal
          onSaved={async (newBox) => {
            await updateSettings({ onboardingCompleted: true });
            setSelectedBoxId(newBox.id);
            showFeedback(`Caja ${newBox.id} creada.`);
          }}
          onClose={() => setCreatingBox(false)}
        />
      )}
    </div>
  );
}

export default App;
