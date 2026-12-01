# Compilación de Producción e Integridad Operacional — HAL-078.2

**Hito:** `HAL-078.2`
**Fecha:** 1 de diciembre de 2026
**Rama:** `feature/m03-canvas-v11-migracion-integral-hal078`

---

## 1. Compilación de Producción Frontend (`gestion-operativa-web` — Regla `HAL-071`)

Para cumplir la regla `HAL-071` (prohibido ejecutar `next build` mientras `next dev` permanezca activo sobre `.next`), se ejecutó el protocolo controlado completo:
1. Detención del proceso `node` en el puerto `:3000` (`PID 30208`) y comprobación de puerto libre.
2. Ejecución de `pnpm exec tsc --noEmit` → **`TSC_EXIT=0`**.
3. Ejecución de `pnpm run build` (`next build` Next.js 15.1.0) → **`NEXT_BUILD_EXIT=0`**.
4. Reinicio inmediato de `pnpm run dev` en `:3000` y verificación HTTP:
   - `GET http://localhost:3000/iniciar-sesion` → **`HTTP 200`**
   - `GET http://localhost:3000/inventario-deposito` → **`HTTP 200`**

### Resumen de artefactos generados (`next_build_hal078_2.log`)
- Log íntegro: [next_build_hal078_2.log](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/evidencias/next_build_hal078_2.log)
- Compilación y verificación de tipos/lint: `Compiled successfully`, **`21 / 21`** páginas estáticas generadas.
- Ruta crítica M03: `/inventario-deposito` (`90.8 kB`, First Load JS `201 kB`).
- Ruta M06: `/archivo-documental` (`29.4 kB`, First Load JS `144 kB`).
- Ruta Multi-IA: `/configuracion/integraciones-ia` (`729 B`, First Load JS `130 kB`).
- Middleware: `32.1 kB`, First Load JS compartido `105 kB`.

---

## 2. Compilación Backend (`gestion-operativa-api`) y Banco (`:5174`)

- **Backend NestJS 10 (`gestion-operativa-api`):**
  - `pnpm exec tsc --noEmit` → **`API_TSC_EXIT=0`**
  - `pnpm run build` (`nest build`) → **`API_BUILD_EXIT=0`**
  - Log íntegro: [api_build_hal078_2.log](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/evidencias/api_build_hal078_2.log)
  - Servicio en `:4000` conectado a `gestion_operativa_hal078_pruebas` operativo (`GET /api/v1/autenticacion/sesion` sin sesión → **`HTTP 401`** controlado).
- **Banco de rendimiento 1M (`benchmarks/renderizadores-1m`, `:5174`):**
  - Compilado con `npx vite build` (`dist/assets/index-CNM3MRdn.js`) y servido vía `vite preview` en `http://localhost:5174/` (**`HTTP 200`**).

---

## 3. Verificación de PostgreSQL Empresarial (`gestion_operativa`) y Centro Multi-IA

Evidencia JSON: [verificacion_integridad_pg_multiia_hal078_2.json](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/evidencias/verificacion_integridad_pg_multiia_hal078_2.json)

1. **Base de datos empresarial `gestion_operativa` intacta:**
   - Asignaciones históricas exactas: **`465`** (`activo = 136`, `liberado = 296`, `reubicado = 33`).
   - Columnas de migración 18 (`mascara_subceldas`, `resolucion_cm`) en `gestion_operativa`: **`0`** (sin DDL aplicado sin autorización).
   - Bases de datos efímeras residuales tras la certificación: **`0`** (`[]`).
2. **Centro Multi-IA intacto:**
   - `git diff HEAD -- gestion-operativa-api/src/modulos/integraciones-ia/` = **vacío (`0` bytes modificados)**.
   - Registro en `operacion.configuraciones_ia_organizacion`: **`Google Gemini`** (`habilitado = true`, `modelo_seleccionado = gemini-3-flash-preview`, `mascara_visible = AQ.…••••••••0rQg`, `estado_conexion = validado`) intacto.
