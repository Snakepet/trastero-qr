# Trastero QR — Inventario Offline-First (APK Android + PWA)

Aplicación 100% offline-first para gestionar el inventario de un trastero con cajas QR, fotos comprimidas, control de préstamos con recordatorios semanales, etiquetas imprimibles en papel (A4 PDF) y en 3D (`.STL` binario + `.SVG`), dictado por voz (`es-ES`) y sincronización opcional con **Google Drive mediante Google Apps Script (`apps-script/Code.gs`)** (mismo sistema sencillo que *Eurogrúas Valeriano*).

---

## 1. Instalar la app

### Opción A: APK Android (recomendada para Android)
1. Descarga **`Trastero-QR.apk`** desde la sección **Releases** de GitHub (o pásalo por WhatsApp).
2. Ábrelo en el móvil y acepta **Instalar aplicaciones desconocidas** si Android lo pide.
3. ¡Listo! Se instala como app nativa con cámara, linterna, micrófono y exportación de archivos.

### Opción B: PWA en Android / iPhone (sin tiendas)
Abre **https://snakepet.github.io/trastero-qr/**:
- **Android (Chrome):** menú `⋮` → **Instalar aplicación**.
- **iPhone / iPad (Safari):** botón **Compartir** → **Añadir a pantalla de inicio**.

---

## 2. Configurar Google Drive con Google Apps Script (3 minutos)

Sin Google Cloud Console ni OAuth complejo. Todo se hace con el archivo [`apps-script/Code.gs`](./apps-script/Code.gs) (también puedes copiarlo o descargarlo desde **Ajustes** dentro de la propia app):

1. Abre [script.google.com](https://script.google.com/) con tu cuenta de Google y pulsa **Nuevo proyecto**.
2. Borra el código de ejemplo y pega el contenido de **`apps-script/Code.gs`**.
3. *(Opcional)* En **Configuración del proyecto → Propiedades de secuencia de comandos**, añade `SECRET_TOKEN` con una clave corta.
4. Pulsa **Implementar → Nueva implementación**:
   - Tipo: **Aplicación web**
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier usuario**
5. Acepta los permisos de **Google Drive** y copia la **URL de la aplicación web** (`https://script.google.com/macros/s/.../exec`).
6. Abre **Trastero QR → Ajustes → Google Drive (Apps Script)**, pega la URL (y el token si lo definiste), pulsa **Guardar URL** y **Probar conexión**.

> Consulta la guía detallada en [`apps-script/README.md`](./apps-script/README.md).

---

## 3. Desarrollo local y compilación de APK

```bash
npm install
npm run dev          # Servidor local
npm run build        # Compila dist/ (PWA)
npm run android:sync # Compila y sincroniza con Android (Capacitor)
```

Para generar un APK release firmado localmente:
1. Configura `JAVA_HOME` (JDK 21), `ANDROID_HOME` (Android SDK) y `android/local.properties`.
2. Crea `android/trastero-release.keystore` y `android/keystore.properties` (están en `.gitignore`, no se suben a GitHub).
3. Ejecuta `.\gradlew.bat assembleRelease` dentro de `android/`.
