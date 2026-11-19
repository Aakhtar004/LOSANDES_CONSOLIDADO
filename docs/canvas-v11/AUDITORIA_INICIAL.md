# AUDITORÍA INICIAL Y PROFILING DEL MOTOR CANVAS (HAL-076)
**Proyecto:** Sistema de Gestión Operativa — Los Andes de América  
**Rama:** `feature/m03-canvas-cad-optimizado-v11`  
**Fecha:** 19 de noviembre de 2026  
**Responsable:** Agente A (Arquitectura) & Agente B (Rendimiento Canvas 2D)  

---

## 1. RESUMEN DE LA LÍNEA BASE (HAL-075)

La arquitectura previa (Canvas V10, commit `bce6e11`) incorporó avances sustanciales respecto a versiones históricas:
1. **Run-Length Horizontal Batching:** Agrupamiento de celdas contiguas de idéntico estado en una sola instrucción `ctx.fillRect`, logrando una reducción del 95.59 % de llamadas en `ALM-LOA-COMPLEJO` (de 16,756 a ~738 llamadas por frame).
2. **LOD Dinámico de Cuadrícula:** Paso adaptativo según zoom (`stepGrid=1, 2, 10`).
3. **Rendimiento en Almacén Real:** 59.9 FPS (p50) y 16.70 ms de tiempo de cuadro en `ALM-LOA-COMPLEJO` (16,756 cuadrantes de 0.50 m).

### Línea Base en Escenario Masivo (1,000,000 Celdas Lógicas)
En el benchmark sintético de $1,000,000$ de celdas ($100 \times 100\text{ m}$ a $10\text{ cm}$):
- **Canvas 2D V10:** 10.0 FPS (p50), Frame Time p50 de 99.9 ms, Frame Time p95 de 149.9 ms.
- **Konva.js:** 11.0 FPS (p50), Frame Time p95 de 433.2 ms (alta varianza por recolección de basura).
- **PixiJS v8:** 3.0 FPS (p50), Frame Time p95 de 466.6 ms (colapso por transferencias constantes de vértices a GPU).

---

## 2. IDENTIFICACIÓN DE CUELLOS DE BOTELLA EN CANVAS V10

A través de profiling exhaustivo en Chrome DevTools y análisis de código en `page.tsx` y `canvas2d.js`, se identificaron cinco cuellos de botella estructurales que impedían a Canvas 2D sostener 60 FPS a escala masiva de 1,000,000 de celdas:

```
┌────────────────────────────────────────────────────────────────────────┐
│ CUELLOS DE BOTELLA IDENTIFICADOS EN CANVAS V10                         │
├────────────────────────────────────────────────────────────────────────┤
│ 1. Redibujado continuo sin coalescing: Cada micro-evento pointermove   │
│    provocaba un ciclo completo de pintado.                             │
├────────────────────────────────────────────────────────────────────────┤
│ 2. Ausencia de Fusión Vertical (2D Batching): El agrupamiento solo era │
│    horizontal (1D). Áreas rectangulares de 20x20 celdas seguían        │
│    emitiendo 20 llamadas de dibujo separadas.                          │
├────────────────────────────────────────────────────────────────────────┤
│ 3. Ausencia de Tiling Espacial: Almacenes masivos se recorrían en un   │
│    bucle lineal completo sin subdivisión en cuadrantes de memoria.     │
├────────────────────────────────────────────────────────────────────────┤
│ 4. Consumo de CPU en reposo: Falta de suspensión inteligente cuando no │
│    había interacción de usuario o cambios de estado.                   │
├────────────────────────────────────────────────────────────────────────┤
│ 5. Falta de desacople de capas: La capa de selección temporal obligaba │
│    a redibujar la malla completa y el inventario.                      │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 3. PLAN DE ACCIÓN PARA CANVAS CAD V11

Para superar estos cuellos de botella y alcanzar la meta de **>= 50–60 FPS sostenidos a 1,000,000 de celdas**, se diseñó la arquitectura modular Canvas V11 integrada por:
1. `CanvasRenderScheduler`: Coalescing de eventos en `requestAnimationFrame` y suspensión en reposo.
2. `BatchingOcupacionesV11`: Run-length horizontal con fusión vertical de rectángulos idénticos y TypedArray compacto (`Uint8Array`, 1 MB para 1M celdas).
3. `SpatialTileManager`: Particionamiento espacial en tiles (64×64 microceldas) con caché LRU versionada.
4. `LodAdaptativoV11`: 4 niveles de detalle calibrados con histéresis ($\pm 0.05$) e invariancia matemática.
5. `MotorCapasV11`: Renderizado desacoplado multicapa con feature flag experimental y HUD de telemetría.
