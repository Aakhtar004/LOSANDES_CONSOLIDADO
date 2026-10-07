# Diseño del Layout Interactivo y Operación de Mercancías (M03)

**Proyecto:** Sistema de Gestión Operativa — Los Andes de América  
**Módulo:** M03 Depósito, Layout y Ubicación Operativa  
**Versión:** 1.0 (Fecha: 7 de octubre de 2026)

---

## 1. Visión y Principios del Diseño

El layout interactivo del depósito permite a los operadores, supervisores y administradores gestionar visualmente la distribución espacial física y las operaciones sobre mercancías en tiempo real. 

### Principios Clave:
1. **Medidas Físicas Reales:** Cada contorno, zona, estantería y celda representa dimensiones físicas en metros (`largo_metros`, `ancho_metros`, `altura_metros`, `elevacion_metros`). El zoom y la escala visual no alteran las coordenadas físicas del modelo.
2. **Niveles Físicos Independientes:** La planta baja, el segundo piso y los entrepisos son niveles espaciales con su propia elevación, contorno y altura libre, no simples capas superpuestas.
3. **Separación entre Rejilla de Dibujo y Celdas Físicas:** La rejilla guía el diseño en el editor; las celdas y ubicaciones son entidades persistidas con UUID estable y código legible único en su contexto (`Z1-F01-C01`).
4. **Separación de Estados:**
   - **Disponibilidad:** `habilitada`, `bloqueada` (con motivo explícito), `inhabilitada`.
   - **Ocupación:** `libre` (sin existencias), `parcial`, `llena`.
5. **Cero Suposiciones de Capacidad:** No se calculan porcentajes si falta el denominador físico. Una celda bloqueada con stock muestra ambos estados y permite acciones de retiro autorizadas.
6. **Inmutabilidad y Trazabilidad:** Las publicaciones de planos generan revisiones formales inmutables. Los movimientos sobre mercancías (ingreso, salida, traslado) se registran con doble partida e idempotencia.

---

## 2. Flujo de Navegación y Pantallas

```mermaid
graph TD
    A[Panel M03 /inventario-deposito] -->|Alta de almacenes| B[Modal Alta Progresiva]
    A -->|Diseño geométrico| C[Editor de Plano 2D/3D /editor-plano]
    A -->|Operación en vivo| D[Pestaña Operar Mapa]
    A -->|Auditoría y Stock| E[Pestañas Kardex, Cuarentena, Maestros]
    
    C -->|Guardar borrador| F[Versión Borrador]
    C -->|Validación espacial SAT/Shoelace| G[Publicar Plano Inmutable]
    G --> D
    
    D -->|Toque / Pincel| H[Detalle de Celda / Selección Multicelda]
    H -->|Acción| I[Ubicar Mercancía / Retirar / Trasladar / Bloquear]
```

### Pantallas Principales:
1. **Resumen y Almacenes (`/inventario-deposito`):**
   - Selector de almacén activo con cambio en tiempo real.
   - Estado de la versión de plano (Borrador vs Publicado).
   - Ocupación calculada sobre superficie física válida.
   - Listado de almacenes reales y botón **"Crear almacén"** siempre accesible con formulario de alta progresiva (nombre, código editable o auto-generado, dimensiones base largo/ancho/alto y sección avanzada).
2. **Editor de Plano (`/inventario-deposito/editor-plano`):**
   - Lienzo interactivo SVG con modos de proyección 2D ortogonal y 3D isométrico.
   - Selector de niveles (Planta Baja, Piso 2, etc.) con elevación propia.
   - Opciones de contorno: Rectángulo exacto o Polígono dibujado por puntos con botón visible "Finalizar Contorno".
   - Tipos de Zonas: Almacenamiento, Recepción, Despacho, Pasillos (no almacenable), Muros y Huecos.
   - Generador de matriz de celdas físicas por zona con lado configurable (1.0m, 1.2m, etc.) y cálculo de celdas contenidas.
   - Validación espacial geométrica (Gauss Shoelace, Ray-Casting, colisiones AABB/SAT) previa a la publicación.
3. **Operar Mapa en Tiempo Real:**
   - Visualización del plano publicado del almacén seleccionado.
   - Modos visibles: **"Navegar"** (paneo y toque para inspección) y **"Seleccionar / Pincel"** (selección múltiple de celdas).
   - Acciones atómicas: Ubicar mercancía (cantidad total compartida una sola vez), Retirar, Trasladar a otra celda (doble asiento correlacionado) y Bloquear/Liberar con motivo obligatorio.
   - Buscador rápido con enfoque visual de celda y cambio automático de nivel.
   - Modo lista de ubicaciones alternativa para máxima accesibilidad.

---

## 3. Interacción Adaptativa (Desktop y Móvil / Táctil)

| Característica | Escritorio (Mouse y Teclado) | Móvil / Táctil (Pointer Events) |
|---|---|---|
| **Navegación** | Rueda del mouse (Zoom), Arrastre con clic izquierdo (Paneo). | Gesto de 1 dedo en modo "Navegar" (Paneo), Pellizco con 2 dedos (Zoom táctil sin activar celdas). |
| **Selección** | Clic simple en celda o arrastre de selección en modo Pincel. | Toque simple para seleccionar/deseleccionar; selector ampliado si la celda es reducida. |
| **Acciones** | Barra de herramientas flotante superior y panel lateral desplegable. | Barra de herramientas inferior al alcance del pulgar con botones de mínimo 44×44 px CSS. |
| **Gestión de Errores** | Avisos tipo toast y validación en línea junto al campo. | Avisos de estado flotantes, reintentos seguros con clave de idempotencia. |

---

## 4. Modelo de Datos y Validación Transaccional

* **Esquema:** `operacion.almacenes`, `operacion.versiones_planos`, `operacion.niveles_edificio`, `operacion.niveles_planos`, `operacion.zonas`, `operacion.estanterias`, `operacion.ubicaciones`, `operacion.elementos_planos`, `operacion.movimientos_inventario`, `operacion.asientos_inventario`, `operacion.bloqueos_inventario`.
* **Concurrencia:** Control de versión mediante `version_fila` y bloqueo transaccional a nivel de fila (`SELECT ... FOR UPDATE`) en operaciones de movimiento y bloqueo de celdas.
* **Seguridad y RLS:** Row-Level Security activo forzando el aislamiento por `organizacion_id` y auditoría en `seguridad.eventos_auditoria`.
