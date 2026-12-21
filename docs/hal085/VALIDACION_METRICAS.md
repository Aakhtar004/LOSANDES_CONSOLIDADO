# HAL-085 — Validación de Métricas y Consistencia Espacial

**Rama:** `feature/hal085-gestion-almacenes-cad-precision-10cm`
**Fecha:** 21 de diciembre de 2026
**Estado:** Validado empíricamente en Playwright (`P01`, `P24`–`P25`, `P27`–`P32`) contra API y PostgreSQL (`gestion_operativa_hal085_pruebas`).

## 1. Separación entre Geometría Continua y Superficie Operativa

| Métrica | Fuente de cálculo | Precisión |
|---|---|---|
| Superficie geométrica del almacén | Fórmula Shoelace sobre vértices canónicos (`vertices`) | Exacta (`m²`, sin redondeo a `0.50 m`) |
| Superficie geométrica del piso | Fórmula Shoelace tras aplicar `retiro_m` / `poligono` | Exacta (`m²`) |
| Microceldas válidas del piso | Conteo de bits activos (`contarBits25`) en `mascaraPerimetro50` | Conservadora (4 esquinas + centro) |
| Superficie de zona CAD | Conteo real de bits de `obtenerMascaraGrupoEnCelda50` × `0,01 m²` | `0,01 m²` (incluye zonas compartidas `subceldasPorCelda`) |
| Superficie ocupada / disponible | Unión bitwise de `mapaMascaraOcupacionNivel` por zona y piso | `0,01 m²` (nunca suma enteros de máscara) |
| Buscador de espacios | `POST /almacenes/:id/buscar-espacios-disponibles` sobre submalla `10 cm` | `step="0.1" min="0.1"` m y `step="0.01" min="0.01"` m² |

## 2. Preservación de Datos Históricos (`HAL-072` V09)
- Los cuadrantes históricos completos sin `subceldasPorCelda` continúan interpretándose como máscara `MASCARA_25` (`33554431` = `25` microceldas = `0,25 m²`).
- En `ALM-LOA-COMPLEJO`, la verificación empírica en Fase 5 (`P32`) comprobó que `Franja Superior de Estiba SC` preserva **`53,90 m²` CAD** vs **`49,00 m²` / `196` celdas**.

## 3. Cambios Aplicados en `page.tsx` y `inteligencia-espacial.service.ts`
- `metricasPisoActivo` en `page.tsx` reemplaza `g.cells.length * 25` y `habCeldas * 25` por la suma exacta de bits de `obtenerMascaraGrupoEnCelda50(g, ci)`.
- Los inputs `#inputBuscarAnchoM` y `#inputBuscarLargoM` admiten `step="0.1" min="0.1"`, y `#inputBuscarSuperficieM2` admite `step="0.01" min="0.01"`.
- `Control de Ingresos` (`#intakeView`) muestra `zonaNombre` real retornado por la API, conteo filtrado/total, filtros por estado/piso/zona y edición de información general (`ModalEditarIngresoM03`).
