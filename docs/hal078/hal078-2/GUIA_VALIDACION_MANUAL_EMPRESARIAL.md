# Guía Breve de Validación Manual Empresarial — HAL-078.2

**Hito:** `HAL-078.2` (`5570ed3` / `6c2d7cf`)  
**Fecha:** 1 de diciembre de 2026  
**Propósito:** Permitir al responsable verificar manualmente de extremo a extremo el comportamiento real de **Canvas CAD V11**, **M03**, **Diseñador CAD** y **M06 Archivo Documental** corriendo sobre la **compilación de producción de Next.js (`next start`)** antes de autorizar el despliegue definitivo sobre `gestion_operativa`.

---

## 1. Entorno Activo para Validación Manual

| Servicio | URL / Dirección | Estado Esperado | Base de Datos / Alcance |
|---|---|---|---|
| **Aplicación Web (Producción)** | `http://localhost:3000/iniciar-sesion` | `next start -p 3000` activo (`HTTP 200`) | Proxy automático `/api/v1` → `:4000` |
| **API Backend (NestJS 10)** | `http://127.0.0.1:4000/api/v1` | Activa | Conectada **exclusivamente** a `gestion_operativa_hal078_pruebas` |
| **Banco de Rendimiento `1M`** | `http://localhost:5174/` | `vite preview` con paquete optimizado `dist/` | Sintético en memoria (`25k` a `1M` posiciones) |
| **PostgreSQL 17 (Docker)** | `127.0.0.1:5433` (`gestion-operativa-local-base-datos-1`) | Saludable | **`gestion_operativa` intacta sin conexiones de escritura** |

> **Autenticación:** Ingrese en `http://localhost:3000/iniciar-sesion` con su cuenta administrativa habitual (`administrador@losandes.pe`, credencial configurada en entorno local; nunca almacenada en documentos).

---

## 2. Datos de Prueba Coherentes Precargados (`gestion_operativa_hal078_pruebas`)

Todos los almacenes (`ALM-LOA-A`, `ALM-LOA-B`, `ALM-LOA-C`, `ALM-LOA-D` y `ALM-LOA-COMPLEJO`), pisos (`2` pisos en `C` y `COMPLEJO`) y `32` zonas activas se conservan intactos. Adicionalmente se crearon por flujos reales estos casos de prueba listos para inspección manual en **`ALM-LOA-COMPLEJO`**:

| Caso | N.º Ingreso M03 | Expediente M06 | Ubicación Actual y Estado | Qué Valida |
|---|---|---|---|---|
| **1. Pendiente M06 → M03** | *(Sin asignar aún)* | `TEST-PW-MAN-PEND-01/26` | `estado = 'pendiente'`, `SIN_ASIGNAR` | Asignación asistida `?modo=asignar` desde M06 hacia estiba M03 |
| **2. Estiba Macro `50×50 cm`** | `TEST-PW-MAN-MAC-01` (`24 BULTOS`) | `TEST-PW-MAN-DOC-01/26` (`archivado_fisico`) | **Piso 1** · `Franja Superior de Estiba SC` (`F73-C37`, `F73-C38`, `F74-C37`, `F74-C38` = **`1,00 m²`**, `mascara = 33554431`) | Bloque `2×2` completo, localización GPS, bloqueo `RN-08` en CAD |
| **3. Coexistencia `10×10 cm`** | `TEST-PW-MAN-MIC-A` (`8 BULTOS`) + `TEST-PW-MAN-MIC-B` (`6 BULTOS`) | `TEST-PW-MAN-DOC-02A/26` + `02B/26` | **Piso 1** · **Mismo cuadrante `F73-C40`**: `MIC-A` bits `[0,1,5,6]` (`99`, **`0,04 m²`**) + `MIC-B` bits `[18,19,23,24]` (`25952256`, **`0,04 m²`**); quedan `17` subceldas libres | Coexistencia multi-ingreso en una celda `50×50 cm`, tarjeta de coexistentes y rechazo `409` al solapar |
| **4. Salida Parcial `10 cm`** | `TEST-PW-MAN-PARC-01` (saldo **`6` de `10 BULTOS`**) | `TEST-PW-MAN-DOC-03/26` (`archivado_fisico`) | **Piso 1** · `F73-C42`: `mascara_activa = 6144` (**`0,02 m²`** activos) y `mascara_liberada = 192` (`0,02 m²` liberados) | División bit a bit en `#mapaInteractivoSalida` e iconografía `↓ ↑` (`Salida Parcial`) en M06 |
| **5. Reubicado a Piso 2** | `TEST-PW-MAN-REUB-01` (`15 BULTOS`) | `TEST-PW-MAN-DOC-04/26` (`archivado_fisico`) | **Piso 2** · `Plataforma C-2A (Piso 2)` (`F02-C03`, `F02-C04` = **`0,50 m²`** activos); origen Piso 1 en `'reubicado'` | Alternancia de pisos `Piso 1 ↔ Piso 2`, caché LRU, capa fantasma `n-1` y trazabilidad `reubicado` |
| **6. Histórico Total / `COR-08`** | `TEST-PW-MAN-HIST-01` (`saldo 0`) | `TEST-PW-MAN-DOC-05/26` (`archivado_fisico`) | **Piso 1** · `F73-C47`: `liberado` (`0` activas), oculto en filtro por defecto M06 y visible en `Todos` / `Salida completa` | Desacople documental `COR-08` (no muta a `'traspaso'`), bloqueo de reubicación/salida con saldo `0` y `?modo=historico` |

