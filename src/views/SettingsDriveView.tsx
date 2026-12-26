import React, { useState } from 'react';
import {
  BellRing,
  BookOpen,
  CheckCircle2,
  Cloud,
  CloudDownload,
  CloudUpload,
  Copy,
  Download,
  HelpCircle,
  Moon,
  Printer,
  RefreshCw,
  Sun,
  Upload,
  Wifi,
} from 'lucide-react';
import rawCodeGs from '../../apps-script/Code.gs?raw';
import {
  WEEKDAYS_ES,
  type AppSettings,
  type BackupPayload,
  type BackupSummary,
  type Box,
} from '../types';
import { updateSettings } from '../db/database';
import {
  downloadLocalBackupJson,
  getBackupSummary,
  restoreBackupMerge,
  restoreBackupReplace,
  validateBackupPayload,
} from '../services/backupService';
import {
  materializeDriveBackup,
  pingAppsScript,
  previewDriveBackup,
  syncWithDrive,
  uploadBackupToDrive,
  type DriveBackupPreview,
} from '../services/googleDriveService';
import { saveOrShareFile } from '../services/nativeFileService';
import { QrLabelExportModal } from '../components/QrLabelExportModal';
import { RestorePreviewModal } from '../components/RestorePreviewModal';

interface SettingsDriveViewProps {
  boxes: Box[];
  settings: AppSettings;
  onOpenHelp: () => void;
  onFeedback: (msg: string) => void;
}

async function copyText(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // Fallback for older WebViews
    }
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();
  document.execCommand('copy');
  textarea.remove();
}

