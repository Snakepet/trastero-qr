/**
 * Trastero QR — Google Apps Script Backend (Google Drive)
 *
 * Funciones:
 *  - Crea/verifica la carpeta "Inventario_Trastero_App" y su subcarpeta "photos" en tu Drive.
 *  - Guarda copias completas JSON ("inventario_backup.json").
 *  - Sube fotos comprimidas por lotes sin re-subir las que ya existen.
 *  - Permite previsualizar la copia remota sin descargar las fotos.
 *  - Descarga fotos por lotes para restaurar o fusionar en cualquier móvil.
 *
 * Seguridad opcional:
 *  Configura SECRET_TOKEN en Configuración del proyecto -> Propiedades de secuencia de comandos.
 */

var ROOT_FOLDER_NAME = 'Inventario_Trastero_App';
var PHOTOS_FOLDER_NAME = 'photos';
var BACKUP_FILENAME = 'inventario_backup.json';
var SCRIPT_VERSION = '1.0';

function doGet() {
  return jsonResponse({
    ok: true,
    service: 'Trastero QR Sync',
    scriptVersion: SCRIPT_VERSION,
    timestamp: new Date().toISOString()
  });
}

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var payload = JSON.parse(raw);

    // Validar token secreto si está configurado
    var expectedToken = PropertiesService.getScriptProperties().getProperty('SECRET_TOKEN');
    if (expectedToken && payload.token !== expectedToken) {
      return jsonResponse({ ok: false, error: 'Token secreto inválido.' });
    }

    var action = payload.action || 'ping';

    if (action === 'ping') {
      var folders = ensureFolders_();
      var backupInfo = readBackupMetadata_(folders.root);
      var existingIds = listPhotoIds_(folders.photos);
      return jsonResponse({
        ok: true,
        scriptVersion: SCRIPT_VERSION,
        message: 'Conexión correcta con Google Drive.',
        folderName: ROOT_FOLDER_NAME,
        folderId: folders.root.getId(),
        hasBackup: backupInfo.hasBackup,
        lastExportedAt: backupInfo.exportedAt,
        existingPhotoIds: existingIds
      });
    }

    if (action === 'listPhotos') {
      var listFolders = ensureFolders_();
      var ids = listPhotoIds_(listFolders.photos);
      return jsonResponse({
        ok: true,
        photoIds: ids
      });
    }

    if (action === 'uploadPhotos') {
      var upFolders = ensureFolders_();
      var incomingPhotos = Array.isArray(payload.photos) ? payload.photos : [];
      var existingMap = buildFileNameMap_(upFolders.photos);
      var uploadedCount = 0;

      for (var i = 0; i < incomingPhotos.length; i++) {
        var ph = incomingPhotos[i];
        if (!ph || !ph.id || !ph.dataUrl) continue;
        var fileName = String(ph.id) + '.txt';
        if (!existingMap[fileName]) {
          upFolders.photos.createFile(fileName, String(ph.dataUrl), MimeType.PLAIN_TEXT);
          existingMap[fileName] = true;
          uploadedCount++;
        }
      }

      return jsonResponse({
        ok: true,
        uploadedCount: uploadedCount
      });
    }

    if (action === 'saveBackup') {
      if (!payload.backup || typeof payload.backup !== 'object') {
        return jsonResponse({ ok: false, error: 'Falta el objeto backup.' });
      }
      var saveFolders = ensureFolders_();
      var backupContent = JSON.stringify(payload.backup);
      upsertTextFile_(saveFolders.root, BACKUP_FILENAME, backupContent, MimeType.PLAIN_TEXT);
      return jsonResponse({
        ok: true,
        savedAt: new Date().toISOString(),
        exportedAt: payload.backup.exportedAt || new Date().toISOString()
      });
    }

    if (action === 'preview') {
      var prevFolders = ensureFolders_();
      var backupFile = findFileByName_(prevFolders.root, BACKUP_FILENAME);
      if (!backupFile) {
        return jsonResponse({
          ok: false,
          error: 'No se encontró "' + BACKUP_FILENAME + '" en la carpeta "' + ROOT_FOLDER_NAME + '".'
        });
      }
      var text = backupFile.getBlob().getDataAsString('UTF-8');
      var parsed = JSON.parse(text);
      return jsonResponse({
        ok: true,
        backup: parsed
      });
    }

    if (action === 'downloadPhotos') {
      var dlFolders = ensureFolders_();
      var requestedIds = Array.isArray(payload.photoIds) ? payload.photoIds : [];
      var fileMap = buildFileObjectMap_(dlFolders.photos);
      var outPhotos = [];

      for (var j = 0; j < requestedIds.length; j++) {
        var pid = String(requestedIds[j]);
        var f = fileMap[pid + '.txt'];
        if (f) {
          try {
            outPhotos.push({
              id: pid,
              dataUrl: f.getBlob().getDataAsString('UTF-8')
            });
          } catch (readErr) {
            // Ignorar foto individual dañada sin abortar la descarga
          }
        }
      }

      return jsonResponse({
        ok: true,
        photos: outPhotos
      });
    }

    return jsonResponse({ ok: false, error: 'Acción desconocida: ' + action });
  } catch (err) {
    return jsonResponse({
      ok: false,
      error: (err && err.message) ? err.message : String(err)
    });
  }
}

