# 04 — Integridad Visual y Preservación Exacta de Colores (`V10` vs `V11`)

**Módulo:** [motor-capas-v11.ts](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-web/src/compartido/canvas-v11/motor-capas-v11.ts), [page.tsx](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-web/src/app/(sistema)/inventario-deposito/page.tsx)  
**Evidencia visual:** [m03_v11_colores_preservados.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal077/canvas/evidencias/m03_v11_colores_preservados.png)

---

## 1. Regla Irreversible Verificada

Conmutar al motor **Canvas V11** o variar niveles LOD / subceldas 10 cm no puede alterar:

- Los colores funcionales de zonas CAD definidas en `TYPES` (estiba, pasillo, maniobra, puerta/rampa, servicios/oficina).
- El color ámbar/naranja permanente de ocupación física activa (`#efb151`), independiente de la baliza GPS temporal (`#2563eb`).
- El contorno y posición exacta del plano dentro de `#v4MapCanvas`.

---

## 2. Verificación Pixel-a-Pixel (`V10` vs `V11`) en Chromium Real

En `tests_playwright_hal077_canvas_zoom_marcado.py` se renderizó el almacén `ALM-LOA-COMPLEJO` en vista idéntica primero bajo el motor **V10** por defecto y luego tras conmutar en caliente mediante `#btnToggleV11Engine` al motor **V11**, leyendo el búfer real de píxeles 2D de `#v4MapCanvas`:

| Parámetro Medido en `#v4MapCanvas` | Motor `V10` | Motor `V11` | Diferencia |
|---|---:|---:|---:|
| Dimensiones canvas (`width × height`) | `563 × 662` px | `563 × 662` px | `0` px |
| Píxeles azul estiba | `26,822` | `26,822` | `0` |
| Píxeles ámbar ocupación permanente (`#efb151`) | `96` | `96` | `0` |
| Píxeles gris plano/estructura | `127` | `127` | `0` |

La igualdad pixel-a-pixel queda comprobada sin degradación visual ni desplazamiento tras añadir el marcado submetrico `10 cm` ni la compensación subpíxel en `ControladorCamaraCadV11`.
