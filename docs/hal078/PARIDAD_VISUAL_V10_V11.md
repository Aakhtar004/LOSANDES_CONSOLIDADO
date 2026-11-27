# Paridad Visual V10 vs V11 y Retiro del Motor Dual — HAL-078

**Proyecto:** Sistema de Gestión Operativa — Los Andes de América (`LOSANDES_CONSOLIDADO`)  
**Fecha de verificación:** 27 de noviembre de 2026  
**Estado:** **VALIDADO (Motor único Canvas CAD V11 activo; `#btnToggleV11Engine` retirado; paridad `<= 1.898%` en todas las vistas y DPR `1.0`/`2.0`)**

---

## 1. Unificación en Motor Único `MotorCapasV11`

Commits asociados:
- `964dbca` (`feat(m03-v11): motor único Canvas V11, paridad visual V10 y operaciones 10 cm [HAL-078]`)
- `inventario-deposito/page.tsx` (ajuste de confirmación de reubicación `10 cm` e independencia por piso `#v4Level`)

Cambios arquitectónicos aplicados:
1. **Eliminación definitiva de renderizado dual:**
   - Retirado `#btnToggleV11Engine` / `[data-testid='btn-toggle-v11']` y el flag `motorV11Activo` de `inventario-deposito/page.tsx`.
   - Tanto el lienzo operativo `#v4MapCanvas` (`renderEscenaOperativaM03`) como el lienzo del diseñador CAD `#floorCanvas` (`renderEscenaCadM03`) ejecutan exclusivamente el pipeline de 8 capas de `MotorCapasV11` (`src/compartido/canvas-v11/motor-capas-v11.ts`), apoyado en caché offscreen base de piso/zonas.
2. **Paridad exacta de geometría, colores y capas V10:**
   - Respeto estricto de `geo.path` (formas rectangulares, L, T, trapecio y polígono libre) y perímetro `#14243c`.
   - Paleta `TYPES` original íntegra (`estiba` `#dbe7ff`/`#2b68eb`, `pasillo`, `maniobra`, `servicios`, `rampa`, `bloqueada`, `recepcion`).
   - Ocupación física permanente en ámbar `#efb151` (`(239, 177, 81)`) para cuadrantes completos (`50 × 50 cm`) **y** renderizado fraccional microcelda por microcelda (`10 × 10 cm`) coexistiendo con el fondo `#dbe7ff` en la misma celda macro (`F09` verificado por muestreo RGB).
   - Retiro del velo azul denso en la capa `10 cm`: reemplazo por retícula secundaria neutra `rgba(100, 116, 139, 0.16)` acotada estrictamente a zonas de estiba bajo umbral LOD (`veloAzulPixels = 0` en muestreo `800×800`).
3. **HUD V11 oculto por defecto y telemetría honesta:**
   - `#btnToggleV11Hud` abre bajo demanda `[data-testid="hud-diagnostico-v11"]` (`isVisible() == false` al cargar).
   - Corrección crítica de escala: `scale: size * 2` (`px/m`) en `inventario-deposito/page.tsx` en reemplazo del antiguo error `size / 5` (`10×`), logrando culling estricto (`418,900` → `23,405` → `10,504` microceldas al hacer zoom), conteo real de draw calls, caché `Sin muestras` hasta registrar misses/hits reales y `0 FPS` en reposo.

---

## 2. Comparativa Cuantitativa de Píxeles V10 vs V11

Fuente JSON: [comparativa_paridad_v10_vs_v11.json](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/evidencias/comparativa_paridad_v10_vs_v11.json) contra línea base [histograma_colores_v10_baseline.json](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/evidencias/histograma_colores_v10_baseline.json).

### Resumen por Escenario (`ALM-LOA-COMPLEJO`, DPR `1.0` y `2.0`)

| Escenario | Tamaño Canvas | Color `estibaLight` (V10 → V11) | `ocupacionAmbar` (V10 → V11) | `perimetro` (V10 → V11) | `maxDeltaPct` |
|---|---:|---:|---:|---:|---:|
| **`zoom_100_p1`** | `2746 × 3298` | `6,702,870 → 6,702,870` (`0.0%`) | `1,417 → 1,417` (`0.0%`) | `47,836 → 47,836` (`0.0%`) | **`0.0%`** |
| **`cad_p1`** | — | `122,565 → 122,569` (`0.003%`) | `0 → 0` (`0.0%`) | `3,888 → 3,888` (`0.0%`) | **`0.003%`** |
| **`vista_general_p2`** | — | `75,197 → 75,101` (`0.128%`) | `0 → 0` (`0.0%`) | `8,194 → 8,194` (`0.0%`) | **`0.128%`** |
| **`vista_general_p1`** | `563 × 671` | `214,273 → 214,266` (`0.003%`) | `18 → 18` (`0.0%`) | `8,262 → 8,273` (`0.133%`) | **`0.198%`** |
| **`zoom_150_p1`** | — | `14,923,951 → 14,917,777` (`0.041%`) | `3,793 → 3,721` (`1.898%`) | `71,756 → 71,756` (`0.0%`) | **`1.898%`** |

- **Muestreo de velo azul en zoom de precisión (`800×800`):** `veloAzulPixels = 0`.
- **Capturas de evidencia verificadas en `docs/hal078/evidencias/`:**
  - Referencia V10: [v10_ref_vista_general.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/evidencias/v10_ref_vista_general.png), [v10_ref_zoom_100.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/evidencias/v10_ref_zoom_100.png), [v10_ref_zoom_150.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/evidencias/v10_ref_zoom_150.png), [v10_ref_cad_piso1.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/evidencias/v10_ref_cad_piso1.png)
  - Paridad V11 único: [v11_paridad_vista_general.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/evidencias/v11_paridad_vista_general.png), [v11_paridad_zoom_100.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/evidencias/v11_paridad_zoom_100.png), [v11_paridad_zoom_150.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/evidencias/v11_paridad_zoom_150.png), [v11_paridad_zoom_precision_200.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/evidencias/v11_paridad_zoom_precision_200.png), [v11_paridad_cad_p1.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/evidencias/v11_paridad_cad_p1.png)
