# EVALUACIÓN DE PRECISIÓN SUBMÉTRICA DE 10 CM Y CASO OBLIGATORIO (HAL-075)
**Proyecto:** Sistema de Gestión Operativa — Los Andes de América  
**Entorno de Prueba:** Chromium Real / Playwright (`tests_playwright_hal075_precision_10cm.py`)  
**Fecha:** 19 de noviembre de 2026  
**Auditor:** Equipo de Arquitectura de Sistemas y QA Playwright  

---

## 1. CASO DE PRUEBA OBLIGATORIO

> **Enunciado del Caso Obligatorio:**  
> *"Verificar si el módulo M03 permite ocupar independientemente 1 microcelda de $10 \times 10\text{ cm}$ ($0.01\text{ m}^2$) dentro de un cuadrante de $50 \times 50\text{ cm}$, manteniendo las otras 24 microceldas libres y disponibles para su asignación a otros ingresos o mercancías."*

### 1.1 Resultado Empírico
- **Resultado en M03 Producción:** **NO PERMITIDO (NO SOPORTADO)**.
- **Resultado en Benchmark Experimental (`benchmarks/renderizadores-1m/`):** **SOPORTADO A NIVEL GRÁFICO AISLADO**.

En el sistema de gestión operativa en producción, la unidad atómica e indivisible de espacio físico sigue siendo el cuadrante de **0.50 × 0.50 m (0.25 m²)**. Cualquier ocupación registrada marca la totalidad de los 0.25 m² como ocupados.

---

## 2. DIAGNÓSTICO PROFUNDO: COMPONENTES QUE IMPIDEN LA PRECISIÓN DE 10 CM EN M03

La limitación no se debe a una falla del renderizador Canvas, sino a un acoplamiento arquitectónico integral en cuatro capas del sistema:

```
┌────────────────────────────────────────────────────────────────────────┐
│ 1. FRONTEND UI (gestion-operativa-web/inventario-deposito/page.tsx)     │
│    - Constante inmutable: const METERS = 0.5; (Lado celda)             │
│    - Constante inmutable: const SURFACE = 0.25; (Área por celda)       │
│    - Indexado 1D: idx = r * COLS + c (donde c = x / 0.50m)             │
│    - Ausencia de control interactivo para seleccionar sub-cuadrantes   │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│ 2. CONTROLADOR Y DTOs (gestion-operativa-web & gestion-operativa-api)  │
│    - DTO RegistrarIngresoMercanciaDto: cuadrantes: number[] (enteros)  │
│    - No existe estructura para indicar posición sub-métrica (sub_idx)  │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│ 3. DOMINIO Y REPOSITORIOS (gestion-operativa-api)                     │
│    - almacenes.repositorio.ts: cols = Math.round(ancho / 0.5);         │
│    - repositorio-ingresos-mercancia.pg.ts: valida cuadrantes 1 a 1     │
│    - inteligencia-espacial.service.ts: posee helpers 50a10 pero no     │
│      están conectados a las transacciones de ingreso/reubicación       │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│ 4. BASE DE DATOS POSTGRESQL (operacion.asignaciones_cuadrantes_inv.)   │
│    - Columna cuadrante_index INTEGER NOT NULL                          │
│    - Columna superficie_m2 NUMERIC(10,3) DEFAULT 0.250                 │
│    - Restricción de unicidad: un cuadrante solo puede asociarse a      │
│      un ingreso activo a la vez (impide cohabitación de microceldas)   │
└────────────────────────────────────────────────────────────────────────┘
```

### 2.1 Detalle de Código Frontend (`page.tsx`)
```typescript
// Líneas 44-48: Dimensionamiento fijo de la malla operativa
const METERS = 0.5; // Tamaño nominal del cuadrante en metros
const SURFACE = 0.25; // Superficie de cada cuadrante en m²

// Cálculo de columnas y filas:
const cols = Math.max(1, Math.round(anchoMetros / METERS));
const rows = Math.max(1, Math.round(largoMetros / METERS));
```
El evento de clic del ratón mapea directamente a este índice:
```typescript
const col = Math.floor((localX - offsetX) / cellPx);
const row = Math.floor((localY - offsetY) / cellPx);
const index = row * cols + col; // Índice macro de 0.50 m
```
No existe lógica de subdivisión a 10 cm ($5 \times 5$ sub-celdas por cuadrante) al interactuar con el lienzo de M03.

### 2.2 Detalle en Base de Datos PostgreSQL
En la tabla `operacion.asignaciones_cuadrantes_inventario`:
```sql
CREATE TABLE operacion.asignaciones_cuadrantes_inventario (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    movimiento_id UUID NOT NULL,
    piso_id UUID NOT NULL,
    cuadrante_index INTEGER NOT NULL,
    superficie_m2 NUMERIC(10, 3) DEFAULT 0.250 NOT NULL,
    activo BOOLEAN DEFAULT true NOT NULL,
    ...
);
```
Si se intentase registrar dos ingresos distintos en el mismo cuadrante macro (por ejemplo, en microceldas $(0,0)$ y $(4,4)$), las reglas de negocio actuales y las validaciones de estiba (RN-01 a RN-10) detectarían conflicto de superposición de cuadrante porque solo conocen `cuadrante_index`.

---

## 3. AUDITORÍA EN TIEMPO REAL CON PLAYWRIGHT (`ALM-LOA-COMPLEJO`)

La suite `tests_playwright_hal075_precision_10cm.py` se ejecutó contra el frontend real (`http://localhost:3000/inventario-deposito`) conectado a la API NestJS (`http://localhost:4000`) y PostgreSQL en puerto `5433`.

### 3.1 Datos del Almacén Auditado
- **Código:** `ALM-LOA-COMPLEJO`
- **Dimensiones:** $59\text{ m} \times 71\text{ m} = 4,189.00\text{ m}^2$
- **Cuadrícula actual de 0.50 m:** 118 columnas $\times$ 142 filas = **16,756 cuadrantes**.
- **Equivalente teórico en 10 cm:** 590 columnas $\times$ 710 filas = **418,900 microceldas**.

### 3.2 Telemetría de Fluidez en M03 Actual
Durante ciclos continuos de zoom y paneo sobre los 16,756 cuadrantes:
- **FPS Mediana (p50):** `59.9 FPS` (Fluidez completa a 60 Hz).
- **Frame Time Mediana (p50):** `16.70 ms`.
- **Frame Time Percentil 95 (p95):** `66.60 ms`.
- **Llamadas `fillRect` por frame:** ~738 llamadas con Run-Length Batching activo.

---

## 4. CONCLUSIÓN Y DICTAMEN TÉCNICO

1. **Afirmación:** *"El sistema ya permite trabajar a precisión de 10 cm en M03"*.  
   **Dictamen:** **FALSO**. Es un prototipo matemático en API y un benchmark gráfico aislado. En el sistema operativo real M03, la precisión es estrictamente de 50 cm.
2. **Factibilidad:** La transición hacia microceldas de 10 cm es técnica y arquitectónicamente viable, pero requiere una migración estructurada en 3 fases (Base de datos, API y Frontend) sin romper la retrocompatibilidad con los datos históricos de 0.50 m.
