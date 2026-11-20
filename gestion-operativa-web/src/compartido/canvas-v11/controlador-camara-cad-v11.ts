/**
 * HAL-077 (Fase A1): Controlador Central de Cámara CAD V11
 * Zoom continuo matemáticamente anclado al cursor, sin deriva en ráfagas rápidas ni desincronización de capas.
 * Sistema de Gestión Operativa — Los Andes de América
 */

export interface ConfigControladorCamara {
  minZoom: number;
  maxZoom: number;
  baseCellPx: number;
  padPx: number;
  cols: number;
  rows: number;
  sensibilidadWheel?: number;
}

export interface AnclaZoomCamara {
  /** Posición lógica continua en unidades de cuadrante macro (0..COLS, 0..ROWS) bajo el cursor */
  worldGridX: number;
  worldGridY: number;
  /** Posición exacta del cursor en viewport (píxeles CSS) al iniciar o fijar el ancla */
  clientX: number;
  clientY: number;
  timestampMs: number;
}

export interface ErrorAnclajePx {
  dx: number;
  dy: number;
  magnitud: number;
  clampedX: boolean;
  clampedY: boolean;
}

/**
 * Normaliza WheelEvent.deltaY a píxeles CSS estándar considerando deltaMode
 * (0 = DOM_DELTA_PIXEL, 1 = DOM_DELTA_LINE, 2 = DOM_DELTA_PAGE).
 */
export function normalizarWheelDeltaPx(e: Pick<WheelEvent, 'deltaY' | 'deltaMode'>): number {
  let raw = Number(e.deltaY) || 0;
  if (e.deltaMode === 1) {
    raw *= 16;
  } else if (e.deltaMode === 2) {
    raw *= 400;
  }
  return Math.max(-360, Math.min(360, raw));
}

export class ControladorCamaraCadV11 {
  private config: ConfigControladorCamara;
  private zoomActual: number;
  private zoomObjetivo: number;
  private anclaActiva: AnclaZoomCamara | null = null;
  private rafId: number | null = null;
  private timerFinGesto: ReturnType<typeof setTimeout> | null = null;
  private ultimoAplicadoMs = 0;
  private readonly ventanaIdleGestoMs = 400;
  private ultimoCanvas: HTMLCanvasElement | null = null;
  private ultimoError: ErrorAnclajePx = {
    dx: 0,
    dy: 0,
    magnitud: 0,
    clampedX: false,
    clampedY: false,
  };

  constructor(zoomInicial: number, config: ConfigControladorCamara) {
    this.config = { ...config };
    const clamped = this.limitarZoom(zoomInicial);
    this.zoomActual = clamped;
    this.zoomObjetivo = clamped;
  }

  private programarFinGesto() {
    if (this.timerFinGesto) clearTimeout(this.timerFinGesto);
    this.timerFinGesto = setTimeout(() => {
      if (this.rafId === null) {
        this.anclaActiva = null;
      }
      this.timerFinGesto = null;
    }, this.ventanaIdleGestoMs);
  }

  actualizarConfig(parcial: Partial<ConfigControladorCamara>) {
    this.config = { ...this.config, ...parcial };
  }

  private limitarZoom(z: number): number {
    return Math.max(this.config.minZoom, Math.min(this.config.maxZoom, Number(z.toFixed(5))));
  }