export const SettingsDriveView: React.FC<SettingsDriveViewProps> = ({
  boxes,
  settings,
  onOpenHelp,
  onFeedback,
}) => {
  const [scriptUrl, setScriptUrl] = useState(settings.appsScriptUrl || '');
  const [scriptToken, setScriptToken] = useState(settings.appsScriptToken || '');
  const [showDriveHelp, setShowDriveHelp] = useState(!settings.appsScriptUrl);
  const [showExportLabels, setShowExportLabels] = useState(false);

  // Active Drive operation progress
  const [opProgress, setOpProgress] = useState<{ percent: number; message: string } | null>(null);
  const [opError, setOpError] = useState<string | null>(null);
  const [opSuccess, setOpSuccess] = useState<string | null>(null);

  // Pending restore preview (either from Google Drive or local JSON file)
  const [restoreSource, setRestoreSource] = useState<
    | { kind: 'drive'; preview: DriveBackupPreview; summary: BackupSummary }
    | { kind: 'file'; payload: BackupPayload; summary: BackupSummary; filename: string }
    | null
  >(null);
  const [restoreProgress, setRestoreProgress] = useState<{
    percent: number;
    message: string;
  } | null>(null);

  const persistScriptSettings = async () => {
    const cleanUrl = scriptUrl.trim();
    const cleanToken = scriptToken.trim();
    await updateSettings({ appsScriptUrl: cleanUrl, appsScriptToken: cleanToken });
    return { cleanUrl, cleanToken };
  };

  const handleSaveScript = async () => {
    setOpError(null);
    setOpSuccess(null);
    await persistScriptSettings();
    onFeedback('Configuración de Apps Script guardada.');
  };

  const handleTestConnection = async () => {
    setOpError(null);
    setOpSuccess(null);
    const { cleanUrl, cleanToken } = await persistScriptSettings();
    try {
      setOpProgress({ percent: 40, message: 'Probando conexión con Google Apps Script...' });
      const res = await pingAppsScript(cleanUrl, cleanToken);
      const details = res.hasBackup
        ? `Copia encontrada (${res.existingPhotoIds?.length ?? 0} fotos en Drive).`
        : 'Carpeta lista. Aún no hay copia guardada.';
      const msg = `Conexión correcta (v${res.scriptVersion || '1.0'}). ${details}`;
      setOpSuccess(msg);
      onFeedback('Conexión correcta con Google Drive.');
    } catch (err) {
      setOpError(err instanceof Error ? err.message : 'Error al probar conexión.');
    } finally {
      setOpProgress(null);
    }
  };

  const handleCopyCodeGs = async () => {
    try {
      await copyText(rawCodeGs);
      onFeedback('Code.gs copiado al portapapeles.');
    } catch {
      setOpError('No se pudo copiar automáticamente. Usa "Descargar Code.gs".');
    }
  };

  const handleDownloadCodeGs = async () => {
    try {
      const blob = new Blob([rawCodeGs], { type: 'text/plain;charset=utf-8' });
      await saveOrShareFile({
        filename: 'Code.gs',
        blob,
        mimeType: 'text/plain;charset=utf-8',
        title: 'Trastero QR — Code.gs (Apps Script)',
        share: true,
      });
      onFeedback('Archivo Code.gs listo para compartir o guardar.');
    } catch (err) {
      setOpError(err instanceof Error ? err.message : 'No se pudo exportar Code.gs.');
    }
  };

  const handleToggleTheme = async () => {
    const next = settings.theme === 'dark' ? 'light' : 'dark';
    await updateSettings({ theme: next });
  };

  const handleUploadDrive = async () => {
    setOpError(null);
    setOpSuccess(null);
    const { cleanUrl, cleanToken } = await persistScriptSettings();
    try {
      setOpProgress({ percent: 5, message: 'Iniciando subida a Google Drive...' });
      const res = await uploadBackupToDrive(cleanUrl, cleanToken, (percent, message) =>
        setOpProgress({ percent, message })
      );
      const msg = `Copia subida a Drive (${res.uploadedPhotos} fotos nuevas sincronizadas).`;
      setOpSuccess(msg);
      onFeedback(msg);
    } catch (err) {
      setOpError(err instanceof Error ? err.message : 'Error al subir a Google Drive.');
    } finally {
      setOpProgress(null);
    }
  };

  const handleSyncDrive = async () => {
    setOpError(null);
    setOpSuccess(null);
    const { cleanUrl, cleanToken } = await persistScriptSettings();
    try {
      setOpProgress({ percent: 5, message: 'Sincronizando con Google Drive...' });
      const res = await syncWithDrive(cleanUrl, cleanToken, (percent, message) =>
        setOpProgress({ percent, message })
      );
      const msg = `Sincronizado: ${res.boxesUpdated} cajas y ${res.itemsUpdated} artículos fusionados.`;
      setOpSuccess(msg);
      onFeedback(msg);
    } catch (err) {
      setOpError(err instanceof Error ? err.message : 'Error al sincronizar con Google Drive.');
    } finally {
      setOpProgress(null);
    }
  };

  const handleOpenDriveRecovery = async () => {
    setOpError(null);
    setOpSuccess(null);
    const { cleanUrl, cleanToken } = await persistScriptSettings();
    try {
      setOpProgress({ percent: 10, message: 'Buscando copia en Google Drive...' });
      const preview = await previewDriveBackup(cleanUrl, cleanToken, (percent, message) =>
        setOpProgress({ percent, message })
      );
      setRestoreSource({ kind: 'drive', preview, summary: preview.summary });
    } catch (err) {
      setOpError(err instanceof Error ? err.message : 'No se pudo leer la copia en Google Drive.');
    } finally {
      setOpProgress(null);
    }
  };

  const handleImportJsonFile = async (file: File) => {
    setOpError(null);
    setOpSuccess(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const check = validateBackupPayload(parsed);
      if (!check.valid || !check.payload) {
        setOpError(check.error || 'Archivo JSON inválido.');
        return;
      }
      setRestoreSource({
        kind: 'file',
        payload: check.payload,
        summary: getBackupSummary(check.payload),
        filename: file.name,
      });
    } catch {
      setOpError('No se pudo leer el archivo JSON seleccionado.');
    }
  };

  const executeRestore = async (mode: 'replace' | 'merge') => {
    if (!restoreSource) return;
    setOpError(null);
    setOpSuccess(null);
    try {
      let payload: BackupPayload;
      if (restoreSource.kind === 'drive') {
        const cleanUrl = scriptUrl.trim() || settings.appsScriptUrl;
        const cleanToken = scriptToken.trim() || settings.appsScriptToken;
        setRestoreProgress({ percent: 5, message: 'Descargando copia desde Google Drive...' });
        payload = await materializeDriveBackup(
          cleanUrl,
          cleanToken,
          restoreSource.preview,
          (p, m) => setRestoreProgress({ percent: Math.round(p * 0.7), message: m })
        );
      } else {
        payload = restoreSource.payload;
      }

      const progressOffset = restoreSource.kind === 'drive' ? 70 : 0;
      const progressScale = restoreSource.kind === 'drive' ? 0.3 : 1;

      if (mode === 'replace') {
        await restoreBackupReplace(payload, (p, m) =>
          setRestoreProgress({
            percent: progressOffset + Math.round(p * progressScale),
            message: m,
          })
        );
        onFeedback('Inventario reemplazado correctamente.');
      } else {
        const merged = await restoreBackupMerge(payload, (p, m) =>
          setRestoreProgress({
            percent: progressOffset + Math.round(p * progressScale),
            message: m,
          })
        );
        onFeedback(
          `Fusión completada: ${merged.boxesUpdated} cajas, ${merged.itemsUpdated} artículos, ${merged.photosAdded} fotos.`
        );
      }

      setRestoreSource(null);
    } catch (err) {
      setOpError(err instanceof Error ? err.message : 'Error durante la restauración.');
    } finally {
      setRestoreProgress(null);
    }
  };

  const formatDate = (iso?: string) => {
    if (!iso) return 'Nunca';
    const d = new Date(iso);
    return Number.isNaN(d.getTime())
      ? iso
      : d.toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' });
  };

  return (
    <div className="space-y-5 pb-28">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold">Ajustes y Drive</h1>
          <p className="text-xs text-slate-400">
            Sincronización, copias de seguridad y preferencias offline
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenHelp}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-xs font-bold shrink-0"
        >
          <BookOpen className="w-4 h-4" />
          Guía
        </button>
      </div>

      {/* Google Drive via Google Apps Script Section */}
      <section className="rounded-3xl bg-slate-900 border border-slate-800 p-4 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Cloud className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="font-bold text-white text-base">Google Drive (Apps Script)</h2>
              <p className="text-[11px] text-slate-400">
                Carpeta: <span className="font-mono text-slate-300">Inventario_Trastero_App</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowDriveHelp((v) => !v)}
            className="p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-amber-400"
            title="Instrucciones de Google Apps Script"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
        </div>

        {/* Last Sync Status */}
        <div className="flex items-center justify-between text-xs px-3 py-2 rounded-xl bg-slate-800/70 text-slate-300">
          <span>Última sincronización:</span>
          <strong className="text-amber-300">{formatDate(settings.lastDriveSyncAt)}</strong>
        </div>

        {/* Apps Script URL + optional token */}
        <div className="space-y-2.5">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              URL de Google Apps Script (Web App)
            </label>
            <input
              type="url"
              value={scriptUrl}
              onChange={(e) => setScriptUrl(e.target.value)}
              placeholder="https://script.google.com/macros/s/.../exec"
              className="w-full px-3 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white font-mono placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Token secreto (opcional, igual que SECRET_TOKEN)
            </label>
            <input
              type="password"
              value={scriptToken}
              onChange={(e) => setScriptToken(e.target.value)}
              placeholder="Opcional"
              className="w-full px-3 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white font-mono placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleSaveScript}
              className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-amber-300"
            >
              Guardar URL
            </button>
            <button
              type="button"
              disabled={opProgress !== null}
              onClick={handleTestConnection}
              className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-sky-300 flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <Wifi className="w-3.5 h-3.5" />
              Probar conexión
            </button>
          </div>
        </div>

        {/* Script Help + Copy/Download Code.gs */}
        {showDriveHelp && (
          <div className="p-3.5 rounded-2xl bg-slate-800/90 border border-slate-700 text-xs text-slate-300 space-y-2.5 leading-relaxed">
            <p className="font-bold text-amber-300">
              Instalación en 3 minutos (igual que Eurogrúas Partes):
            </p>
            <ol className="list-decimal list-inside space-y-1">
              <li>
                Copia o descarga <code className="text-amber-200">Code.gs</code> aquí abajo.
              </li>
              <li>
                Abre <span className="font-mono text-white">script.google.com</span> →{' '}
                <strong>Nuevo proyecto</strong> y pega el código.
              </li>
              <li>
                Pulsa <strong>Implementar → Nueva implementación → Aplicación web</strong>.
              </li>
              <li>
                Elige Ejecutar como: <strong>Yo</strong> · Acceso: <strong>Cualquier usuario</strong>.
              </li>
              <li>
                Copia la URL <code className="text-amber-200">https://script.google.com/macros/s/.../exec</code>,
                pégala arriba y pulsa <strong>Probar conexión</strong>.
              </li>
            </ol>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={handleCopyCodeGs}
                className="py-2 px-3 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 font-bold text-xs flex items-center justify-center gap-1.5"
              >
                <Copy className="w-3.5 h-3.5" />
                Copiar Code.gs
              </button>
              <button
                type="button"
                onClick={handleDownloadCodeGs}
                className="py-2 px-3 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-bold text-xs flex items-center justify-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                Descargar Code.gs
              </button>
            </div>
          </div>
        )}

        {/* Active Progress */}
        {opProgress && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-slate-300">
              <span>{opProgress.message}</span>
              <span className="font-mono text-amber-400">{opProgress.percent}%</span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-amber-400 transition-all duration-300"
                style={{ width: `${Math.max(5, opProgress.percent)}%` }}
              />
            </div>
          </div>
        )}

        {opSuccess && (
          <p className="text-xs text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 rounded-xl p-3 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{opSuccess}</span>
          </p>
        )}

        {opError && (
          <p className="text-xs text-rose-300 bg-rose-500/15 border border-rose-500/30 rounded-xl p-3">
            {opError}
          </p>
        )}

        {/* Drive Action Buttons */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={opProgress !== null}
            onClick={handleUploadDrive}
            className="py-3 px-3 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-bold text-xs flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.98] transition"
          >
            <CloudUpload className="w-4 h-4 text-sky-400" />
            Subir copia a Drive
          </button>

          <button
            type="button"
            disabled={opProgress !== null}
            onClick={handleSyncDrive}
            className="py-3 px-3 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-bold text-xs flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.98] transition"
          >
            <RefreshCw className="w-4 h-4 text-emerald-400" />
            Sincronizar
          </button>
        </div>

        {/* Prominent Recovery Button */}
        <button
          type="button"
          disabled={opProgress !== null}
          onClick={handleOpenDriveRecovery}
          className="w-full py-3.5 px-4 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.98] transition shadow-lg shadow-amber-500/15"
        >
          <CloudDownload className="w-5 h-5" />
          Recuperar copia desde Google Drive
        </button>
      </section>

      {/* Emergency Local Backup */}
      <section className="rounded-3xl bg-slate-900 border border-slate-800 p-4 space-y-3">
        <h2 className="font-bold text-white text-base">Copia local de emergencia (.json)</h2>
        <p className="text-xs text-slate-400">
          Exporta todo tu inventario y fotos en un archivo JSON o importa una copia con validación
          de esquema.
        </p>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={async () => {
              try {
                await downloadLocalBackupJson();
                onFeedback('Copia de seguridad (.json) exportada.');
              } catch (err) {
                setOpError(err instanceof Error ? err.message : 'Error al exportar copia JSON.');
              }
            }}
            className="py-3 px-3 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 font-semibold text-xs flex items-center justify-center gap-2"
          >
            <Download className="w-4 h-4 text-amber-400" />
            Descargar copia (.json)
          </button>

          <label className="py-3 px-3 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer">
            <Upload className="w-4 h-4 text-emerald-400" />
            Importar copia (.json)
            <input
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleImportJsonFile(file);
                e.target.value = '';
              }}
            />
          </label>
        </div>
      </section>

      {/* Export Labels Shortcut */}
      <section className="rounded-3xl bg-slate-900 border border-slate-800 p-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="font-bold text-white text-sm">Exportar Etiquetas QR</h2>
          <p className="text-xs text-slate-400">Papel A4 (PDF) o placas 3D (.STL / .SVG)</p>
        </div>
        <button
          type="button"
          disabled={boxes.length === 0}
          onClick={() => setShowExportLabels(true)}
          className="px-4 py-2.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-xs font-bold flex items-center gap-1.5 disabled:opacity-40"
        >
          <Printer className="w-4 h-4" />
          Abrir
        </button>
      </section>

      {/* Preferences: Weekly Review Day & Dark/Light Mode */}
      <section className="rounded-3xl bg-slate-900 border border-slate-800 p-4 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BellRing className="w-5 h-5 text-amber-400 shrink-0" />
            <div>
              <h2 className="font-bold text-white text-sm">Día de revisión semanal</h2>
              <p className="text-xs text-slate-400">Preferencia para revisar préstamos</p>
            </div>
          </div>
          <select
            value={settings.weeklyReviewDay}
            onChange={async (e) => {
              await updateSettings({ weeklyReviewDay: parseInt(e.target.value, 10) });
              onFeedback('Día de revisión semanal actualizado.');
            }}
            className="px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white font-semibold"
          >
            {WEEKDAYS_ES.map((day, idx) => (
              <option key={day} value={idx}>
                {day}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-800">
          <div className="flex items-center gap-2.5">
            {settings.theme === 'dark' ? (
              <Moon className="w-5 h-5 text-amber-400" />
            ) : (
              <Sun className="w-5 h-5 text-amber-400" />
            )}
            <div>
              <h2 className="font-bold text-white text-sm">Apariencia</h2>
              <p className="text-xs text-slate-400">
                {settings.theme === 'dark'
                  ? 'Modo oscuro (alto contraste para trastero)'
                  : 'Modo claro'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleToggleTheme}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-white"
          >
            Cambiar a {settings.theme === 'dark' ? 'Claro' : 'Oscuro'}
          </button>
        </div>
      </section>

      {showExportLabels && (
        <QrLabelExportModal boxes={boxes} onClose={() => setShowExportLabels(false)} />
      )}

      {restoreSource && (
        <RestorePreviewModal
          sourceLabel={
            restoreSource.kind === 'drive'
              ? 'Google Drive · Inventario_Trastero_App/inventario_backup.json'
              : `Archivo local · ${restoreSource.filename}`
          }
          summary={restoreSource.summary}
          progress={restoreProgress}
          onReplaceAll={() => executeRestore('replace')}
          onMergeByDate={() => executeRestore('merge')}
          onClose={() => {
            if (!restoreProgress) setRestoreSource(null);
          }}
        />
      )}
    </div>
  );
};
