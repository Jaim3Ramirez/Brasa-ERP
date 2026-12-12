# Despliegue: Amplify + Railway + Neon

Arquitectura de este despliegue:

- **AWS Amplify Hosting** publica el frontend React/Vite.
- **Railway** ejecuta la API FastAPI desde `backend/`.
- **Neon** aloja PostgreSQL. Supabase PostgreSQL también puede usarse con su
  cadena de conexión SSL.

El navegador se conecta a FastAPI; únicamente FastAPI se conecta a PostgreSQL.
No pongas la URL de la base ni secretos en Amplify o en variables `VITE_*`.

## 1. Publicar los cambios en GitHub

Conecta a Railway y Amplify la rama que contiene el código actual. Confirma que
los cambios estén subidos antes de crear los servicios.

## 2. Crear la base en Neon

1. Crea un proyecto PostgreSQL en Neon y, si es posible, elige una región
   cercana a Railway.
2. Copia la cadena de conexión PostgreSQL de Neon. Conserva los parámetros SSL
   que incluye (normalmente `sslmode=require`) y mantenla privada.
3. En el SQL Editor de Neon, ejecuta una vez
   [`backend/sql/schema.sql`](../backend/sql/schema.sql) para una base vacía.
   Neon ya crea la base: **no ejecutes** `create_database.sql`.

El esquema actual incluye las tablas y columnas para las imágenes de productos.
Si vas a migrar datos desde PostgreSQL local, no ejecutes el esquema encima de
tablas existentes; exporta e importa primero. Si el esquema importado es
antiguo y carece de las columnas de imágenes, aplica
[`backend/sql/upgrade_product_images.sql`](../backend/sql/upgrade_product_images.sql)
una sola vez.

## 3. Publicar primero el frontend en Amplify

1. En AWS Amplify, crea la aplicación desde GitHub y selecciona el repositorio
   y la rama correctos.
2. Configura la raíz de la aplicación como `frontend`. La configuración de
   Amplify actual está en [`frontend/amplify.jsonc`](../frontend/amplify.jsonc):
   establece los comandos de build, publica `dist/` y activa el fallback SPA
   para que se puedan recargar rutas como `/inventario`.
   Si editas los campos manualmente en la consola, usa:

   | Campo | Valor |
   | --- | --- |
   | Root directory | `frontend` |
   | Install command | `node --version && npm ci --no-audit --no-fund` |
   | Build command | `npm run build` |
   | Output directory | `dist` |

3. En **App settings → Environment variables**, agrega:

   | Variable | Valor |
   | --- | --- |
   | `AMPLIFY_MONOREPO_APP_ROOT` | `frontend` |

4. Inicia el despliegue y copia el dominio de Amplify, por ejemplo
   `https://main.<id>.amplifyapp.com`.

Si todavía no configuraste `VITE_API_URL`, el sitio puede publicarse, pero aún
no se conectará a la API. Se configurará después de crear el dominio público de
Railway.

## 4. Crear el servicio FastAPI en Railway

1. En Railway, crea un **New Project → Empty Project**.
2. Añade un **Empty Service**. En **Settings**, configura **Root Directory**
   como `/backend`.
3. Conecta el servicio con el repositorio GitHub y la rama que publicaste.
   Railway reconocerá Python desde `requirements.txt` e instalará las
   dependencias.
4. En la configuración de despliegue del servicio, define el **Start Command**
   exactamente así:

   ```sh
   uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}
   ```

   Es importante usar `app.main:app`: el módulo FastAPI vive en
   `backend/app/main.py`. No uses `main:app`.
5. En **Variables**, agrega:

   | Variable | Valor |
   | --- | --- |
   | `RAILPACK_PYTHON_VERSION` | `3.12` |
   | `DATABASE_URL` | Cadena de conexión SSL de Neon |
   | `JWT_SECRET_KEY` | Secreto aleatorio de al menos 32 bytes |
   | `FRONTEND_ORIGINS` | Dominio exacto de Amplify |
   | `FRONTEND_BASE_URL` | El mismo dominio de Amplify |
   | `ACCESS_TOKEN_TTL_MINUTES` | `480` |

   Puedes generar el secreto localmente en PowerShell con:

   ```powershell
   py -c "import secrets; print(secrets.token_urlsafe(48))"
   ```

   Pega el resultado en Railway como variable secreta. No lo guardes en el
   repositorio ni lo pongas en Amplify.
6. Configura el **Healthcheck Path** como `/health`.
7. En **Settings → Networking**, genera un dominio público para la API.
   Guarda la URL HTTPS asignada, por ejemplo `https://<servicio>.up.railway.app`.
8. Despliega el servicio. Revisa los logs y abre
   `https://<dominio-railway>/health`; debe responder `{"status":"ok"}`.

El health check consulta PostgreSQL. Si el servicio no queda saludable, revisa
que hayas ejecutado `schema.sql` y que `DATABASE_URL` sea la cadena correcta de
Neon. Revisa los costos y límites vigentes de Railway y Neon antes de activar
los servicios.

Si necesitas recuperación de contraseña por correo, configura también
`SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD` y `SMTP_FROM` en las
variables del servicio Railway.

## 5. Conectar Amplify con Railway

1. En Amplify, abre **App settings → Environment variables**.
2. Agrega `VITE_API_URL` con la URL base HTTPS de Railway, por ejemplo:
   `https://<servicio>.up.railway.app`.
   No agregues `/api`, `/health` ni credenciales.
3. Guarda y vuelve a desplegar la rama; `VITE_API_URL` se incorpora al frontend
   al compilar.
4. En Railway, confirma que `FRONTEND_ORIGINS` sea el origen exacto del sitio
   Amplify (protocolo y dominio, sin ruta ni barra final). Si utilizas un dominio
   personalizado o previews, añade también esos orígenes, separados por comas.

## 6. Verificar la aplicación

1. Confirma que `https://<dominio-railway>/health` responda `{"status":"ok"}`.
2. Abre el dominio Amplify e inicia sesión o registra la primera cuenta.
3. Prueba crear un producto, ajustar existencias y cargar una imagen.
4. Si el navegador muestra un error CORS, corrige `FRONTEND_ORIGINS` en Railway
   y vuelve a desplegar el servicio.

## Variables y dónde configurarlas

| Variable | Dónde | Uso |
| --- | --- | --- |
| `VITE_API_URL` | Amplify, durante el build | URL pública HTTPS de FastAPI |
| `AMPLIFY_MONOREPO_APP_ROOT` | Amplify | `frontend` |
| `DATABASE_URL` | Railway, solo backend | Conexión SSL a PostgreSQL |
| `JWT_SECRET_KEY` | Railway, solo backend | Firma de sesiones |
| `FRONTEND_ORIGINS` | Railway, solo backend | Orígenes permitidos por CORS |
| `FRONTEND_BASE_URL` | Railway, solo backend | Enlaces de recuperación de contraseña |
