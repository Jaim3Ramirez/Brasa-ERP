# Backend de Brasa ERP

La aplicación usa PostgreSQL para cuentas, autenticación, comandas, pagos,
productos, movimientos de inventario y clientes. En producción, PostgreSQL se
aloja en Neon y FastAPI se despliega en Railway. FastAPI es la única puerta de
acceso a la base; el navegador nunca recibe `DATABASE_URL`.
Las contraseñas se guardan con scrypt y las sesiones usan JWT firmados por el
backend.

## Estructura de la aplicación

- `app/main.py` configura FastAPI y CORS; conserva el punto de entrada
  `uvicorn app.main:app`.
- `app/api/router.py` agrupa los routers de la API.
- `app/api/routes/` organiza los endpoints por dominio: autenticación,
  comandas, productos, clientes y salud.
- `app/auth.py`, `app/database.py`, `app/models.py` y `app/schemas.py`
  contienen autenticación, conexión a PostgreSQL, modelos y contratos.
- `tests/` contiene pruebas de API; `sql/` contiene los scripts iniciales de
  PostgreSQL.

## Crear la base de datos

Para desarrollo local, con PostgreSQL instalado y el servicio iniciado,
ejecuta desde la raíz del repositorio. El primer comando se conecta a la base
del sistema `postgres`; el segundo crea las tablas en `brasa_erp`:

```powershell
psql -U postgres -d postgres -f backend/sql/create_database.sql
psql -U postgres -d brasa_erp -f backend/sql/schema.sql
```

También puedes ejecutar `create_database.sql` desde pgAdmin conectado a
`postgres`, y después `schema.sql` conectado a `brasa_erp`. Ejecuta los scripts
una sola vez sobre una base vacía.

## Configurar PostgreSQL en Neon

1. Crea un proyecto PostgreSQL en Neon y copia la cadena de conexión. Conserva
   los parámetros SSL que proporciona Neon, normalmente `sslmode=require`.
2. Para una base vacía, abre el SQL Editor de Neon y ejecuta
   [`sql/schema.sql`](sql/schema.sql) una sola vez. Neon crea la base de datos
   por ti; no ejecutes `sql/create_database.sql`.
3. Configura la cadena de conexión como `DATABASE_URL` en Railway. No la pongas
   en Amplify, en código del frontend ni en Git.

El esquema solo crea estructura. No migra automáticamente usuarios, productos
ni otros registros desde PostgreSQL local. Exporta e importa esos datos por
separado si quieres conservarlos.

## Actualizar una base existente para imágenes

Las imágenes de productos se guardan en PostgreSQL. Si `brasa_erp` ya existe,
conéctate a esa base en pgAdmin, abre Query Tool y ejecuta
`backend/sql/upgrade_product_images.sql` una vez antes de reiniciar la API.
El script agrega las columnas de imagen sin borrar los productos actuales.
Para bases nuevas, `schema.sql` ya incluye esas columnas.

## Configurar y ejecutar la API

Desde `backend`, crea el entorno, instala los paquetes y prepara el archivo
local de variables:

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Configura `DATABASE_URL` con la contraseña del usuario PostgreSQL local y
genera `JWT_SECRET_KEY` con al menos 32 bytes aleatorios. Por ejemplo:

```powershell
py -c "import secrets; print(secrets.token_urlsafe(48))"
```

No uses la clave de ejemplo en producción ni compartas `backend/.env`. Para
iniciar el backend desde esa carpeta:

```powershell
uvicorn app.main:app --reload --env-file .env
```

La API y su documentación quedan en `http://127.0.0.1:8000` y
`http://127.0.0.1:8000/docs`. `FRONTEND_ORIGINS` debe incluir los orígenes de
la SPA. La recuperación de contraseña envía correo; configura `SMTP_HOST`,
`SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_FROM` y
`FRONTEND_BASE_URL` para habilitarla.

Para conectar el frontend antes de compilar, define `VITE_API_URL` con la URL
pública de FastAPI; localmente puede ser `http://127.0.0.1:8000`. En producción,
configura `DATABASE_URL`, `JWT_SECRET_KEY`, `FRONTEND_ORIGINS` y
`FRONTEND_BASE_URL` en Railway. La guía de despliegue con Amplify, Railway y
Neon está en
[`docs/deployment-amplify.md`](../docs/deployment-amplify.md).

## Desplegar la API en Railway

Conecta el repositorio de GitHub a un servicio Railway y configura:

- **Root Directory:** `/backend`
- **Start Command:** `uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}`
- **Healthcheck Path:** `/health`
- **Python:** define `RAILPACK_PYTHON_VERSION=3.12`

Configura en Railway las variables `DATABASE_URL`, `JWT_SECRET_KEY`,
`FRONTEND_ORIGINS` y `FRONTEND_BASE_URL`. El origen debe coincidir exactamente
con el dominio público de Amplify, incluyendo `https://` y sin ruta ni barra
final. Agrega SMTP solo si vas a habilitar recuperación de contraseña por
correo. La guía
[`docs/deployment-amplify.md`](../docs/deployment-amplify.md) explica también
cómo conectar Amplify y verificar el servicio.

No se incluyen credenciales de prueba en este README. Crea una cuenta desde la
pantalla de acceso para validar el despliegue y almacena sus credenciales en un
lugar privado. No reutilices una contraseña expuesta en un repositorio o chat.

## Flujos disponibles

- Registro e inicio de sesión: `POST /auth/register`, `POST /auth/login`.
- Sesión, perfil y contraseña: `GET /auth/me`, `PATCH /auth/profile`,
  `PATCH /auth/password`.
- Recuperación de contraseña: `POST /auth/password-reset/request` y
  `POST /auth/password-reset/confirm`.
- Comandas: `GET/POST /api/orders`, `POST /api/orders/{id}/advance`,
  `POST /api/orders/{id}/payment` y `POST /api/orders/{id}/cancel`.
- Inventario: `GET/POST/PATCH/DELETE /api/products` y ajustes auditables en
  `/api/products/{id}/stock-movements`; `PUT/GET /api/products/{id}/image`
  carga y sirve fotos JPG, PNG o WebP de hasta 5 MB.
- Clientes: `GET/POST/PATCH/DELETE /api/clients`.
- `GET /health` comprueba la conexión a PostgreSQL.

El catálogo de demostración, las mesas y las estadísticas ficticias siguen
siendo datos de muestra de la interfaz; no se presentan como registros
persistidos.

## Pruebas

Desde esta carpeta, con las dependencias instaladas:

```powershell
pytest
```

Las pruebas usan SQLite temporal para verificar los contratos y no requieren
una instancia de PostgreSQL.
