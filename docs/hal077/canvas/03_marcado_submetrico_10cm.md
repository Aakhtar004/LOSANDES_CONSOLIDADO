# 03 — Marcado Submétrico Configurable de 10 × 10 cm (`HAL-077`, Bloque A2)

**Módulo:** [marcador-submetrico-10cm.ts](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-web/src/compartido/canvas-v11/marcador-submetrico-10cm.ts)  
**Integración UI M03:** [page.tsx](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-web/src/app/(sistema)/inventario-deposito/page.tsx)

---

## 1. Alcance Exacto (Experimental Local vs Persistencia PostgreSQL)

> **Transparencia arquitectónica obligatoria:** La selección submétrica de `1×1` hasta `5×5` implementada en `HAL-077` opera en **capa geométrica experimental local por almacén y piso** sobre `MotorGeometria10cm` (`0,10 × 0,10 m = 0,01 m²` por microcelda). La **persistencia transaccional oficial en PostgreSQL (`operacion.asignaciones_cuadrantes_inventario`) continúa operando a granularidad de cuadrante macro `0,50 × 0,50 m = 0,25 m²`**, conforme a la limitación documentada desde `HAL-075` y `HAL-076`.

---

## 2. Capacidades Implementadas en `MarcadorSubmetrico10cm`

1. **Bloques predefinidos y extensibilidad (`TamanoBloque10cm`):**
   - `1×1` (`10×10 cm`, `0.01 m²`)
   - `2×2` (`20×20 cm`, `0.04 m²`)
   - `3×3` (`30×30 cm`, `0.09 m²`)
   - `4×4` (`40×40 cm`, `0.16 m²`)
   - `5×5` (`50×50 cm`, `0.25 m²`)
   - Función auxiliar `crearTamanoPersonalizado10cm(anchoMicro, largoMicro)` para bloques rectangulares arbitrarios futuros sin rehacer la geometría.
2. **Validación atómica completa (`validarBloque`):**
   Un bloque de `w × h` microceldas se acepta solo si **todas** sus microceldas cumplen:
   - Dentro de los límites del almacén (`fuera_limites`).
   - Pertenecientes al cuadrante macro padre con zona CAD de tipo `estiba` (`pared_o_fuera_perimetro`, `pasillo`, `puerta_rampa`, `zona_protegida`, `sin_zona_estiba`).
   - Libres de stock activo en inventario (`ocupado`).
   - Consistentes con la misma zona estiba activa del piso en selección (`zona_distinta`).
   Si una sola microcelda falla, el bloque completo es rechazado atómicamente con mensaje contextual indicando la cantidad de microceldas en conflicto.
3. **Aislamiento multi-piso y multi-almacén (`clavePisoMarcado10`):**
   Corregido en `0dcdea0` utilizando clave canónica `${almacenKey}::piso:${pisoNumero || id}` de modo que selecciones del Piso 1 se preserven intactas al alternar hacia Piso 2 y regresar a Piso 1, evitando descalces entre clave temporal `'1'` y UUID del piso tras carga asíncrona.

---

## 3. Evidencia Verificada en Playwright (`resumen_hal077_canvas.json`)

- `marcado_2x2_estiba`: selección de bloque `2×2` en zona estiba → `4 micro (0.04 m²) · Piso activo`.
- `rechazo_borde`: intento `5×5` en perímetro exterior → `"Bloque 5×5 rechazado atómicamente: Área sin función de estiba asignada en el plano CAD. (25 microcelda(s) en conflicto)."`
- `rechazo_pasillo`: intento sobre celda no-estiba → rechazo atómico sin mutar selección (`ok: true`).
- `rechazo_ocupada`: intento sobre celda con stock activo → rechazo atómico sin mutar selección (`ok: true`).
- `independencia_pisos`: al cambiar a Piso 2 → `0 micro (0.00 m²) · Piso activo`; al retornar a Piso 1 → `4 micro (0.04 m²) · Piso activo`.
