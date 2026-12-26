# Sincronización con Google Drive vía Google Apps Script (`Code.gs`)

Este script reemplaza la configuración complicada de Google Cloud Console / OAuth 2.0 por el mismo sistema sencillo de **Eurogrúas Valeriano**: solo hay que pegarlo en Google Apps Script y copiar la URL en la app.

Guarda automáticamente en tu cuenta de Google Drive:
- **`Mi unidad/Inventario_Trastero_App/inventario_backup.json`** (cajas, artículos, préstamos, recordatorios, historiales y ajustes).
- **`Mi unidad/Inventario_Trastero_App/photos/`** (fotos comprimidas `.txt`, sin re-subir las que ya existen).

## Pasos de instalación (3 minutos)

1. Abre [script.google.com](https://script.google.com/) con tu cuenta de Google y pulsa **Nuevo proyecto**.
2. Borra el código de ejemplo y pega el contenido completo de [`Code.gs`](./Code.gs).
3. *(Opcional recomendado)* En **Configuración del proyecto → Propiedades de secuencia de comandos**, añade:
   - Propiedad: `SECRET_TOKEN`
   - Valor: una clave corta que solo conozcas tú (ej. `TRASTERO-2026`).
4. Pulsa **Implementar → Nueva implementación**:
   - Tipo: **Aplicación web**
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier usuario**
5. Acepta los permisos de **Google Drive** y copia la **URL de la aplicación web** (`https://script.google.com/macros/s/.../exec`).
6. Abre **Trastero QR → Ajustes → Google Drive**:
   - Pega la **URL de Google Apps Script** (y el token si lo definiste).
   - Pulsa **Guardar** y luego **Probar conexión**.
   - Ya puedes usar **Subir copia a Drive**, **Sincronizar** y **Recuperar copia desde Google Drive**.

## Si actualizas `Code.gs` en el futuro
1. Pega el nuevo código encima del antiguo en `script.google.com`.
2. Pulsa **Implementar → Administrar implementaciones → Editar (lápiz) → Nueva versión → Implementar**.
