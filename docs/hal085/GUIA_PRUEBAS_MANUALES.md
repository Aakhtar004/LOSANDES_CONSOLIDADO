# HAL-085 — Guía de Pruebas Manuales en Entorno Local Aislado

**Fecha:** 21 de diciembre de 2026

## 1. Servicios Activos Listos para Validación Manual
- **Frontend Next.js (producción):** `http://localhost:3005/inventario-deposito` *(puerto `:3005` usado porque `:3000` está ocupado por el contenedor ajeno `ia-frontend`)*
- **API NestJS:** `http://127.0.0.1:4000/api/v1` (conectada a **`gestion_operativa_hal085_pruebas`**)
- **PostgreSQL 17:** `127.0.0.1:5433` (base empresarial `gestion_operativa` intacta; base de pruebas aislada `gestion_operativa_hal085_pruebas`)
- **Credenciales:** iniciar sesión con la cuenta administradora local (`SGO_ADMIN_EMAIL` / `SGO_ADMIN_PASSWORD` del entorno; nunca almacenarlas en documentación).

## 2. Recorrido Sugerido de Validación Manual

### A. Administrador CRUD de Almacenes
1. En M03 (`/inventario-deposito`), pulsa **`Gestionar almacenes`** junto al selector rápido.
2. Verifica la tabla de 9 columnas (código, nombre, forma, dimensiones, superficie real, pisos, ocupación, estado, acciones), búsqueda y filtro `Activos / Inactivos`.
3. Pulsa **Ojo (Detalle)** sobre `ALM-LOA-COMPLEJO` para ver pisos, zonas y dependencias reales.
4. Pulsa **`＋ Nuevo Almacén`**, elige **`Rectangular`**, ingresa `Ancho = 13.3`, `Largo = 20.7`, `Altura = 6`, `Pisos = 1` y deja el código vacío (correlativo automático) o ingresa un código propio. Verifica que **Área geométrica** muestre **`275.31 m²`** y **`27531 microceldas teóricas`**.
5. Prueba las formas **`Forma en L`**, **`Forma en T`**, **`Trapecio`** (con medidas opcionales) y **`Personalizado`** (ej.: `0,0; 10,0; 12,4; 10,8; 0,8` → `88 m²`), verificando los vértices tras `F5`.
6. Intenta archivar un almacén con mercadería activa (debe bloquearse). Crea uno vacío, edítalo y elimínalo lógicamente.

### B. Marcado Continuo `10 cm` y Compatibilidad de Herramientas (Pestaña 1)
1. Selecciona el almacén de `13.3 × 20.7 m` y pulsa **`⊞ 10 cm`**.
2. Elige **`1×1`**, **`2×2`**, **`3×3`**, **`4×4`** o **`5×5`**, mantén presionado el botón izquierdo sobre la zona de estiba y **arrastra** (incluso rápido): verifica que marca de forma continua sin huecos.
3. Cambia a **`Desmarcar`** y arrastra sobre lo marcado.
4. Prueba **`▭ Rectángulo 10 cm`** en cualquier dirección, **`Mano / Pan`** (sin seleccionar) y **`📐 Mediciones`** (solo consulta, `Esc` para limpiar).
5. Arrastra desde estiba hacia un pasillo o borde: las celdas válidas previas no deben borrarse.

### C. Diseñador CAD a Precisión `10 cm` (Pestaña 3)
1. Abre **`3. Diseñador CAD & Medidas`**, verifica el selector **`⊞ 10 cm (exacto)`**.
2. Crea una zona con **`＋ Definir área`** usando `X=0, Y=0, Ancho=13.3, Largo=10.3` (estiba) y otra con `X=0, Y=10.3, Ancho=13.3, Largo=0.2` (pasillo) — ambas comparten la fila macro 20 a nivel de microceldas.
3. Haz clic en una zona y pulsa **`📐 Editar cuadrantes de la zona`**: verifica que el inspector sigue abierto con **`➕ Agregar` / `➖ Retirar`**, **`Guardar geometría`** y **`Cancelar edición`**.
4. Prueba **`📏 Medir`** a `10 cm` y **`↺ Borrar cota`** (o `Esc`).
5. Recarga con `F5` y comprueba que dimensiones y zonas se conservan intactas.

### D. Control de Ingresos y M06 (Pestaña 2 y `/archivo-documental`)
1. Filtra por **`Estado`**, **`Piso`**, **`Zona`** y busca por RUC, placa o código de celda.
2. Pulsa **Editar** (`Pencil`) en un ingreso para modificar datos generales sincronizados con M06.
3. Verifica en `/archivo-documental` que **no** existen tarjetas KPI superiores (`0` KPIs) y que tras salida total el estado documental no se corrompe (`COR-08`).