  /**
   * Sincroniza la cámara cuando el zoom cambia por botones (+/-, presets, fit-to-view o enfoque).
   */
  sincronizarZoomExterno(zoom: number, limpiarAnclaActual = true) {
    if (this.rafId !== null && typeof window !== 'undefined') {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (limpiarAnclaActual) {
      this.anclaActiva = null;
    }
    if (this.ultimoCanvas) {
      this.ultimoCanvas.style.transform = '';
    }
    const clamped = this.limitarZoom(zoom);
    this.zoomActual = clamped;
    this.zoomObjetivo = clamped;
  }

  limpiarAncla() {
    this.anclaActiva = null;
    if (this.timerFinGesto) {
      clearTimeout(this.timerFinGesto);
      this.timerFinGesto = null;
    }
  }

  /**
   * Registra un evento de rueda del ratón sin leer posiciones obsoletas durante ráfagas rápidas.
   * Coalesce múltiples eventos dentro del mismo frame y mantiene fija la coordenada física del almacén
   * situada bajo el cursor al inicio del gesto o al mover el puntero.
   */
  registrarEventoWheel(
    e: WheelEvent,
    canvas: HTMLCanvasElement,
    zoomEstadoActual: number,
    onCommitZoom: (nuevoZoom: number) => void,
  ): number {
    const deltaPx = normalizarWheelDeltaPx(e);
    if (deltaPx === 0) return this.zoomObjetivo;

    const ahora = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const { padPx, cols, rows } = this.config;
    const refActividadMs = this.anclaActiva ? Math.max(this.anclaActiva.timestampMs, this.ultimoAplicadoMs) : 0;

    // Si no hay un rAF pendiente ni gesto reciente (>200ms post-layout), partir exactamente del estado actual React
    if (this.rafId === null && (!this.anclaActiva || ahora - refActividadMs > this.ventanaIdleGestoMs)) {
      this.zoomObjetivo = this.limitarZoom(zoomEstadoActual);
    }

    const cursorMovido =
      !this.anclaActiva ||
      Math.hypot(e.clientX - this.anclaActiva.clientX, e.clientY - this.anclaActiva.clientY) > 1.0;

    if (!this.anclaActiva || cursorMovido || (this.rafId === null && ahora - refActividadMs > this.ventanaIdleGestoMs)) {
      const rect = canvas.getBoundingClientRect();
      const cellSizeRealX =
        cols > 0 && rect.width > padPx * 2
          ? (rect.width - padPx * 2) / cols
          : this.config.baseCellPx * zoomEstadoActual;
      const cellSizeRealY =
        rows > 0 && rect.height > padPx * 2
          ? (rect.height - padPx * 2) / rows
          : this.config.baseCellPx * zoomEstadoActual;
      if (cellSizeRealX > 0 && cellSizeRealY > 0) {
        const rawGridX = (e.clientX - rect.left - padPx) / cellSizeRealX;
        const rawGridY = (e.clientY - rect.top - padPx) / cellSizeRealY;
        this.anclaActiva = {
          worldGridX: Math.max(-2, Math.min(cols + 2, rawGridX)),
          worldGridY: Math.max(-2, Math.min(rows + 2, rawGridY)),
          clientX: e.clientX,
          clientY: e.clientY,
          timestampMs: ahora,
        };
      }
    } else {
      // Renovar marca temporal del gesto continuo sin alterar la coordenada física anclada
      this.anclaActiva.timestampMs = ahora;
    }

    // Factor exponencial exactamente reversible (subir y bajar deltaY idénticos recupera zoom exacto)
    const sensibilidad = this.config.sensibilidadWheel ?? 0.00115;
    const factor = Math.exp(-deltaPx * sensibilidad);
    const siguienteObjetivo = this.limitarZoom(this.zoomObjetivo * factor);
    this.zoomObjetivo = siguienteObjetivo;

    this.programarFinGesto();

    if (this.rafId === null && typeof window !== 'undefined') {
      this.rafId = requestAnimationFrame(() => {
        this.rafId = null;
        this.zoomActual = this.zoomObjetivo;
        onCommitZoom(this.zoomObjetivo);
      });
    }

    return siguienteObjetivo;
  }

  /**
   * Ejecutado sincrónicamente dentro de useLayoutEffect DESPUÉS de que React actualice
   * canvas.width/height y el wrapper, y ANTES del pintado del navegador.
   * Garantiza error <= 1 px CSS entre el punto físico anclado y la posición del cursor.
   */
  aplicarAnclajePostLayout(scrollEl: HTMLElement | null, canvas: HTMLCanvasElement | null): ErrorAnclajePx {
    if (!scrollEl || !canvas || !this.anclaActiva) {
      return this.ultimoError;
    }

    this.ultimoCanvas = canvas;
    const { padPx, cols, rows } = this.config;
    const ancla = this.anclaActiva;

    const ajustarPaso = (): { dxRaw: number; dyRaw: number; clampedX: boolean; clampedY: boolean } => {
      canvas.style.transform = '';
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= padPx * 2 || rect.height <= padPx * 2 || cols <= 0 || rows <= 0) {
        return { dxRaw: 0, dyRaw: 0, clampedX: false, clampedY: false };
      }
      const cellSizeRealX = (rect.width - padPx * 2) / cols;
      const cellSizeRealY = (rect.height - padPx * 2) / rows;

      const actualClientX = rect.left + padPx + ancla.worldGridX * cellSizeRealX;
      const actualClientY = rect.top + padPx + ancla.worldGridY * cellSizeRealY;

      const errX = actualClientX - ancla.clientX;
      const errY = actualClientY - ancla.clientY;

      const maxScrollX = Math.max(0, scrollEl.scrollWidth - scrollEl.clientWidth);
      const maxScrollY = Math.max(0, scrollEl.scrollHeight - scrollEl.clientHeight);

      const targetX = scrollEl.scrollLeft + errX;
      const targetY = scrollEl.scrollTop + errY;

      const clampedX = targetX <= 0.01 || targetX >= maxScrollX - 0.01 || maxScrollX <= 0;
      const clampedY = targetY <= 0.01 || targetY >= maxScrollY - 0.01 || maxScrollY <= 0;

      const scrollObjetivoX = Math.round(Math.max(0, Math.min(maxScrollX, targetX)));
      const scrollObjetivoY = Math.round(Math.max(0, Math.min(maxScrollY, targetY)));

      scrollEl.scrollLeft = scrollObjetivoX;
      scrollEl.scrollTop = scrollObjetivoY;

      // Leer rect sin transformación tras ajustar scrollLeft/Top para medir residuo entero
      const rectPost = canvas.getBoundingClientRect();
      const postCellX = (rectPost.width - padPx * 2) / cols;
      const postCellY = (rectPost.height - padPx * 2) / rows;
      const dxRaw = (rectPost.left + padPx + ancla.worldGridX * postCellX) - ancla.clientX;
      const dyRaw = (rectPost.top + padPx + ancla.worldGridY * postCellY) - ancla.clientY;

      return { dxRaw, dyRaw, clampedX, clampedY };
    };

    // Primer ajuste (calcula scroll) y segundo ajuste de precisión si la barra de scroll alteró el centrado
    let paso = ajustarPaso();
    if ((!paso.clampedX && Math.abs(paso.dxRaw) > 0.6) || (!paso.clampedY && Math.abs(paso.dyRaw) > 0.6)) {
      paso = ajustarPaso();
    }

    // Compensación subpíxel acotada a medio píxel CSS para neutralizar redondeo entero de scrollLeft/Top
    const subX = paso.clampedX ? 0 : Math.max(-0.5, Math.min(0.5, -paso.dxRaw));
    const subY = paso.clampedY ? 0 : Math.max(-0.5, Math.min(0.5, -paso.dyRaw));
    canvas.style.transform =
      Math.abs(subX) > 0.0005 || Math.abs(subY) > 0.0005
        ? `translate(${subX.toFixed(4)}px, ${subY.toFixed(4)}px)`
        : '';

    const rectFinal = canvas.getBoundingClientRect();
    let dx = paso.dxRaw;
    let dy = paso.dyRaw;
    if (rectFinal.width > padPx * 2 && rectFinal.height > padPx * 2 && cols > 0 && rows > 0) {
      const cellX = (rectFinal.width - padPx * 2) / cols;
      const cellY = (rectFinal.height - padPx * 2) / rows;
      dx = (rectFinal.left + padPx + ancla.worldGridX * cellX) - ancla.clientX;
      dy = (rectFinal.top + padPx + ancla.worldGridY * cellY) - ancla.clientY;

      // Si alguno de los ejes estuvo restringido por el borde (scroll=0/max o lienzo centrado menor al viewport),
      // recalibrar la coordenada anclada de ese eje con el punto físico real bajo el cursor tras el clamp.
      if (paso.clampedX && cellX > 0) {
        this.anclaActiva.worldGridX = (ancla.clientX - rectFinal.left - padPx) / cellX;
      }
      if (paso.clampedY && cellY > 0) {
        this.anclaActiva.worldGridY = (ancla.clientY - rectFinal.top - padPx) / cellY;
      }
    }

    const libreDx = paso.clampedX ? 0 : dx;
    const libreDy = paso.clampedY ? 0 : dy;
    const res: ErrorAnclajePx = {
      dx,
      dy,
      magnitud: Math.hypot(libreDx, libreDy),
      clampedX: paso.clampedX,
      clampedY: paso.clampedY,
    };

    this.ultimoError = res;
    const ahoraPost = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.ultimoAplicadoMs = ahoraPost;
    if (this.anclaActiva) {
      this.anclaActiva.timestampMs = ahoraPost;
      this.programarFinGesto();
    }
    return res;
  }

  getUltimoError(): ErrorAnclajePx {
    return this.ultimoError;
  }

  tieneAnclaActiva(): boolean {
    return this.anclaActiva !== null;
  }

  getZoomObjetivo(): number {
    return this.zoomObjetivo;
  }

  dispose() {
    if (this.rafId !== null && typeof window !== 'undefined') {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.timerFinGesto) {
      clearTimeout(this.timerFinGesto);
      this.timerFinGesto = null;
    }
    this.anclaActiva = null;
  }
}