function ensureFolders_() {
  var root = getOrCreateFolder_(null, ROOT_FOLDER_NAME);
  var photos = getOrCreateFolder_(root, PHOTOS_FOLDER_NAME);
  return { root: root, photos: photos };
}

function getOrCreateFolder_(parentFolder, name) {
  var iter = parentFolder
    ? parentFolder.getFoldersByName(name)
    : DriveApp.getFoldersByName(name);
  while (iter.hasNext()) {
    var folder = iter.next();
    if (!folder.isTrashed()) {
      return folder;
    }
  }
  return parentFolder
    ? parentFolder.createFolder(name)
    : DriveApp.createFolder(name);
}

function findFileByName_(folder, name) {
  var iter = folder.getFilesByName(name);
  while (iter.hasNext()) {
    var file = iter.next();
    if (!file.isTrashed()) {
      return file;
    }
  }
  return null;
}

function upsertTextFile_(folder, name, content, mimeType) {
  var existing = findFileByName_(folder, name);
  if (existing) {
    existing.setContent(content);
    return existing;
  }
  return folder.createFile(name, content, mimeType || MimeType.PLAIN_TEXT);
}

function listPhotoIds_(photosFolder) {
  var ids = [];
  var iter = photosFolder.getFiles();
  while (iter.hasNext()) {
    var file = iter.next();
    if (file.isTrashed()) continue;
    var name = file.getName();
    if (name.slice(-4) === '.txt') {
      ids.push(name.slice(0, -4));
    }
  }
  return ids;
}

function buildFileNameMap_(folder) {
  var map = {};
  var iter = folder.getFiles();
  while (iter.hasNext()) {
    var file = iter.next();
    if (!file.isTrashed()) {
      map[file.getName()] = true;
    }
  }
  return map;
}

function buildFileObjectMap_(folder) {
  var map = {};
  var iter = folder.getFiles();
  while (iter.hasNext()) {
    var file = iter.next();
    if (!file.isTrashed()) {
      map[file.getName()] = file;
    }
  }
  return map;
}

function readBackupMetadata_(rootFolder) {
  var file = findFileByName_(rootFolder, BACKUP_FILENAME);
  if (!file) {
    return { hasBackup: false, exportedAt: null };
  }
  try {
    var data = JSON.parse(file.getBlob().getDataAsString('UTF-8'));
    return {
      hasBackup: true,
      exportedAt: data.exportedAt || null
    };
  } catch (err) {
    return { hasBackup: true, exportedAt: null };
  }
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
