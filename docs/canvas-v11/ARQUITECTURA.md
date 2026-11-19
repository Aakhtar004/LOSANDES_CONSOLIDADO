# ARQUITECTURA DEL MOTOR CANVAS CAD V11 (HAL-076)
**Proyecto:** Sistema de Gestión Operativa — Los Andes de América  
**Rama:** `feature/m03-canvas-cad-optimizado-v11`  
**Fecha:** 19 de noviembre de 2026  
**Autores:** Equipo de Arquitectura de Sistemas & Gráficos CAD  

---

## 1. VISIÓN GENERAL DE LA ARQUITECTURA V11

El motor **Canvas CAD V11** transforma el renderizador de almacenes en una arquitectura multicapa altamente optimizada, reactiva, desacoplada e insensible a la sobrecarga del DOM o de React.

Está diseñado específicamente para sostener **1,000,000 de posiciones lógicas de 10 × 10 cm** (complejos de hasta $10,000\text{ m}^2$) a **60 FPS** sin materializar objetos DOM individuales.

```
┌────────────────────────────────────────────────────────────────────────┐
│                   ARQUITECTURA MODULAR CANVAS V11                      │
├────────────────────────────────────────────────────────────────────────┤
│                                                                        │
│   ┌────────────────────────────────────────────────────────────────┐   │
│   │                    MotorCapasV11 (Orquestador)                 │   │
│   └──────┬──────────────┬───────────────┬──────────────┬───────────┘   │
│          │              │               │              │               │
│          ▼              ▼               ▼              ▼               │
│   ┌─────────────┐┌─────────────┐┌──────────────┐┌──────────────┐       │
│   │  Geometría  ││  Scheduler  ││   Batching   ││ Spatial Tile │       │
│   │    10 cm    ││   & Dirty   ││ 2D + Compact││   Manager    │       │
│   └─────────────┘└─────────────┘└──────────────┘└──────────────┘       │
│          │              │               │              │               │
│          └──────────────┴───────┬───────┴──────────────┘               │
│                                 │                                      │
│                                 ▼                                      │
│   ┌────────────────────────────────────────────────────────────────┐   │
│   │                Capas de Renderizado Desacopladas               │   │
│   │  1. Fondo y Límites Almacén    5. Selecciones Activas          │   │
│   │  2. Zonas CAD y Pasillos       6. Previsualización Herramienta │   │
│   │  3. Rejilla y Cotas (LOD)      7. Diagnóstico HUD (Telemetría) │   │
│   │  4. Ocupaciones (Batching 2D)                                  │   │
│   └────────────────────────────────────────────────────────────────┘   │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 2. COMPONENTES Y RESPONSABILIDADES

### 2.1 `MotorGeometria10cm` (`motor-geometria-10cm.ts`)
- **Responsabilidad:** Núcleo geométrico puro en centímetros y metros sin dependencias visuales.
- **Capacidades:**
  - Transformación mundo $\leftrightarrow$ pantalla afín con escala y traslación.
  - Proyección bidireccional entre cuadrante macro ($50 \times 50\text{ cm}$) y 25 microceldas ($10 \times 10\text{ cm}$).
  - Indexación espacial 1D/2D para $1,000,000$ posiciones lógicas.
  - Viewport culling estricto (cálculo de rango visible de microceldas).

### 2.2 `CanvasRenderScheduler` (`canvas-render-scheduler.ts`)
- **Responsabilidad:** Coordinador de ciclo de vida visual con `requestAnimationFrame`.
- **Capacidades:**
  - Invalidación selectiva por capa (`invalidate(layer, region?)`).
  - Coalescing de eventos del ratón (agrupamiento de `pointermove` para un único redibujo por frame).
  - Suspensión total en reposo (0 % CPU idle tras 100 ms de inactividad).

### 2.3 `BatchingOcupacionesV11` (`batching-ocupaciones-v11.ts`)
- **Responsabilidad:** Almacenamiento compacto y compresión espacial de instrucciones de dibujado.
- **Capacidades:**
  - Representación en memoria mediante `Uint8Array` (1 byte por microcelda: 1 MB RAM para 1M de celdas).
  - Algoritmo de Batching 2D: Run-Length Horizontal Batching lineal con compresión de llamadas.
  - Generación de instrucciones `InstruccionDibujoRect[]` reduciendo miles de celdas a decenas de llamadas `fillRect`.

### 2.4 `SpatialTileManager` (`spatial-tile-manager.ts`)
- **Responsabilidad:** Particionamiento del almacén en tiles espaciales (64 × 64 celdas) con caché LRU.
- **Capacidades:**
  - Claves versionadas por almacén, piso, revisión y nivel LOD.
  - Invalidación local: mutar 1 microcelda solo invalida su tile contenedor, reutilizando el resto del caché.

### 2.5 `LodAdaptativoV11` (`lod-adaptativo-v11.ts`)
- **Responsabilidad:** Nivel de detalle adaptativo con histéresis.
- **Capacidades:**
  - 4 niveles: Panorámico (5m), Medio (1m), Operativo (50cm), Precisión (10cm).
  - Banda de histéresis ($\pm 0.05$ zoom) para erradicar el parpadeo visual en las fronteras de escala.
  - Invarianza lógica: el LOD jamás altera la precisión ni las coordenadas subyacentes.

### 2.6 `PanelDiagnosticoV11` (`panel-diagnostico-v11.tsx`)
- **Responsabilidad:** HUD flotante no invasivo para observabilidad y pruebas A/B.
- **Capacidades:**
  - Telemetría en tiempo real: FPS p50, Frame Time (ms), Draw Calls, Celdas en Viewport, Memoria JS.
  - Interruptores interactivos para activar/desactivar batching, dirty rendering y tiling.

---

## 3. INTEGRACIÓN CON NEXT.JS 15 Y REACT 19

El motor Canvas V11 se integra en `page.tsx` sin comprometer el ciclo de vida de React:
1. **Desacoplamiento Total:** React no renderiza celdas; el motor maneja el contexto Canvas directamente mediante `useRef<MotorCapasV11>`.
2. **Feature Flag Experimental:** El usuario o las pruebas Playwright pueden conmutar en caliente entre el motor V10 y V11 mediante `#btnToggleV11Engine` y `#btnToggleV11Hud`.
3. **Cero Regresiones:** El flujo operativo anterior de V10 permanece intacto como fallback predeterminado.
