# Brasa ERP

Brasa ERP es una aplicación web para administrar operaciones de un restaurante:
productos e inventario, comandas, pagos y clientes. El proyecto separa la
interfaz web, la API y la base de datos para poder desplegar cada componente en
el servicio adecuado.

## Arquitectura

| Componente | Tecnología | Responsabilidad |
| --- | --- | --- |
| Frontend | React, Vite y TanStack Router | Interfaz SPA publicada en AWS Amplify |
| API | FastAPI, SQLAlchemy y Uvicorn | Autenticación y operaciones del negocio; desplegada en Railway |
| Base de datos | PostgreSQL en Neon | Persistencia de cuentas, productos, movimientos, comandas y clientes |

El navegador se comunica con la API mediante `VITE_API_URL`. Solo el backend
usa `DATABASE_URL`; nunca incluyas esa variable ni otros secretos en el
frontend.

## Funcionalidades principales

- Registro, inicio de sesión, perfil y recuperación de contraseña.
- Catálogo de productos, existencias y movimientos auditables de inventario.
- Carga de imágenes JPG, PNG y WebP de hasta 5 MB.
- Comandas, estados de preparación y registro de pagos.
- Administración de clientes y resumen operativo.

La aplicación conserva algunas vistas y datos de demostración. Las operaciones
de una cuenta sin sesión no deben considerarse registros persistentes. Para
trabajo real, inicia sesión y verifica que la API esté conectada a PostgreSQL.

## Requisitos para desarrollo local

- Node.js y npm.
- Python 3.12 recomendado.
- PostgreSQL local o acceso a un proyecto PostgreSQL de desarrollo.

### Base de datos local

Desde la raíz del repositorio, crea la base y sus tablas:

```powershell
psql -U postgres -d postgres -f backend/sql/create_database.sql
psql -U postgres -d brasa_erp -f backend/sql/schema.sql
```

Ejecuta estos scripts una sola vez sobre una base vacía. Para Neon, utiliza su
SQL Editor y sigue la sección de despliegue; no ejecutes allí
`create_database.sql`.

### API

```powershell
Set-Location backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Configura `DATABASE_URL`, `JWT_SECRET_KEY` y `FRONTEND_ORIGINS` en `backend/.env`.
No compartas ni subas ese archivo. Inicia FastAPI desde `backend/`:

```powershell
uvicorn app.main:app --reload --env-file .env
```

La API local queda en `http://127.0.0.1:8000`; su documentación interactiva
está en `/docs` y la comprobación de salud en `/health`.

### Frontend

En otra terminal:

```powershell
Set-Location frontend
npm ci
$env:VITE_API_URL = "http://127.0.0.1:8000"
npm run dev
```

El frontend local queda en `http://localhost:5173`.

## Despliegue

La configuración recomendada es:

1. **Neon:** crea PostgreSQL y ejecuta `backend/sql/schema.sql` una sola vez en
   una base vacía. Este paso crea tablas, no copia los datos de otra base.
2. **Railway:** conecta el repositorio y despliega la carpeta `/backend`.
   Configura este comando de inicio:

   ```sh
   uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}
   ```

   Configura también `DATABASE_URL` de Neon, `JWT_SECRET_KEY`,
   `FRONTEND_ORIGINS` y `FRONTEND_BASE_URL`.
3. **AWS Amplify:** publica `frontend/`, configura
   `AMPLIFY_MONOREPO_APP_ROOT=frontend` y define `VITE_API_URL` con la URL
   pública HTTPS de Railway. `frontend/amplify.jsonc` incluye el build estático
   y el fallback para que las rutas SPA funcionen al recargar.

Consulta la [guía completa de despliegue](docs/deployment-amplify.md) y la
[guía del backend](backend/README.md) antes de publicar.

## Variables sensibles y cuenta de prueba

No se documentan contraseñas ni credenciales de prueba en este repositorio.
Registra una cuenta de prueba desde la pantalla de acceso y guarda sus datos en
un gestor de contraseñas o en un almacén privado. No reutilices contraseñas de
prueba en producción; si una clave se compartió públicamente, cámbiala.

`VITE_API_URL` es una URL pública que se incorpora al frontend. `DATABASE_URL`,
`JWT_SECRET_KEY` y las credenciales SMTP son privadas y solo deben configurarse
en el backend (Railway) o en el `.env` local, nunca en Git.

## Pruebas

Backend, desde `backend/` con dependencias instaladas:

```powershell
pytest
```

Frontend, desde `frontend/`:

```powershell
npm test
npm run build
```
