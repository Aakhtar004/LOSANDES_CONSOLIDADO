# PLAN DE IMPLEMENTACIÓN TÉCNICA: PRECISIÓN SUBMÉTRICA DE 10 CM (HAL-075)
**Proyecto:** Sistema de Gestión Operativa — Los Andes de América  
**Objetivo:** Transición ordenada, progresiva y sin regresión desde la malla operativa de 50 cm hacia microceldas de 10 cm  
**Fecha:** 19 de noviembre de 2026  
**Aprobado por:** Arquitectura de Software y QA  

---

## 1. PRINCIPIOS RECTORES DE LA IMPLEMENTACIÓN

1. **Retrocompatibilidad Total:** Los datos históricos registrados a 0.50 m (cuadrantes de 0.25 m²) deben conservarse íntegros. Un cuadrante histórico de 50 cm equivaldrá de forma transparente a 25 microceldas de 10 cm ocupadas.
2. **Cero Migraciones Destructivas:** Prohibido modificar destructivamente tablas en producción o alterar secuencias de IDs existentes.
3. **Ergonomía Adaptativa (Zoom Semántico):** Para evitar sobrecargar la interfaz y al operador, la interacción a nivel de 10 cm se activará automáticamente al superar un umbral de zoom predefinido (*Zoom Semántico Inmersivo*). En vista panorámica, el operador continúa trabajando cómodamente a nivel macro.
4. **Verificación Playwright Continua:** Cada fase se validará con pruebas automatizadas en Chromium antes de pasar a la siguiente.

---

## 2. FASES DE IMPLEMENTACIÓN DETALLADAS

```
FASE 1: PERSISTENCIA Y MODELO DE DATOS (PostgreSQL)
  ├── 1.1 Nueva migración versionada (15_soporte_microceldas_10cm.sql)
  ├── 1.2 Extensión de operacion.asignaciones_cuadrantes_inventario
  └── 1.3 Vista de compatibilidad y funciones de validación de colisión

FASE 2: DOMINIO Y CONTRATOS API (NestJS)
  ├── 2.1 Actualización de DTOs (RegistrarIngreso, ReubicarMercancia)
  ├── 2.2 Adaptación de reglas de estiba (RN-01 a RN-10) a granularidad de 10 cm
  └── 2.3 Exposición de endpoints de consulta con factor de agregación

FASE 3: EXPERIENCIA DE USUARIO Y RENDERIZADO (Next.js 15)
  ├── 3.1 Integración del motor Canvas 2D con LOD de 10 cm en M03
  ├── 3.2 Herramienta de selección interactiva de microceldas
  └── 3.3 Visualización diferenciada de ocupación parcial y total

FASE 4: CERTIFICACIÓN QA Y PRUEBAS E2E (Playwright)
  ├── 4.1 Suite Playwright de validación del Caso Obligatorio (1 microcelda de 25)
  └── 4.2 Verificación de no regresión en suites Post-V07 y V09
```

---

### FASE 1: PERSISTENCIA Y MODELO DE DATOS (PostgreSQL)

#### 1.1 Esquema de Base de Datos
En la tabla `operacion.asignaciones_cuadrantes_inventario`, se agregan columnas opcionales sin romper las consultas existentes:
```sql
-- Propuesta de migración: 15_soporte_microceldas_10cm.sql
ALTER TABLE operacion.asignaciones_cuadrantes_inventario
ADD COLUMN IF NOT EXISTS sub_cuadrante_index SMALLINT NULL CHECK (sub_cuadrante_index >= 0 AND sub_cuadrante_index <= 24),
ADD COLUMN IF NOT EXISTS es_microcelda BOOLEAN DEFAULT false NOT NULL;

-- Comentario explicativo:
-- Si es_microcelda = false, sub_cuadrante_index es NULL y ocupa todo el cuadrante de 0.50x0.50m (0.25 m²).
-- Si es_microcelda = true, sub_cuadrante_index identifica la microcelda específica (0..24, 0.01 m²).
```

#### 1.2 Regla de Exclusión de Superposición
Se define un índice condicional para impedir que dos ingresos distintos ocupen la misma microcelda, permitiendo al mismo tiempo que dos ingresos compartan el mismo cuadrante macro en sub-índices diferentes:
```sql
CREATE UNIQUE INDEX idx_asignacion_microcelda_unica 
ON operacion.asignaciones_cuadrantes_inventario (piso_id, cuadrante_index, sub_cuadrante_index)
WHERE activo = true AND sub_cuadrante_index IS NOT NULL;
```

---

### FASE 2: DOMINIO Y CONTRATOS API (NestJS)

1. **DTOs de Entrada:**
   ```typescript
   export class AsignacionCeldaDto {
     cuadranteIndex: number; // Índice base de 0.50 m
     subCuadranteIndex?: number; // 0..24 (opcional, para 10 cm)
   }
   ```
2. **Validación de Reglas de Negocio:**
   - La regla RN-08 (protección de mercancía activa) se evalúa a nivel de microcelda si `subCuadranteIndex` está presente, o a nivel macro si es nulo.
   - Cálculo de superficie en `InteligenciaEspacialService`:
     - Celda completa: $+0.25\text{ m}^2$.
     - Microcelda: $+0.01\text{ m}^2$.

---

### FASE 3: EXPERIENCIA DE USUARIO Y RENDERIZADO (Next.js 15)

1. **Zoom Semántico en M03:**
   - En niveles de zoom estándar (`zoomFactor < 1.5`): el cursor selecciona cuadrantes completos de 0.50 m.
   - En niveles de zoom cercanos (`zoomFactor >= 1.5`): se dibuja una cuadrícula secundaria punteada de 10 cm ($5 \times 5$ microceldas dentro del cuadrante enfocado) y el cursor permite pintar microceldas individuales.
2. **Renderizado Canvas con Batching Extendido:**
   - Se mantiene el Run-Length Horizontal Batching: cuando un cuadrante está 100 % ocupado, se renderiza como bloque único. Si tiene ocupación fraccionaria, se dibujan únicamente sus microceldas activas.

---

### FASE 4: CRONOGRAMA ESTIMADO Y CRITERIOS DE ACEPTACIÓN

| Hito | Alcance Técnico | Esfuerzo Estimado | Criterio de Éxito |
|---|---|---|---|
| **H1** | Migración SQL y pruebas en contenedor Postgres local | 1 jornada | Migración ejecutada sin afectar datos históricos; índices únicos validados. |
| **H2** | Adaptación de Repositorio y Servicios en NestJS API | 1-2 jornadas | Pruebas unitarias y de integración de asignación de microceldas pasando al 100 %. |
| **H3** | Interfaz UI de microceldas y Zoom Semántico en Next.js | 2 jornadas | Operador puede seleccionar 1 microcelda de 10 cm visualmente en el plano M03. |
| **H4** | Pruebas Playwright E2E y Auditoría Final | 1 jornada | Caso Obligatorio (1 microcelda ocupada de 25) validado y aprobado en Chromium. |

---

## 3. CONCLUSIÓN
El presente plan garantiza una evolución limpia y modular de la plataforma, dotándola de precisión de 10 cm para operaciones de alto valor logístico, sin comprometer el rendimiento comprobado de 60 FPS de Canvas 2D ni arriesgar la estabilidad de los módulos M03 y M06.
