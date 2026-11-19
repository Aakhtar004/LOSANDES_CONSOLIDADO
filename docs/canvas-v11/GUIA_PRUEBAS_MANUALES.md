# GUÍA DE VERIFICACIÓN Y PRUEBAS MANUALES — CANVAS CAD V11
**Proyecto:** Sistema de Gestión Operativa — Los Andes de América  
**Módulo:** M03 (Control de Ingresos e Inventario de Depósito)  
**Versión del Motor:** Canvas CAD V11 (Modo Híbrido con Feature Flag)  

---

## 1. OBJETIVO

Permitir que cualquier desarrollador, operador o auditor de calidad verifique de forma visual e interactiva el funcionamiento del nuevo motor Canvas CAD V11, compare su rendimiento contra V10 y compruebe que no existen alteraciones en los datos operativos.

---

## 2. REQUISITOS PREVIOS

1. Contenedores Docker activos: PostgreSQL 17 en puerto 5433 (`docker compose ps`).
2. API NestJS activa en `http://localhost:4000/api/v1`.
3. Frontend Next.js activo en `http://localhost:3000`.
4. Navegador Google Chrome, Chromium o Microsoft Edge.

---

## 3. PASO A PASO DE VERIFICACIÓN MANUAL

### Paso 1: Iniciar Sesión y Acceder a M03
1. Abrir `http://localhost:3000/iniciar-sesion`.
2. Ingresar con credenciales de Administrador: `administrador@losandes.pe` / Contraseña configurada en entorno.
3. En el menú lateral izquierdo, hacer clic en **M03 — Depósito e Inventario**.
4. En el selector superior de almacén (`#warehousePicker`), seleccionar **ALM-LOA-COMPLEJO — COMPLEJO GENERAL**.
5. Verificar que el plano operativo carga con su cuadrícula de 50 cm y celdas ocupadas en color ámbar (`#efb151`).

### Paso 2: Activar el Motor Canvas CAD V11
1. En la barra superior de métricas espaciales (`#v9SpatialMetricsBar`), ubicar el botón **`⚙️ V11`** (`#btnToggleV11Engine`).
2. Hacer clic sobre el botón.
3. **Comportamiento Esperado:**
   - El botón cambia de apariencia a color índigo: **`⚡ V11`**.
   - Se abre automáticamente en la esquina superior derecha del plano el **Panel HUD de Diagnóstico V11** (`[data-testid="hud-diagnostico-v11"]`).
   - El plano continúa viéndose idéntico, sin desplazamientos geométricos ni parpadeos.

### Paso 3: Interactuar y Auditar la Telemetría en Tiempo Real
1. Usar la rueda del ratón sobre el plano para hacer **Zoom In** y **Zoom Out**.
2. Arrastrar con clic primario para hacer **Pan (desplazamiento)**.
3. Observar las métricas reportadas en el panel flotante HUD:
   - **FPS:** Se mantiene en torno a **59 - 60 FPS**.
   - **Frame Time:** Reporta tiempos inferiores a **10 ms**.
   - **Draw Calls:** Reporta entre **20 y 60 llamadas** de dibujo (gracias al batching horizontal por tramos).
   - **Visible Cells:** Reporta solo las celdas en el viewport visible (culling estricto).

### Paso 4: Probar Toggles Diagnósticos A/B en el HUD
1. En el panel HUD, hacer clic en **`LOD`**: desactiva el LOD y fuerza el cálculo a resolución completa.
2. Hacer clic en **`Batching`**: alterna entre batching horizontal y dibujado celda por celda; notar el incremento de Draw Calls.
3. Hacer clic en **`Culling`**: desactiva el descarte espacial.
4. Hacer clic en el botón de cerrar (`✕`) o en el botón superior **`📊 HUD`** para ocultar el panel sin desactivar el motor.

### Paso 5: Conmutación Segura y Fallback Instantáneo a V10
1. Volver a hacer clic en **`⚡ V11`**.
2. **Comportamiento Esperado:**
   - El botón vuelve a mostrar `⚙️ V11`.
   - El HUD se oculta.
   - El sistema conmuta instantáneamente al motor de renderizado V10 sin requerir recargar la página (`F5`) y sin pérdida de selección ni coordenadas de cámara.
