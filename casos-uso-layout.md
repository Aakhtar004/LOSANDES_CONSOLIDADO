# Casos de Uso — Layout Interactivo y Operación de Depósito (M03)

**Proyecto:** Sistema de Gestión Operativa — Los Andes de América  
**Versión:** 1.0 (Fecha: 7 de octubre de 2026)

---

## 1. Mapeo General de Casos de Uso

| ID | Caso de Uso | Actor | Permiso Requerido | Endpoint API |
|---|---|---|---|---|
| **CU-LAY-01** | Alta progresiva de almacén | Administrador / Jefe de Almacén | `M03.configurar` | `POST /api/v1/almacenes` |
| **CU-LAY-02** | Creación y gestión de niveles de edificio | Diseñador / Jefe de Almacén | `M03.configurar` | `POST /api/v1/almacenes/:id/niveles` |
| **CU-LAY-03** | Edición de contorno y dibujo geométrico | Diseñador de Layout | `M03.configurar` | `PUT /api/v1/planos/:id` |
| **CU-LAY-04** | Generación de matriz de celdas físicas | Diseñador de Layout | `M03.configurar` | `POST /api/v1/almacenes/:id/ubicaciones/generar-matriz` |
| **CU-LAY-05** | Validación espacial y publicación de plano | Supervisor / Administrador | `M03.publicar` | `POST /api/v1/planos/:id/publicar` |
| **CU-LAY-06** | Consulta y búsqueda interactiva en mapa | Operador / Supervisor | `M03.consultar` | `GET /api/v1/inventario/disponibilidad` |
| **CU-LAY-07** | Ubicación multicelda de mercancía | Operador de Almacén | `M03.escribir` | `POST /api/v1/inventario/movimientos` |
| **CU-LAY-08** | Retiro total o parcial de mercancía | Operador de Almacén | `M03.escribir` | `POST /api/v1/inventario/movimientos` |
| **CU-LAY-09** | Traslado atómico entre celdas | Operador de Almacén | `M03.escribir` | `POST /api/v1/inventario/movimientos` |
| **CU-LAY-10** | Bloqueo preventivo / liberación de celda | Supervisor de Calidad / Jefe | `M03.escribir` | `POST /api/v1/inventario/bloqueos` |

---

## 2. Detalle de Casos de Uso Principales

### CU-LAY-01: Alta Progresiva de Almacén
- **Propósito:** Permitir registrar un almacén proporcionando solo su nombre obligatorio, o de forma completa indicando sus dimensiones base (largo, ancho, altura en metros).
- **Flujo Principal:**
  1. El usuario hace clic en "Crear almacén".
  2. Ingresa el nombre del depósito (ej: "Depósito Industrial Lurín").
  3. Opcionalmente ingresa código, largo (m), ancho (m), altura (m) y dirección.
  4. El servidor valida la unicidad del código dentro de la organización.
  5. Si se especificaron largo y ancho válidos, se crean automáticamente el nivel "Planta Baja" (0.0 m) y la primera versión de plano en borrador con el contorno rectangular.
  6. Se emite notificación Outbox y se registra el evento en `eventos_auditoria`.
- **Excepciones:**
  - Código duplicado en la misma organización: HTTP 400 Bad Request ("Ya existe un almacén con el código...").

### CU-LAY-05: Validación Espacial y Publicación de Plano
- **Propósito:** Garantizar que un plano cumpla rigurosamente las reglas geométricas antes de pasar a estado publicado inmutable.
- **Validaciones Ejecutadas:**
  1. **Gauss Shoelace:** Cálculo de área positiva (> 0 m²) para contornos de nivel y zonas.
  2. **Ray-Casting:** Todos los elementos y celdas deben estar 100% contenidos dentro del contorno del nivel correspondiente.
  3. **Detección de Solapamientos (AABB / SAT):** Ninguna zona o estantería puede cruzarse o colisionar con otra entidad en el mismo piso.
  4. **Protección de Ocupaciones:** Si ya existen existencias ubicadas en celdas previas, ninguna puede quedar desasociada al publicar una nueva versión.
- **Resultado:** Estado cambia a `publicado`, se emite evento Outbox y la versión pasa a ser la fuente de verdad del mapa operativo.

### CU-LAY-07: Ubicación Multicelda de Mercancía
- **Propósito:** Registrar el ingreso o posicionamiento de un producto sobre una o más celdas físicas seleccionadas.
- **Reglas de Integridad:**
  1. La cantidad total se ingresa una sola vez y se almacena en el asiento contable del movimiento sin multiplicarse artificialmente por el número de celdas.
  2. Todas las celdas de destino deben encontrarse en estado `habilitada` (sin bloqueos activos).
  3. La operación se ejecuta en una transacción SQL con bloqueo de fila (`SELECT ... FOR UPDATE`) y control de idempotencia (`clave_idempotencia`).

### CU-LAY-09: Traslado Atómico entre Celdas
- **Propósito:** Mover mercancía de una celda origen a una celda destino liberando la primera y ocupando la segunda de forma indivisible.
- **Flujo Principal:**
  1. El operador selecciona la celda origen con existencias y hace clic en "Trasladar".
  2. Selecciona la celda de destino disponible en el mapa.
  3. Ingresa la cantidad a mover y el motivo de traslado.
  4. La función `operacion.registrar_movimiento_inventario` genera un asiento de salida (celda origen) y un asiento de entrada (celda destino) correlacionados bajo la misma cabecera.
  5. Se recalculan en vivo los estados de ocupación y disponibilidad.