---

## 3. Lista de Verificación Manual Paso a Paso

### A. Navegación, Rendimiento V11 y HUD Diagnóstico (`M03 /inventario-deposito`)
1. Seleccione `[ALM-LOA-COMPLEJO] COMPLEJO GENERAL LOS ANDES DE AMÉRICA` y verifique que no exista ningún selector V10 heredado (`#btnToggleV11Engine` ausente) y que el pliegue mantenga visible el plano `#v4MapCanvas`.
2. Pulse **`HUD`** (`#btnToggleV11Hud`): compruebe métricas reales (`FPS`, `Frame Time`, `Draw Calls`, `Caché Base`, `Nivel LOD`, `Rebuild Capa`).
3. Pruebe la rueda del ratón sobre distintas zonas (zoom in `→ >= 200 %` hasta rejilla `10 cm` y zoom out `→ Vista general`), confirme anclaje al cursor sin saltos y `Rebuild Capa ~0 ms` al estabilizar.
4. Cambie entre **`Piso 1 · Planta Baja`** y **`Piso 2 · Segundo Piso`**: verifique fluidez instantánea con caché caliente (`Piso 1` muestra `1.1 m²`, `Piso 2` muestra `0.5 m²` en `Plataforma C-2A` con contorno difuminado del Piso 1).
5. Active **`Mano / Pan`** (`#v4ToolPan`) con preset **`150%`** y arrastre libremente por todo el plano: confirme ausencia de parpadeos o franjas transparentes y colores `TYPES` originales (`#dbe7ff`, `#2b68eb`, ámbar `#efb151`, sin velo azul).

### B. Precisión `10×10 cm`, Coexistencia, Salida Parcial y Reubicación Multi-Piso
1. En **Piso 1**, use **`Ir a zona...`** → **`Franja Superior de Estiba SC`** y acérquese a `>= 200 %`:
   - Con herramienta **`Selección`** (`#v4ToolSelect`), haga clic en `F73-C40`: confirme que el panel derecho muestre los **dos lotes coexistentes** (`TEST-PW-MAN-MIC-A` y `TEST-PW-MAN-MIC-B`) y conserve espacios libres en amarillo/azul dentro del cuadrante.
   - Cambie a herramienta **`10 cm`** (`#v4ToolMicro10` → `1×1`) e intente marcar sobre una microcelda ocupada de `F73-C40`: confirme bloqueo preventivo visual antes de enviar.
2. En la pestaña **`2. Control de Ingresos`**:
   - En `TEST-PW-MAN-MAC-01` o `TEST-PW-MAN-PARC-01`, pulse **Localizar (GPS)** y cierre con **`✕ Nuevo registro`**: confirme que el resaltado azul temporal desaparece pero el inventario ámbar `#efb151` permanece intacto tras cerrar GPS y tras recargar con **`F5`**.
   - Si prueba una reubicación hacia otro piso sobre algún lote, recuerde seleccionar el piso destino en **`Piso Destino *`** dentro de la tarjeta lateral de Reubicación (no solo en la barra superior de visualización).

### C. Diseñador CAD (`3. Diseñador CAD & Medidas`) y Archivo Documental (`M06 /archivo-documental`)
1. En **`3. Diseñador CAD & Medidas`**, verifique **`Franja Superior de Estiba SC`** (`53,90 m²` geométricos CAD vs `49,00 m²` / `196` cuadrantes operativos), pruebe la regla **`Medición CAD`** (`#modeMeasure`, solo lectura) e intente eliminar una zona con stock (`TEST-PW-MAN-MAC-01`) para comprobar la protección **`RN-08`**.
2. Navegue a **`/archivo-documental`**:
   - Confirme **`0` tarjetas KPI** en la parte superior.
   - Verifique que `TEST-PW-MAN-DOC-03/26` muestre doble flecha **`↓ ↑`** (`Salida Parcial`).
   - En `TEST-PW-MAN-PEND-01/26`, haga clic en **`Asignar en Depósito`** para comprobar la precarga automática del expediente en M03 (`?modo=asignar`) y registre si lo desea un cuadrante de prueba.
   - Cambie el filtro de estado logístico a **`Todos`** o **`Salida Completa`** para comprobar que `TEST-PW-MAN-DOC-05/26` muestra flecha roja **`↑`** y conserva **`Archivado en Físico`** (`COR-08`).

### D. Banco `1,000,000` Posiciones (`http://localhost:5174/`)
1. Pulse **`Canvas V11`** (`#btn-engine-canvas2d-v11`), **`1M`** (`#btn-density-1m`) y **`Ajustar Plano`** (`#btn-fit`): compruebe telemetría estable a **`~59.9 FPS` / `16.7 ms`**.
2. Alterne pisos (`Piso 1 ↔ Piso 2 ↔ Piso 3`), haga zoom y pruebe liberar/pintar `1` microcelda individual de `10×10 cm`.
