# Guía de Ejecución y Validación Local

**Proyecto:** Sistema de Gestión Operativa — Los Andes de América
**Versión:** 0.7 (CAM 007)

## 1. Requisitos del Entorno

- Docker Desktop con Docker Compose v2 (Engine 28+, Compose v2.39+).
- Node.js v20+ o v22+ LTS (instalado: v22.16.0).
- pnpm 9+ u 11+ (instalado: 11.25.0) o npm.
- Python 3.11+ (instalado: Python 3.13.4) con biblioteca `requests` instalada.

---

## 2. Preparación y Puesta en Marcha de Base de Datos

### 2.1 Iniciar Servicio de Base de Datos

El contenedor corre PostgreSQL 17 en el puerto local `127.0.0.1:5433`:

```powershell
cd d:\PY_LOSANDES_CONSOLIDADO\Base_Datos_Gestion_Operativa_v06
docker compose up -d base-datos
docker compose ps
docker compose exec base-datos pg_isready -U administrador_bd -d gestion_operativa
```

### 2.2 Aplicación de Migraciones Versionadas (01 a 13)

```powershell
cd d:\PY_LOSANDES_CONSOLIDADO\Base_Datos_Gestion_Operativa_v06
python aplicar-migraciones.py --docker
```

### 2.3 Inicialización del Administrador Real

```powershell
python inicializar-administrador.py --docker
```

*Configura el administrador oficial de la organización:*

- **Correo:** `administrador@losandes.pe`
- **Contraseña:** `ClaveSegura2026!AdminReal`
- **Organización ID:** `f53ad4b2-7e9c-46e4-a701-b36a4fb57dbb`

### 2.4 Configuración de Conexiones Técnicas

```powershell
docker compose cp configurar-conexiones.sql base-datos:/tmp/configurar-conexiones.sql
docker compose exec base-datos psql -X -U administrador_bd -d gestion_operativa -f /tmp/configurar-conexiones.sql
```

---

## 3. Puesta en Marcha de la API (`gestion-operativa-api`)

```powershell
cd d:\PY_LOSANDES_CONSOLIDADO\gestion-operativa-api
pnpm install
pnpm run build
pnpm run start:prod
```

La API estará disponible y respondiendo en `http://127.0.0.1:4000/api/v1`.

---

## 4. Puesta en Marcha del Frontend Web (`gestion-operativa-web`)

```powershell
cd d:\PY_LOSANDES_CONSOLIDADO\gestion-operativa-web
pnpm install
pnpm run build
pnpm run start
```

La aplicación web estará disponible en `http://localhost:3000`.

---

## 5. Ejecución de la Suite Completa de Pruebas Automatizadas E2E

Para validar el funcionamiento de punta a punta de todos los módulos del sistema:

```powershell
cd d:\PY_LOSANDES_CONSOLIDADO
python test-e2e-lay01.py   # LAY 01: Autenticación, Auditoría, Outbox y Perfil (8/8)
python test-e2e-lay02.py   # LAY 02-06: M03 Depósito - Plano 2D/3D y Geometría (12/12)
python test-e2e-lay07.py   # LAY 07-08: M03 Depósito - Inventario, Doble Partida y Bloqueos (16/16)
python test-e2e-m00.py     # M00: Finanzas, Facturación, Transferencias y Cajas Chicas (9/9)
python test-e2e-m01.py     # M01: Gastos de Personal, Rendición y Aprobación Multinivel (12/12)
python test-e2e-m02.py     # M02: Asistencia Laboral, Turnos, Marcaciones y Correcciones (10/10)
python test-e2e-m04.py     # M04: Control de Acceso, Garita, Visitas y Autorizaciones (13/13)
python test-e2e-m05.py     # M05: Expedientes SUNAT/DAM, Actuaciones y Plazos Legales (9/9)
python test-e2e-m06.py     # M06: Archivo Documental, Custodia Física y Préstamos (10/10)
```

**Resultado global:** 99 / 99 pruebas automatizadas aprobadas al 100%.

---

## 6. Gestión de Puertos, Apagado Ordenado y Buenas Prácticas Locales

### 6.1 Liberación Automática de Puertos (`kill-port`)

Para erradicar errores de puerto bloqueado (`EADDRINUSE: address already in use :::4000` o `:::3000`) provocados por cierres abruptos de consola en Windows, se configuraron ganchos `pre*` en los archivos `package.json`:

- **API (`gestion-operativa-api`):** `"prestart:dev": "kill-port 4000"`, `"prestart": "kill-port 4000"` y `"prestart:debug": "kill-port 4000"`.
- **Frontend Web (`gestion-operativa-web`):** `"predev": "kill-port 3000"` y `"prestart": "kill-port 3000"`.

Al ejecutar `pnpm run start:dev` o `pnpm run dev`, pnpm/npm ejecuta automáticamente el script `pre*` correspondiente, matando cualquier proceso zombi o socket colgado en el puerto antes de iniciar el servidor.

### 6.2 Cierre Ordenado en NestJS (`enableShutdownHooks`)

En `gestion-operativa-api/src/main.ts` se encuentra activo:

```typescript
app.enableShutdownHooks();
```

Esto asegura que ante señales del sistema operativo (`SIGINT`, `SIGTERM`), NestJS libere los sockets de red, cierre el pool de conexiones de PostgreSQL ordenadamente y ejecute los métodos `onModuleDestroy` / `onApplicationShutdown`.

### 6.3 Buenas Prácticas en el Flujo de Trabajo Local

1. **Detener siempre con `Ctrl + C`:** Antes de cerrar la pestaña de la terminal, presione `Ctrl + C` y espere a que regrese el prompt. Cerrar la pestaña o ventana del editor a la fuerza en Windows suele dejar procesos huérfanos en segundo plano.
2. **Múltiples instancias en modo watch:** Si utiliza editores como VS Code, asegúrese de no tener tareas en segundo plano (*Tasks* o terminales ocultas) corriendo concurrentemente con `nest start --watch` o `next dev`.

---

## 7. Parada y Conservación de Datos

Para detener los servicios conservando los volúmenes de base de datos intactos:

```powershell
cd d:\PY_LOSANDES_CONSOLIDADO\Base_Datos_Gestion_Operativa_v06
docker compose stop
```

Para reanudar posteriormente:

```powershell
docker compose up -d base-datos
```

*Nunca ejecutar `docker compose down -v` para proteger la persistencia de datos reales.*
