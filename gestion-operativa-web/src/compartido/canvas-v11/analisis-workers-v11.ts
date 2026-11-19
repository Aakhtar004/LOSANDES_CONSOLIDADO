/**
 * HAL-076: Análisis y Prototipo de Workers / OffscreenCanvas (Fase G)
 * Comparación experimental Arquitectura A (Hilo Principal) vs Arquitectura B (Web Worker)
 * Sistema de Gestión Operativa — Los Andes de América
 */

export interface WorkerMensajeBatching {
  requestId: number;
  tipo: 'CALCULAR_SPANS' | 'RESULTADO_SPANS' | 'ERROR';
  bufferOcupacion?: ArrayBuffer;
  minCol?: number;
  maxCol?: number;
  minRow?: number;
  maxRow?: number;
  cols?: number;
  rows?: number;
  instrucciones?: any[];
  duracionMs?: number;
}

export class EvaluadorWorkersV11 {
  static esOffscreenSoportado(): boolean {
    return typeof window !== 'undefined' && 'OffscreenCanvas' in window;
  }

  static esTransferControlSoportado(): boolean {
    return (
      typeof HTMLCanvasElement !== 'undefined' &&
      'transferControlToOffscreen' in HTMLCanvasElement.prototype
    );
  }

  /**
   * Ejecuta una prueba comparativa de rendimiento A/B:
   * A: Cálculo directo en hilo principal (TypedArray slice)
   * B: Simulación de transferencia y serialización Worker (postMessage con Transferable)
   */
  static ejecutarPruebaComparativaAB(
    totalCeldas: number = 1000000,
    iteraciones: number = 20
  ): {
    hiloPrincipalMediaMs: number;
    workerSimuladoMediaMs: number;
    overheadTransferenciaMs: number;
    recomendacion: 'HILO_PRINCIPAL_RECOMENDADO' | 'WORKER_RECOMENDADO';
    justificacion: string;
  } {
    // 1. Benchmark Hilo Principal
    const bufferA = new Uint8Array(totalCeldas);
    // Simular celdas ocupadas
    for (let i = 0; i < 50000; i++) {
      bufferA[(i * 19) % totalCeldas] = 1;
    }

    const tiemposA: number[] = [];
    for (let it = 0; it < iteraciones; it++) {
      const t0 = performance.now();
      let ocupados = 0;
      for (let i = 0; i < totalCeldas; i++) {
        if (bufferA[i] > 0) ocupados++;
      }
      const t1 = performance.now();
      tiemposA.push(t1 - t0);
    }
    const mediaA = tiemposA.reduce((a, b) => a + b, 0) / tiemposA.length;

    // 2. Benchmark Transferencia y Worker (Copia y PostMessage simulation)
    const tiemposB: number[] = [];
    for (let it = 0; it < iteraciones; it++) {
      const t0 = performance.now();
      // Simulación de structured clone y dispatch
      const transferable = bufferA.slice().buffer;
      const workerView = new Uint8Array(transferable);
      let ocupados = 0;
      for (let i = 0; i < workerView.length; i++) {
        if (workerView[i] > 0) ocupados++;
      }
      const t1 = performance.now();
      tiemposB.push(t1 - t0);
    }
    const mediaB = tiemposB.reduce((a, b) => a + b, 0) / tiemposB.length;
    const overhead = Math.max(0, mediaB - mediaA);

    const recomendacion = mediaA <= mediaB ? 'HILO_PRINCIPAL_RECOMENDADO' : 'WORKER_RECOMENDADO';
    const justificacion =
      mediaA <= mediaB
        ? `El hilo principal con TypedArray directo es ${((mediaB / mediaA) * 100 - 100).toFixed(1)}% más rápido al evitar la sobrecarga de clonado/transferencia de memoria (${overhead.toFixed(2)} ms por frame).`
        : `El worker proporciona mayor aislamiento ante cargas de trabajo mayores a 16 ms.`;

    return {
      hiloPrincipalMediaMs: mediaA,
      workerSimuladoMediaMs: mediaB,
      overheadTransferenciaMs: overhead,
      recomendacion,
      justificacion,
    };
  }
}
