import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Flashlight, FlashlightOff, Keyboard, X, AlertCircle, ScanLine } from 'lucide-react';

interface QrScannerModalProps {
  title?: string;
  subtitle?: string;
  onDetected: (code: string) => void;
  onClose: () => void;
}

export const QrScannerModal: React.FC<QrScannerModalProps> = ({
  title = 'Escanear QR de caja',
  subtitle = 'Apunta al código QR de la etiqueta',
  onDetected,
  onClose,
}) => {
  const scannerRegionId = useRef(`qr-reader-${Math.random().toString(36).slice(2, 8)}`);
  const html5QrRef = useRef<Html5Qrcode | null>(null);
  const videoTrackRef = useRef<MediaStreamTrack | null>(null);
  const handledRef = useRef(false);

  const [cameraError, setCameraError] = useState<string | null>(null);
  const [torchSupported, setTorchSupported] = useState<boolean>(false);
  const [torchChecked, setTorchChecked] = useState<boolean>(false);
  const [torchOn, setTorchOn] = useState<boolean>(false);
  const [showManualInput, setShowManualInput] = useState(false);
  const [manualCode, setManualCode] = useState('');

  useEffect(() => {
    let mounted = true;
    const regionId = scannerRegionId.current;
    const scanner = new Html5Qrcode(regionId, { verbose: false });
    html5QrRef.current = scanner;

    const startScanner = async () => {
      try {
        await scanner.start(
          { facingMode: 'environment' },
          {
            fps: 12,
            qrbox: { width: 240, height: 240 },
            aspectRatio: 1.0,
          },
          (decodedText) => {
            if (handledRef.current) return;
            handledRef.current = true;
            if (navigator.vibrate) {
              navigator.vibrate(60);
            }
            const clean = decodedText.trim();
            scanner
              .stop()
              .catch(() => {})
              .finally(() => {
                onDetected(clean);
              });
          },
          () => {
            // Frame without QR — ignore silently
          }
        );

        if (!mounted) return;

        // Inspect underlying video track capabilities for torch support
        setTimeout(() => {
          if (!mounted) return;
          const container = document.getElementById(regionId);
          const videoEl = container?.querySelector('video') as HTMLVideoElement | null;
          const stream = videoEl?.srcObject as MediaStream | null;
          const track = stream?.getVideoTracks?.()[0] || null;
          videoTrackRef.current = track;

          if (track && typeof track.getCapabilities === 'function') {
            const caps = track.getCapabilities() as MediaTrackCapabilities & { torch?: boolean };
            setTorchSupported(Boolean(caps?.torch));
          } else {
            setTorchSupported(false);
          }
          setTorchChecked(true);
        }, 350);
      } catch (err) {
        if (!mounted) return;
        const message =
          err instanceof Error
            ? err.message
            : 'No se pudo acceder a la cámara. Comprueba los permisos del navegador.';
        setCameraError(message);
        setTorchChecked(true);
      }
    };

    startScanner();

    return () => {
      mounted = false;
      if (videoTrackRef.current && torchOn) {
        videoTrackRef.current
          .applyConstraints({
            advanced: [{ torch: false } as MediaTrackConstraintSet],
          })
          .catch(() => {});
      }
      if (html5QrRef.current) {
        html5QrRef.current
          .stop()
          .then(() => html5QrRef.current?.clear())
          .catch(() => {});
      }
    };
  }, [onDetected]);

  const handleToggleTorch = async () => {
    const track = videoTrackRef.current;
    if (!track || !torchSupported) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      setTorchSupported(false);
      setTorchOn(false);
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = manualCode.trim().toUpperCase();
    if (!trimmed) return;
    handledRef.current = true;
    html5QrRef.current
      ?.stop()
      .catch(() => {})
      .finally(() => onDetected(trimmed));
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black text-white">
      {/* Header */}
      <div className="flex items-center justify-between px-4 pt-4 pb-3 bg-gradient-to-b from-black/90 to-transparent z-10">
        <div>
          <h2 className="text-lg font-bold flex items-center gap-2">
            <ScanLine className="w-5 h-5 text-amber-400" />
            {title}
          </h2>
          <p className="text-xs text-slate-300">{subtitle}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-2.5 rounded-full bg-slate-800/90 hover:bg-slate-700 text-white active:scale-95 transition"
          aria-label="Cerrar escáner"
        >
          <X className="w-6 h-6" />
        </button>
      </div>

      {/* Camera Viewfinder */}
      <div className="relative flex-1 flex items-center justify-center overflow-hidden">
        <div
          id={scannerRegionId.current}
          className="w-full h-full [&>video]:w-full [&>video]:h-full [&>video]:object-cover"
        />

        {/* High-contrast reticle overlay */}
        {!cameraError && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="relative w-64 h-64">
              {/* High-contrast amber corner brackets */}
              <div className="absolute top-0 left-0 w-10 h-10 border-t-4 border-l-4 border-amber-400 rounded-tl-xl shadow-[0_0_12px_rgba(251,191,36,0.7)]" />
              <div className="absolute top-0 right-0 w-10 h-10 border-t-4 border-r-4 border-amber-400 rounded-tr-xl shadow-[0_0_12px_rgba(251,191,36,0.7)]" />
              <div className="absolute bottom-0 left-0 w-10 h-10 border-b-4 border-l-4 border-amber-400 rounded-bl-xl shadow-[0_0_12px_rgba(251,191,36,0.7)]" />
              <div className="absolute bottom-0 right-0 w-10 h-10 border-b-4 border-r-4 border-amber-400 rounded-br-xl shadow-[0_0_12px_rgba(251,191,36,0.7)]" />
              <div className="absolute inset-x-4 top-1/2 h-0.5 bg-amber-400/70 animate-pulse" />
            </div>
          </div>
        )}

        {cameraError && (
          <div className="absolute inset-4 flex flex-col items-center justify-center bg-slate-900/95 rounded-2xl p-6 text-center border border-slate-700">
            <AlertCircle className="w-12 h-12 text-rose-400 mb-3" />
            <p className="font-semibold text-base mb-1">Cámara no disponible</p>
            <p className="text-sm text-slate-300 mb-4 max-w-xs">{cameraError}</p>
            <button
              type="button"
              onClick={() => setShowManualInput(true)}
              className="px-4 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-semibold text-sm"
            >
              Introducir ID manualmente
            </button>
          </div>
        )}
      </div>

      {/* Bottom Thumb Controls: Large Floating Torch Button + Manual Fallback */}
      <div className="px-5 pt-4 pb-8 bg-gradient-to-t from-black via-black/95 to-transparent flex flex-col items-center gap-3 z-10">
        {showManualInput ? (
          <form onSubmit={handleManualSubmit} className="w-full max-w-sm flex gap-2">
            <input
              type="text"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="Ej. BOX-001"
              autoFocus
              className="flex-1 px-4 py-3 rounded-xl bg-slate-800 border border-slate-600 text-white placeholder:text-slate-400 font-mono uppercase focus:outline-none focus:border-amber-400"
            />
            <button
              type="submit"
              className="px-5 py-3 rounded-xl bg-amber-500 text-slate-950 font-bold active:scale-95 transition"
            >
              Abrir
            </button>
          </form>
        ) : (
          <div className="flex items-center justify-center gap-4 w-full">
            <button
              type="button"
              onClick={handleToggleTorch}
              disabled={!torchSupported}
              className={`flex items-center justify-center gap-3 px-7 py-4 rounded-2xl font-bold text-base shadow-xl transition active:scale-95 min-w-[210px] ${
                !torchSupported
                  ? 'bg-slate-800/80 text-slate-500 border border-slate-700 cursor-not-allowed'
                  : torchOn
                  ? 'bg-amber-400 text-slate-950 shadow-amber-400/30'
                  : 'bg-slate-800 text-white border border-amber-400/60 hover:bg-slate-700'
              }`}
            >
              {torchOn ? (
                <>
                  <FlashlightOff className="w-6 h-6" />
                  Apagar Linterna
                </>
              ) : (
                <>
                  <Flashlight className="w-6 h-6 text-amber-400" />
                  Encender Linterna
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowManualInput(true)}
              className="p-4 rounded-2xl bg-slate-800/90 border border-slate-700 text-slate-200 hover:bg-slate-700 active:scale-95 transition"
              title="Escribir ID manualmente"
              aria-label="Escribir ID manualmente"
            >
              <Keyboard className="w-6 h-6" />
            </button>
          </div>
        )}

        {torchChecked && !torchSupported && !cameraError && (
          <p className="text-xs text-slate-400 text-center">
            Linterna no soportada por este navegador/cámara (el escáner sigue funcionando).
          </p>
        )}
      </div>
    </div>
  );
};
