# Guía de Ejecución y Validación Local

**Proyecto:** Sistema de Gestión Operativa — Los Andes de América
**Versión:** 1.3 (`HAL-085` — Entorno Aislado `gestion_operativa_hal085_pruebas`, Puerto Web Alternativo `:3005`, Suite `tests_playwright_hal085_almacenes_cad_10cm.py` sobre `canvas-v11-hal078.2`)
**Última actualización:** 21 de diciembre de 2026

## 1. Requisitos del Entorno

- Docker Desktop con Docker Compose v2 (Engine 28+, Compose v2.39+).
- Node.js v20+ o v22+ LTS (instalado: v22.16.0).
- pnpm 9+ u 11+ (instalado: 11.25.0) o npm.
- Python 3.11+ (instalado: Python 3.13.4) con bibliotecas `requests`, `playwright` y `pymupdf` instaladas.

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

### 2.2 Aplicación de Migraciones Versionadas (01 a 15)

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
- **Contraseña:** `[REDACTADO — Ingresada de forma interactiva por consola y parametrizada en pruebas mediante $env:SGO_ADMIN_PASSWORD]`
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
# Opcional: definir llave maestra de 32 bytes para cifrado autenticado AES-256-GCM de credenciales IA:
# $env:SGO_IA_MASTER_KEY = "<clave_maestra_local_segura>"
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

> **Nota sobre puerto `:3000` ocupado (`HAL-085`):** Si el puerto `:3000` está ocupado por un contenedor ajeno (ej. `ia-frontend`), **no** ejecute `pnpm run start` ni `pnpm run dev` (activan `kill-port 3000`). Compile y arranque Next.js en un puerto alternativo como `:3005` (`pnpm --dir gestion-operativa-web exec next start -p 3005`) y añada `http://localhost:3005` en `WEB_ORIGEN` de la API (soporte multi-origen separado por comas).

---

## 5. Ejecución de las Suites de Pruebas (Metodología Oficial Playwright)

> **Regla Obligatoria:** Todas las pruebas funcionales, E2E, de integración UI/API y de regresión se ejecutan **exclusivamente mediante Playwright** en navegador Chromium real. Antes de ejecutar cualquier script de prueba, defina en su sesión de PowerShell la variable de entorno `SGO_ADMIN_PASSWORD` (nunca escriba contraseñas en el código versionado):

```powershell
cd d:\PY_LOSANDES_CONSOLIDADO
$env:SGO_ADMIN_PASSWORD = "<su_contrasena_administrador_local>"

# Suites Funcionales y E2E Oficiales (Playwright Chromium):
python tests_playwright_ciclo_completo_ingreso_salida_pdf.py # Ciclo integral: PDF original SHA-256, salidas parciales con PDF, estados logísticos y regularización posterior (16/16)
python tests_playwright_m03_m06_unificado_pdf_ia.py  # Registro unificado M03<->M06, extracción PDF e IA multiproveedor (20/20)
python tests_playwright_m06_m03_asignacion_p01.py    # Flujo P0-01 M06 -> M03 creación 100% UI y asignación espacial (11/11)
python tests_playwright_m06_edicion_desde_ficha.py   # Edición directa desde ficha completa de M06 y RBAC (12/12)
python tests_playwright_cuatro_almacenes_m03_m06.py  # 4 almacenes reales (A, B, C con 2 pisos, D) y enlace M03->M06 (35/35)
python tests_playwright_reconstruccion_maestra.py    # Reconstrucción y validación integral M00-M08 (23/23)
python tests_playwright_estiba_reglas.py             # Reglas de negocio de estiba RN-01 a RN-10 y CAD (18/18)
python tests_playwright_persistencia_gps.py          # Persistencia de ocupación naranja vs GPS y F5 (10/10)
python tests_playwright_localizacion.py              # Geometría exacta y localización M03 <-> M06 (5/5)
python tests_playwright_p01_p02_integral.py          # P0-01 (Zona estiba en GPS) y P0-02 (Mapa dual de salida)
python tests_playwright_m06_v05_cor.py               # M06 sin KPIs, tabla compacta y archivado protegido
python tests_playwright_salidas_documental.py        # Salidas parciales/totales y desacople documental COR-08 (3/3)
python tests_playwright_cad_reubicacion_cor.py       # Edición geométrica CAD, liberación y reubicación multi-piso (4/4)
python tests_playwright_m06_m03_flujo.py             # Vinculación M06 -> M03 de expedientes sin ubicación (2/2)
python tests_playwright_autoajuste_bidimensional.py  # Autoajuste X/Y de vista y ResizeObserver
python tests_playwright_verificacion_final.py        # Verificación de los 5 puntos operativos y barra lateral inteligente
python tests_playwright_hal075_precision_10cm.py     # Auditoría métrica 10 cm en ALM-LOA-COMPLEJO
python tests_playwright_hal076_canvas_v11.py         # Integración Canvas CAD V11 único y HUD
python tests_playwright_hal077_canvas_zoom_marcado.py # Zoom anclado subpíxel, marcado 10 cm, pisos y benchmark :5174
python tests_playwright_hal078_migracion_v11_integral.py # Suite integral HAL-078 (14 flujos M03/M06 y persistencia 10 cm)
python tests_playwright_hal085_almacenes_cad_10cm.py   # Suite HAL-085 (35/35: CRUD almacenes/pisos, marcado continuo 10 cm, CAD 10 cm, concurrencia y RBAC)
```

