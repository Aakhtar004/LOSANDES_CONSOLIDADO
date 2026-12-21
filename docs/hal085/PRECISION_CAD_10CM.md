# HAL-085 — Precisión CAD Real de 10 cm y Polígonos Exactos

**Rama:** `feature/hal085-gestion-almacenes-cad-precision-10cm`
**Fecha:** 21 de diciembre de 2026
**Estado:** Validado en frontend, Canvas V11 y backend mediante Playwright (`P01`–`P05`, `P24`–`P25`, `P32` y suites de regresión Canvas V11 `4/4`).

## 1. Modelo Dual Sin Desplazar Índices Históricos

En cumplimiento estricto de la arquitectura `canvas-v11-hal078.2`:
- Se conserva la malla macro envolvente de `50 cm` (`cols50 = ceil(round(W * 100) / 50)`, `rows50 = ceil(round(L * 100) / 50)`) con máscaras de 25 bits (`10 × 10 cm`).
- Se separa explícitamente el límite físico exacto (`cols10Fisicas = floor(round(W * 100) / 10)`, `rows10Fisicas = floor(round(L * 100) / 10)`).
- **Ejemplo canónico `13.3 × 20.7 m`:**
  - Envolvente interna macro: `27 × 42` cuadrantes (`ceil(1330/50)=27`, `ceil(2070/50)=42`).
  - Microceldas físicas válidas: `133 × 207 = 27,531` microceldas (`275.31 m²`).
  - Los bordes parciales (`col 26`: solo `subCol 0..2`; `row 41`: solo `subRow 0..1`) quedan recortados con exactitud en `mascaraPerimetro50` sin crear franjas ficticias disponibles fuera del perímetro.

## 2. Espejo Matemático Frontend ↔ Backend
- Backend: [`geometria-almacen-10cm.util.ts`](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-api/src/modulos/almacenes/dominio/geometria-almacen-10cm.util.ts)
- Frontend: [`geometria-m03-10cm.ts`](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-web/src/app/(sistema)/inventario-deposito/geometria-m03-10cm.ts)
- Ambas capas calculan el área real mediante **Shoelace** (`areaPoligonoShoelace`), validan ausencia de autointersecciones/segmentos degenerados (`validarPoligonoSimpleFE`) y aplican retiros (`aplicarRetiroPoligonoFE`) y máscaras conservadoras de 4 esquinas + centro.
- Se eliminaron definitivamente los factores aproximados `0.74`, `0.78` y `0.80` en `#warehouseAreaEstimate` *(nota: `geometria-m03-10cm.ts:205` conserva `W * 0.74` únicamente como `baseInferiorM` predeterminada para la forma `trapecio` si el usuario no especifica ese parámetro geométrico; el cálculo de área se realiza siempre por Shoelace)*.

## 3. Coexistencia de Zonas en un Mismo Cuadrante Macro (`subceldasPorCelda`)
- `normalizarGruposPorPisoCanonico` ahora reclama espacio **a nivel de bit (25 bits)** en lugar de `Set<number>` por celda macro, permitiendo que una zona de `estiba` y un `pasillo` compartan un mismo cuadrante `50 × 50 cm` sin solapamiento.
- `MotorCapasV11` renderiza `subceldasPorCelda` tanto en mosaicos operativos (`rasterizarRegionOperativa`) como en mosaicos CAD (`rasterizarRegionCad`) e incluye sus máscaras en `firmarGruposNivel`.

## 4. Herramientas CAD y Corrección de Bugs
- Selector de resolución `10 cm` (predeterminado) / `50 cm` (`cad-res-10cm` / `cad-res-50cm`).
- **Rectángulo CAD `10 cm`:** arrastre en 4 direcciones con etiqueta en vivo (`ancho × largo m · área m²`) e inputs sincronizados en `#cadModal` (`#groupGeomX`, `#groupGeomY`, `#groupGeomWidth`, `#groupGeomLength`, `step="0.1"`, `min="0.1"`).
- **Pincel CAD `10 cm`:** interpolación continua Bresenham respetando perímetro y no-solapamiento.
- **Mediciones CAD `10 cm`:** solo lectura con coordenadas, ancho, largo, perímetro, diagonal y superficie; botón `Borrar cota` y limpieza con `Escape`.
- **Reparación de `#editGeometryBtn` (`[HAL-M03-01]`):** `grupoActivoId` permanece montado durante la edición, con toggle `➕ Agregar` / `➖ Retirar` sin exigir `Shift`.
- **Protección `RN-08` bitwise y rollback transaccional (`[HAL-M03-02]` / `[HAL-M03-10]`):** validado en `guardarGrupoCad`, `guardarGeometriaGrupoCad`, `liberarCuadrantesGrupoActivo` y `#resetBtn`, revirtiendo `gruposPorPiso` si la API rechaza el guardado.
