# Despliegue: Amplify + Render + Neon

Arquitectura recomendada para este proyecto:

- **AWS Amplify Hosting** publica el frontend React/Vite.
- **Render** ejecuta la API FastAPI. La configuración de servicio está en
  [`render.yaml`](../render.yaml).
- **Neon** aloja PostgreSQL. Supabase PostgreSQL también funciona con el
  backend si se usa su URL de conexión con SSL.

El navegador se conecta a FastAPI; únicamente FastAPI se conecta a PostgreSQL.
No pongas la URL de la base ni secretos en Amplify o en variables `VITE_*`.

## 1. Crear la base en Neon

1. Crea un proyecto PostgreSQL en Neon y, si es posible, elige una región
   cercana a Render.
2. Copia la cadena de conexión PostgreSQL que proporciona Neon. Conserva sus
   parámetros SSL (normalmente `sslmode=require`) y mantenla privada.
3. En el SQL Editor de Neon, ejecuta una vez
   [`backend/sql/schema.sql`](../backend/sql/schema.sql) para una base vacía.
   Neon ya crea la base: **no ejecutes** `create_database.sql`.

`schema.sql` crea las tablas actuales, incluidas las columnas para imágenes de
productos. Si vas a migrar datos desde PostgreSQL local, no ejecutes el esquema
encima de una base con tablas existentes; primero exporta e importa los datos.
Si el origen usa un esquema antiguo sin las columnas de imágenes, aplica
[`backend/sql/upgrade_product_images.sql`](../backend/sql/upgrade_product_images.sql)
una sola vez a la base importada.

## 2. Publicar FastAPI en Render

1. Sube el repositorio a GitHub y confirma que Render tenga acceso a él.
2. En Render, crea un **Blueprint** desde el repositorio. Render detectará
   [`render.yaml`](../render.yaml) y configurará el servicio web, el comando de
   inicio y la comprobación de salud.
3. En las variables de entorno del servicio, completa:

   | Variable | Valor |
   | --- | --- |
   | `DATABASE_URL` | Cadena de conexión de Neon con sus parámetros SSL |
   | `FRONTEND_ORIGINS` | Dominio exacto de Amplify, por ejemplo `https://main.<id>.amplifyapp.com` |
   | `FRONTEND_BASE_URL` | El mismo dominio de Amplify; se usa en enlaces de recuperación de contraseña |

   `JWT_SECRET_KEY` se genera automáticamente en el Blueprint. No la reemplaces
   por una clave de ejemplo ni la publiques.
4. Si necesitas recuperación de contraseña por correo, configura además
   `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD` y `SMTP_FROM` en
   Render.
5. Espera a que el despliegue termine y guarda la URL HTTPS asignada al API,
   por ejemplo `https://brasa-erp-api.onrender.com`.

Render debe tener acceso de red a Neon; Neon es un servicio externo y la API usa
la URL SSL de Neon. Revisa los costos y las condiciones vigentes del plan antes
de crear servicios.

## 3. Conectar Amplify al API

La configuración existente de [`amplify.yml`](../amplify.yml) construye
`frontend/` y publica `dist/`. En los ajustes de Amplify:

1. Verifica que la raíz del monorepo sea `frontend`.
2. Define estas variables de entorno de compilación:

   | Variable | Valor |
   | --- | --- |
   | `AMPLIFY_MONOREPO_APP_ROOT` | `frontend` |
   | `VITE_API_URL` | URL HTTPS de Render, sin agregar `/api` ni `/health` |

3. Guarda los cambios y vuelve a desplegar la rama conectada.
4. Si usas un dominio personalizado o una URL de preview de Amplify, agrega
   también ese origen a `FRONTEND_ORIGINS` en Render, separado por comas.

`VITE_API_URL` se incorpora al código descargado por los navegadores. Solo debe
contener la URL pública del API, nunca credenciales.

## 4. Verificar el despliegue

Abre `https://<url-del-api>/health`. Debe responder `{"status":"ok"}`. Este
endpoint también consulta PostgreSQL, así que un error indica que hay que
revisar `DATABASE_URL`, el estado de Neon y los registros de Render.

Después abre el sitio de Amplify y prueba iniciar sesión, crear un producto y
cargar una imagen. Si el navegador reporta un error CORS, verifica que
`FRONTEND_ORIGINS` coincida exactamente con el origen visible en la barra del
navegador (protocolo y dominio, sin ruta).

## Variables locales

| Variable | Dónde | Uso |
| --- | --- | --- |
| `VITE_API_URL` | Compilación del frontend | URL pública HTTPS del API |
| `DATABASE_URL` | Render, solo backend | Conexión SSL a PostgreSQL |
| `JWT_SECRET_KEY` | Render, solo backend | Firma de sesiones |
| `FRONTEND_ORIGINS` | Render, solo backend | Orígenes web permitidos por CORS |
| `FRONTEND_BASE_URL` | Render, solo backend | Dominio para enlaces de recuperación |