### 5.0.1 Entorno Aislado `HAL-085` (`gestion_operativa_hal085_pruebas`, web `:3005`)

```powershell
# 1. API apuntando al clon aislado con CORS multi-origen:
$env:BD_NOMBRE = "gestion_operativa_hal085_pruebas"
$env:WEB_ORIGEN = "http://localhost:3000,http://localhost:3005"
$env:SGO_IA_MASTER_KEY_FILE = "d:\PY_LOSANDES_CONSOLIDADO\Base_Datos_Gestion_Operativa_v06\secretos\llave-maestra-ia.txt"
Set-Location d:\PY_LOSANDES_CONSOLIDADO\gestion-operativa-api; node dist/main

# 2. Web compilada en :3005 (sin ejecutar kill-port 3000):
pnpm --dir gestion-operativa-web exec next start -p 3005

# 3. Suite Playwright HAL-085 (35/35):
$env:SGO_BASE_URL = "http://localhost:3005"
$env:SGO_TEST_DB = "gestion_operativa_hal085_pruebas"
python -u tests_playwright_hal085_almacenes_cad_10cm.py
```

### 5.0 Entorno Aislado `HAL-078` (`gestion_operativa_hal078_pruebas`) y Migración 18 (`10×10 cm`)

Para probar la persistencia de `10 × 10 cm` sin alterar la base empresarial `gestion_operativa`:

```powershell
# 1. Aplicar Migración 18 (o revertir con su .rollback.sql) solo sobre el clon de pruebas:
Get-Content "Base_Datos_Gestion_Operativa_v06\propuestas_migracion\20261127_18_microceldas_10cm_persistencia_hal078.sql" -Raw | docker exec -i gestion-operativa-local-base-datos-1 psql -U administrador_bd -d gestion_operativa_hal078_pruebas

# 2. Arrancar la API NestJS apuntando exclusivamente al clon aislado:
cd d:\PY_LOSANDES_CONSOLIDADO\gestion-operativa-api
$env:BD_NOMBRE = "gestion_operativa_hal078_pruebas"
$env:SGO_IA_MASTER_KEY_FILE = "d:\PY_LOSANDES_CONSOLIDADO\Base_Datos_Gestion_Operativa_v06\secretos\llave-maestra-ia.txt"
node dist/main

# 3. Ejecutar la suite E2E integral HAL-078 definiendo credenciales por entorno (sin secretos en código):
cd d:\PY_LOSANDES_CONSOLIDADO
$env:SGO_ADMIN_EMAIL = "administrador@losandes.pe"
$env:SGO_ADMIN_PASSWORD = "<su_contrasena_administrador_local>"
$env:SGO_TEST_DB = "gestion_operativa_hal078_pruebas"
python -u tests_playwright_hal078_migracion_v11_integral.py
```

### 5.1 Scripts Históricos de Diagnóstico HTTP (Solo Consulta Auxiliar)

Los scripts `test-e2e-lay01.py` a `test-e2e-m06.py` utilizan clientes HTTP (`urllib`/`requests`) para diagnóstico rápido de contratos de API, pero **no sustituyen la validación funcional E2E en Playwright**:

```powershell
python test-e2e-lay01.py   # LAY 01: Contratos Auth, Auditoría y Outbox (8/8)
python test-e2e-lay02.py   # LAY 02-06: Contratos Plano 2D/3D (12/12)
python test-e2e-lay07.py   # LAY 07-08: Contratos Inventario y Bloqueos (16/16)
python test-e2e-m00.py     # M00: Contratos Finanzas y Transferencias (9/9)
python test-e2e-m01.py     # M01: Contratos Gastos y Aprobación (12/12)
python test-e2e-m02.py     # M02: Contratos Asistencia (10/10)
python test-e2e-m04.py     # M04: Contratos Control de Acceso (13/13)
python test-e2e-m05.py     # M05: Contratos Expedientes SUNAT (9/9)
python test-e2e-m06.py     # M06: Contratos Archivo Documental (10/10)
```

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

---

## 8. Versión Estable `canvas-v11-hal078.2`, Migraciones Pendientes y Estrategia Git

- **Versión estable de referencia en GitHub:** Tag anotado **`canvas-v11-hal078.2`** sobre la rama **`feature/m03-canvas-v11-migracion-integral-hal078`**.
- **Migraciones aplicadas (`01`–`15`):** registradas en `Base_Datos_Gestion_Operativa_v06/manifiesto.json`.
- **Propuestas DDL pendientes en `Base_Datos_Gestion_Operativa_v06/propuestas_migracion/` (NO ejecutar sobre `gestion_operativa` sin autorización expresa):**
  - `20261118_16_propuesta_multi_ia_espacial_v09.sql`
  - `20261120_17_propuesta_proveedores_universales_hal077.sql`
  - `20261127_18_microceldas_10cm_persistencia_hal078.sql` y `.rollback.sql` (ver runbook [`docs/hal078/hal078-2/PROCEDIMIENTO_DESPLIEGUE_MIGRACION_18.md`](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/PROCEDIMIENTO_DESPLIEGUE_MIGRACION_18.md)).
- **Estrategia de evolución continua y entornos:** `main` (producción aprobada) · `develop` (integración) · `feature/*` · `fix/*` · `hotfix/*` · `Tags` (`canvas-v11-hal078.2`, puntos de recuperación), manteniendo aislados desarrollo (`*_pruebas`), certificación efímera y producción (`gestion_operativa`), y conservando siempre las regresiones de Canvas V11 y M03–M06.
