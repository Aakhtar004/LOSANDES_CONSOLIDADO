# ARQUITECTURA RECOMENDADA PARA LOSANDES_CONSOLIDADO
**Proyecto:** Sistema de Gestión Operativa — Los Andes de América  
**Módulos Afectados:** M03 (Depósito e Inventario) y M06 (Archivo Documental)  
**Fecha:** 19 de noviembre de 2026  

---

## 1. Visión General de la Arquitectura Propuesta

A partir de los resultados empíricos obtenidos en el benchmark de 1 millón de celdas lógicas, se recomienda implementar una **Arquitectura en Capas Desacopladas basada en Canvas 2D Nativo de Alto Rendimiento**.

Esta solución preserva el 100% de la lógica de negocio actual (reglas RN-01 a RN-10, estiba, desacople documental con M06), eliminando cualquier riesgo de incompatibilidad de librerías y garantizando fluidez de 60 FPS en equipos modestos (Perfil A).

```
┌────────────────────────────────────────────────────────────────────────┐
│                        GESTIÓN OPERATIVA (NEXT.JS 15)                  │
├────────────────────────────────────────────────────────────────────────┤
│  INTERFAZ DE USUARIO / CONTROLES REACT 19 (Modos, Pisos, Almacén)     │
├────────────────────────────────────────────────────────────────────────┤
│                   MOTOR DE CÁMARA DESACOPLADO                          │
│   - Zoom centrado en cursor con límites de escala (0.05x - 50x)       │
│   - Paneo continuo por arrastre sin desfasajes acumulativos           │
│   - Culling de Viewport matemático: [minX, minY, maxX, maxY]          │
├────────────────────────────────────────────────────────────────────────┤
│                 SISTEMA DE RENDERIZADO MULTICAPA CANVAS 2D             │
│                                                                        │
│   [Capa 1: Fondo y Cuadrícula LOD]                                     │
│    - Nivel 3 (5 m) / Nivel 2 (1 m) / Nivel 1 (10 cm) adaptativo       │
│                                                                        │
│   [Capa 2: Ocupación Física de Mercancía]                             │
│    - Run-length horizontal batching (consolidación de rectángulos)     │
│    - Paleta oficial: Ámbar (#efb151), Reservado (#3b82f6), Bloq (#ef4444) │
│                                                                        │
│   [Capa 3: Zonas CAD y Edición Interactiva]                           │
│    - Zonas delimitadas, cotas métricas nítidas, textos en tiempo real │
│    - Snap automático al paso de 10 cm (0.10 m)                         │
├────────────────────────────────────────────────────────────────────────┤
│                 MODELO ESPACIAL Y DE DATOS COMPACTO                    │
│   - TypedArrays Uint8Array(1,000,000) por piso (1 MB RAM / piso)       │
│   - Indexación espacial O(1): idx = row * GRID_SIZE + col              │
│   - Coordenadas enteras en centímetros (0..10,000 cm)                  │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Principios de Diseño Obligatorios

### A. Almacenamiento Compacto con TypedArrays
- **Regla:** Prohibido crear objetos JavaScript o arrays heterogéneos para representar cada cuadrante de 10 cm.
- **Implementación:** Utilizar `Uint8Array` de longitud fija (`1,000,000` bytes para un almacén de 100 × 100 m con precisión de 10 cm).
- **Ventaja:** Consumo de memoria predecible de exactamente 1 MB por piso, nula presión sobre el recolector de basura (*zero garbage collection spikes*).

### B. Viewport Culling Estricto
- En cada ciclo de renderizado, calcular únicamente los índices de celda que intersectan con el rectángulo de la pantalla:
  $$\text{minCellX} = \max\left(0, \left\lfloor \frac{-\text{cam.x}}{\text{cam.zoom} \cdot 0.10} \right\rfloor\right)$$
  $$\text{maxCellX} = \min\left(999, \left\lceil \frac{-\text{cam.x} + \text{width}}{\text{cam.zoom} \cdot 0.10} \right\rceil\right)$$
- No iterar jamás sobre las celdas que caen fuera de los límites visibles.

### C. Run-Length Horizontal Batching para Ocupaciones
- En lugar de invocar `ctx.fillRect()` para cada celda de 10 cm, agrupar las celdas contiguas de la misma fila que compartan el mismo estado de ocupación en un único rectángulo horizontal de ancho `longitud * 0.10 m`.
- Esto reduce las operaciones de trazado en más del **85%**, manteniendo la fluidez a 60 FPS incluso con 100,000 posiciones ocupadas.

### D. Nivel de Detalle (LOD) Progresivo
- La retícula de 10 cm solo debe dibujarse cuando el tamaño en pantalla de cada celda sea igual o superior a **7 píxeles**.
- En niveles de alejamiento mayores, conmutar suavemente a cuadrículas de 50 cm, 1 m y 5 m, evitando el efecto de muaré (*aliasing visual*) y ahorrando miles de operaciones de trazado.

---

## 3. Integración con M06 y Reglas de Negocio

La transición a precisión de 10 cm en el frontend preserva de manera intacta:
1. **Regla COR-08 (Desacople Documental):** La liberación física de cuadrantes de 10 cm en M03 no muta el estado de custodia del expediente en M06.
2. **Reglas RN-01 a RN-10 (Protección de Mercancía Activa):** Cuadrantes con stock activo permanecen bloqueados ante eliminación de zonas CAD.
3. **Capa Física de Color Ámbar (#efb151):** Mantiene la ocupación visible de forma permanente, independientemente de búsquedas temporales GPS.
