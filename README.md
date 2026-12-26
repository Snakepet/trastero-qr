# Trastero QR — Inventario Offline-First (PWA)

Aplicación web progresiva (**PWA**) 100% offline-first para gestionar el inventario de un trastero con cajas QR, fotos comprimidas, control de préstamos con recordatorios semanales, etiquetas imprimibles en papel (A4 PDF) y en 3D (`.STL` binario + `.SVG`), dictado por voz (`es-ES`) y sincronización opcional con **Google Drive**.

---

## 1. Publicar gratis en GitHub Pages (paso a paso)

Este proyecto ya incluye el archivo automático `.github/workflows/deploy-pages.yml` para publicarse solo en GitHub Pages.

### Paso A: Subir el proyecto a GitHub
1. Entra en [github.com](https://github.com) y pulsa **New** (Nuevo repositorio).
2. Ponle nombre, por ejemplo `trastero-qr`, déjalo en **Public** (necesario para GitHub Pages gratis) y pulsa **Create repository**.
3. Descomprime este `.zip` en una carpeta de tu ordenador y sube los archivos de una de estas dos formas:
   - **Con Git (recomendado):** abre una terminal dentro de la carpeta y ejecuta:
     ```bash
     git init
     git add .
     git commit -m "Primera version Trastero QR"
     git branch -M main
     git remote add origin https://github.com/TU_USUARIO/trastero-qr.git
     git push -u origin main
     ```
   - **Sin terminal (desde la web):** en tu repositorio recién creado, pulsa **uploading an existing file**, arrastra todos los archivos y carpetas (incluyendo la carpeta `.github`) y pulsa **Commit changes**.

### Paso B: Activar GitHub Pages
1. En tu repositorio de GitHub, ve a **Settings** (Configuración) → **Pages** (en el menú izquierdo).
2. En **Build and deployment → Source**, elige **GitHub Actions**.
3. Ve a la pestaña **Actions** arriba: verás ejecutarse el flujo **Deploy PWA to GitHub Pages** (tarda ~1 minuto).
4. Cuando salga el tick verde, tu app estará online y con HTTPS en:
   ```
   https://TU_USUARIO.github.io/trastero-qr/
   ```

---

## 2. Instalar en el móvil (Android e iOS, sin tiendas)

Una vez tengas la URL HTTPS de GitHub Pages (o Vercel/Netlify):

- **Android (Chrome):**
  1. Abre la URL en Chrome.
  2. Pulsa el menú `⋮` (arriba a la derecha) → **Instalar aplicación** (o **Añadir a pantalla de inicio**).
- **iPhone / iPad (Safari):**
  1. Abre la URL en **Safari** (importante: debe ser Safari en iOS).
  2. Pulsa el botón **Compartir** (cuadrado con flecha hacia arriba) → **Añadir a pantalla de inicio** → **Añadir**.

Desde ese momento la app funciona **100% sin conexión** (cámara QR, linterna, búsqueda, fotos, préstamos y etiquetas).

---

## 3. Configurar Google Drive (opcional, para copias en la nube)

La app funciona sin Google Drive (puedes usar copias locales `.json` en Ajustes). Si quieres sincronización automática con Google Drive (`Inventario_Trastero_App/`):

1. Entra en [console.cloud.google.com](https://console.cloud.google.com/) y crea un proyecto nuevo (ej. `Trastero QR`).
2. Ve a **APIs y servicios → Biblioteca**, busca **Google Drive API** y pulsa **Habilitar**.
3. Ve a **APIs y servicios → Pantalla de consentimiento de OAuth**:
   - Tipo de usuario: **Externo** → **Crear**.
   - Rellena nombre (`Trastero QR`) y correo de contacto.
   - En **Permisos (Scopes)** añade `https://www.googleapis.com/auth/drive.file`.
   - En **Usuarios de prueba**, añade el correo de Gmail de quien vaya a usar la app.
4. Ve a **APIs y servicios → Credenciales → Crear credenciales → ID de cliente de OAuth**:
   - Tipo de aplicación: **Aplicación web**.
   - En **Orígenes de JavaScript autorizados**, añade tu dominio (sin barra final ni subruta), por ejemplo:
     - `https://TU_USUARIO.github.io`
     - `http://localhost:5173` (si quieres probarlo en local)
   - Pulsa **Crear** y copia el **ID de cliente** (`xxxx.apps.googleusercontent.com`).
5. Abre la app en el móvil → pestaña **Ajustes** → pega el **Client ID** → **Guardar**.

---

## 4. Desarrollo local (opcional)

```bash
npm install
npm run dev
```

Compilar para producción:

```bash
npm run build
npm run preview
```
