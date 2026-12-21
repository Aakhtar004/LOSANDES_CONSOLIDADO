# Compatibilidad y Estrategia de Migración PostgreSQL (`HAL-085`)

**Fecha:** 21 de diciembre de 2026  
**Estado:** Sin DDL redundante — `100 %` compatible con `01..15` y con `01..15 + Migración 18`.

---

## 1. Evaluación Técnica: ¿Se Requiere una Migración 19?

**Dictamen: NO se requiere una Migración 19 adicional.**

Se auditó el esquema real de PostgreSQL 17 en `Base_Datos_Gestion_Operativa_v06/`:
- **`operacion.almacenes`** (`03_deposito.sql` + `12_deposito_cuadrantes_pisos_v05.sql`):
  - `ancho_m numeric(8,2)` y `largo_m numeric(8,2)` → precisión exacta de **`0.01 m` (`1 cm`)**, soportando `13.3 × 20.7 m` y hasta `150 × 150 m` sin redondeo a `0.50 m`.
  - `forma text CHECK (forma IN ('rectangular','forma_l','forma_t','trapecio','poligono'))`.
  - `cantidad_pisos integer CHECK (cantidad_pisos >= 1 AND cantidad_pisos <= 10)`.
  - `vertices jsonb NOT NULL DEFAULT '[]'::jsonb` → almacena vértices reales `{ x, y }` para todas las formas (`rectangular`, `forma_l`, `forma_t`, `trapecio`, `poligono`).
- **`operacion.niveles_edificio`** (`03` + `12` + `13`):
  - `piso_numero integer`, `retiro_m numeric(8,2)`, `altura_metros numeric(5,2)`, `poligono jsonb`.
- **`operacion.versiones_planos`**:
  - `datos_malla jsonb` → almacena las zonas CAD `{ groups: { [piso]: GrupoCadV05[] } }`. Cada grupo conserva `cells: number[]` (compatibilidad histórica total) y ahora admite opcionalmente `subceldasPorCelda?: Record<string, number>` (máscara de 25 bits `10×10 cm` por índice lineal macro `50 cm`).
- **`operacion.asignaciones_cuadrantes_inventario`** (`Migración 18`):
  - `mascara_subceldas integer` (`1..33554431`), `resolucion_cm smallint` (`10 | 50`), trigger `pg_advisory_xact_lock` y constraint `EXCLUDE USING gist` (`asignaciones_cuadrantes_no_solapamiento_excl`).

## 2. Garantías de Preservación Histórica y Compatibilidad Dual

1. **Almacenes no múltiplos de `0.50 m` (ej. `13.3 × 20.7 m`):**
   - La envolvente macro usa `cols50 = ceil(round(W * 100) / 50)` (`27`) y `rows50 = ceil(round(L * 100) / 50)` (`42`), evitando amputar los últimos `20 cm` en Y.
   - Para almacenes históricos exactos (`59 × 71 m`, `10 × 24 m`, `29.5 × 35 m`, `10 × 36 m`), `ceil` y `round` producen **exactamente los mismos `cols50` y `rows50`** (`118 × 142`, `20 × 48`, `59 × 70`, `20 × 72`). Ningún índice histórico cambia.
2. **Convivencia con `01..15` (sin Migración 18):**
   - La API detecta dinámicamente `soportaMascaraSubceldas()`. Sin M18, almacenes, pisos, polígonos, métricas Shoelace y operaciones `50×50 cm` funcionan normalmente, mientras que las escrituras parciales `10×10 cm` se rechazan con `HTTP 400`.
3. **Estrategia de unicidad en pisos desactivados sin alterar DDL:**
   - Al desactivar un piso (`esta_activo = false`), su `codigo` se renombra a `${codigo}__HIST_${id.slice(0,8)}` para evitar colisiones contra el constraint `UNIQUE(organizacion_id, almacen_id, codigo)` no parcial (`23505`) al recrear posteriormente un piso `P2`/`P3`.
4. **Inmutabilidad empresarial:**
   - `gestion_operativa` permanece sin Migración 18 (`baseline_gestion_operativa.json`: `15` migraciones, `8` almacenes, `465` asignaciones, `tieneColumnaMascaraSubceldas: false`).
   - Todo el desarrollo y pruebas de `HAL-085` corren sobre el clon aislado `gestion_operativa_hal085_pruebas` y sobre clones efímeros descartables.
