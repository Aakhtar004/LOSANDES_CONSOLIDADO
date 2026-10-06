# Guía de Ejecución y Validación Local

**Proyecto:** Sistema de Gestión Operativa — Los Andes de América  
**Versión:** 0.7 (CAM 007)  

## 1. Requisitos del Entorno
- Docker Desktop con Docker Compose v2 (Engine 28+, Compose v2.39+).
- Node.js v20+ o v22+ LTS (instalado: v22.16.0).
- pnpm 9+ u 11+ (instalado: 11.25.0) o npm.
- Python 3.11+ (instalado: Python 3.13.4).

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

### 2.2 Aplicación de Migraciones Versionadas (01 a 10)
```powershell
cd d:\PY_LOSANDES_CONSOLIDADO\Base_Datos_Gestion_Operativa_v06
python aplicar-migraciones.py --docker
```

### 2.3 Inicialización del Administrador Real
```powershell
python inicializar-administrador.py --docker
```
*Solicitará correo, nombre completo, razón social, RUC y contraseña del administrador real.*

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
pnpm run start:dev
```
La API estará disponible en `http://127.0.0.1:4000/api/v1`.

---

## 4. Puesta en Marcha del Frontend Web (`gestion-operativa-web`)

```powershell
cd d:\PY_LOSANDES_CONSOLIDADO\gestion-operativa-web
pnpm install
pnpm run dev
```
La aplicación web estará disponible en `http://localhost:3000`.

---

## 5. Parada y Conservación de Datos

Para detener los servicios conservando volúmenes:
```powershell
docker compose stop
```
Para reanudar:
```powershell
docker compose up -d base-datos
```
*Nunca ejecutar `docker compose down -v` para evitar la pérdida del volumen `datos-postgresql`.*
