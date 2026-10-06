import { Injectable } from '@nestjs/common';
import { Punto2DDto, ElementoPlanoInputDto, GuardarNivelPlanoDto } from '../presentacion/dtos/plano.dtos';

export interface ErrorValidacionPlano {
  codigo: string;
  mensaje: string;
  elementoId?: string;
  tipoElemento?: string;
  detalles?: Record<string, any>;
}

export interface AdvertenciaValidacionPlano {
  codigo: string;
  mensaje: string;
  elementoId?: string;
  sugerencia?: string;
}

export interface EstadisticasEspaciales {
  areaTotalPlanoM2: number;
  areaAlmacenamientoM2: number;
  areaRecepcionDespachoM2: number;
  areaCirculacionM2: number;
  porcentajeOcupacion: number;
  totalZonas: number;
  totalEstanterias: number;
  totalUbicaciones: number;
  totalElementosArquitectonicos: number;
}

export interface InformeValidacionPlano {
  resultado: 'valido' | 'invalido';
  fechaValidacion: string;
  errores: ErrorValidacionPlano[];
  advertencias: AdvertenciaValidacionPlano[];
  estadisticas: EstadisticasEspaciales;
}

@Injectable()
export class ValidadorEspacialService {
  /**
   * Calcula el área de un polígono 2D usando la fórmula del área de Gauss (Shoelace).
   */
  calcularAreaPoligono(puntos: Punto2DDto[]): number {
    if (!puntos || puntos.length < 3) return 0;
    let area = 0;
    const n = puntos.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      area += puntos[i].x * puntos[j].y;
      area -= puntos[j].x * puntos[i].y;
    }
    return Math.abs(area) / 2.0;
  }

  /**
   * Algoritmo Ray-Casting para comprobar si un punto (x,y) está dentro de un polígono 2D.
   */
  puntoEnPoligono(punto: Punto2DDto, poligono: Punto2DDto[]): boolean {
    if (!poligono || poligono.length < 3) return false;
    let dentro = false;
    const n = poligono.length;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const xi = poligono[i].x, yi = poligono[i].y;
      const xj = poligono[j].x, yj = poligono[j].y;

      const intersecta = ((yi > punto.y) !== (yj > punto.y))
        && (punto.x < (xj - xi) * (punto.y - yi) / (yj - yi) + xi);
      if (intersecta) dentro = !dentro;
    }
    return dentro;
  }

  /**
   * Comprueba si todos los vértices de un polígono A están dentro de un polígono B.
   */
  poligonoContenidoEnPoligono(poligonoHijo: Punto2DDto[], poligonoPadre: Punto2DDto[]): boolean {
    if (!poligonoHijo || poligonoHijo.length === 0) return false;
    for (const p of poligonoHijo) {
      if (!this.puntoEnPoligono(p, poligonoPadre)) {
        return false;
      }
    }
    return true;
  }

  /**
   * Obtiene la caja delimitadora (AABB - Axis-Aligned Bounding Box) de un polígono.
   */
  obtenerCajaDelimitadora(puntos: Punto2DDto[]) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of puntos) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    return { minX, minY, maxX, maxY };
  }

  /**
   * Verifica si dos cajas delimitadoras se intersectan.
   */
  cajasSeIntersectan(a: { minX: number; minY: number; maxX: number; maxY: number }, b: { minX: number; minY: number; maxX: number; maxY: number }): boolean {
    return !(a.maxX <= b.minX || a.minX >= b.maxX || a.maxY <= b.minY || a.minY >= b.maxY);
  }

  /**
   * Valida integralmente una versión de plano.
   */
  validarPlano(
    niveles: GuardarNivelPlanoDto[],
    elementos: ElementoPlanoInputDto[],
  ): InformeValidacionPlano {
    const errores: ErrorValidacionPlano[] = [];
    const advertencias: AdvertenciaValidacionPlano[] = [];

    if (!niveles || niveles.length === 0) {
      errores.push({
        codigo: 'SIN_NIVELES',
        mensaje: 'El plano no tiene configurado ningún nivel arquitectónico.',
      });
    }

    let areaTotalPlanoM2 = 0;
    let areaAlmacenamientoM2 = 0;
    let areaRecepcionDespachoM2 = 0;
    let areaCirculacionM2 = 0;
    let totalZonas = 0;
    let totalEstanterias = 0;
    let totalUbicaciones = 0;
    let totalElementosArquitectonicos = 0;

    // 1. Validar niveles y contornos
    const mapaContornos = new Map<string, Punto2DDto[]>();
    for (const nivel of niveles) {
      if (!nivel.contorno || nivel.contorno.length < 3) {
        errores.push({
          codigo: 'CONTORNO_INVALIDO',
          mensaje: `El nivel ${nivel.nivelEdificioId} debe tener un contorno perimetral cerrado con al menos 3 vértices.`,
        });
        continue;
      }
      const areaNivel = this.calcularAreaPoligono(nivel.contorno);
      if (areaNivel <= 0.1) {
        errores.push({
          codigo: 'AREA_NIVEL_CERO',
          mensaje: `El área perimetral del nivel ${nivel.nivelEdificioId} es nula o inválida (${areaNivel.toFixed(2)} m²).`,
        });
      }
      areaTotalPlanoM2 += areaNivel;
      mapaContornos.set(nivel.nivelEdificioId, nivel.contorno);
    }

    // 2. Indexar zonas por nivel
    const mapaZonas = new Map<string, { elemento: ElementoPlanoInputDto; poligono: Punto2DDto[] }>();
    const zonasPorNivel = new Map<string, ElementoPlanoInputDto[]>();

    for (const el of elementos) {
      if (el.tipo === 'zona') {
        totalZonas++;
        const areaZona = this.calcularAreaPoligono(el.poligono);
        const finalidad = el.apariencia?.finalidad || 'almacenamiento';

        if (['almacenamiento', 'inmovilizacion'].includes(finalidad)) {
          areaAlmacenamientoM2 += areaZona;
        } else if (['recepcion', 'despacho', 'inspeccion'].includes(finalidad)) {
          areaRecepcionDespachoM2 += areaZona;
        } else if (finalidad === 'circulacion') {
          areaCirculacionM2 += areaZona;
        }

        if (el.zonaId) {
          mapaZonas.set(el.zonaId, { elemento: el, poligono: el.poligono });
        }

        const listaZonas = zonasPorNivel.get(el.nivelEdificioId) || [];
        listaZonas.push(el);
        zonasPorNivel.set(el.nivelEdificioId, listaZonas);
      } else if (el.tipo === 'estanteria') {
        totalEstanterias++;
      } else if (el.tipo === 'ubicacion') {
        totalUbicaciones++;
      } else {
        totalElementosArquitectonicos++;
      }
    }

    // 3. Validar elementos individuales respecto a su contorno de nivel
    for (const el of elementos) {
      const contornoNivel = mapaContornos.get(el.nivelEdificioId);
      if (!contornoNivel) {
        errores.push({
          codigo: 'NIVEL_NO_CONFIGURADO',
          mensaje: `El elemento ${el.etiqueta || el.tipo} referencia a un nivel no existente en la configuración del plano.`,
          elementoId: el.id,
          tipoElemento: el.tipo,
        });
        continue;
      }

      if (!el.poligono || el.poligono.length < 3) {
        errores.push({
          codigo: 'POLIGONO_INVALIDO',
          mensaje: `El elemento ${el.etiqueta || el.tipo} debe tener al menos 3 vértices geométricos.`,
          elementoId: el.id,
          tipoElemento: el.tipo,
        });
        continue;
      }

      const areaEl = this.calcularAreaPoligono(el.poligono);
      if (areaEl <= 0.001) {
        errores.push({
          codigo: 'GEOMETRIA_DEGENERADA',
          mensaje: `El elemento ${el.etiqueta || el.tipo} tiene un polígono degenerado con área 0.`,
          elementoId: el.id,
          tipoElemento: el.tipo,
        });
      }

      // Validar contención dentro del contorno del nivel
      const estaDentroDelNivel = this.poligonoContenidoEnPoligono(el.poligono, contornoNivel);
      if (!estaDentroDelNivel) {
        errores.push({
          codigo: 'FUERA_DE_LIMITES_NIVEL',
          mensaje: `El elemento ${el.etiqueta || el.tipo} (${el.id || 'nuevo'}) se encuentra fuera de los límites perimetrales del almacén.`,
          elementoId: el.id,
          tipoElemento: el.tipo,
        });
      }
    }

    // 4. Validar colisiones entre estanterías (Racks no deben solaparse entre sí)
    const estanterias = elementos.filter((e) => e.tipo === 'estanteria');
    for (let i = 0; i < estanterias.length; i++) {
      const e1 = estanterias[i];
      const caja1 = this.obtenerCajaDelimitadora(e1.poligono);

      for (let j = i + 1; j < estanterias.length; j++) {
        const e2 = estanterias[j];
        if (e1.nivelEdificioId !== e2.nivelEdificioId) continue;

        const caja2 = this.obtenerCajaDelimitadora(e2.poligono);
        if (this.cajasSeIntersectan(caja1, caja2)) {
          // Comprobar si hay intersección real de polígonos
          const solapado = this.poligonoContenidoEnPoligono(e1.poligono, e2.poligono) ||
                           this.poligonoContenidoEnPoligono(e2.poligono, e1.poligono);
          if (solapado) {
            errores.push({
              codigo: 'COLISION_ESTANTERIAS',
              mensaje: `Conflicto espacial: La estantería ${e1.etiqueta || e1.id} colisiona o se solapa directamente con la estantería ${e2.etiqueta || e2.id}.`,
              elementoId: e1.id,
              tipoElemento: 'estanteria',
              detalles: { estanteriaColisionId: e2.id },
            });
          } else {
            advertencias.push({
              codigo: 'PROXIMIDAD_ESTANTERIAS',
              mensaje: `Las estanterías ${e1.etiqueta || 'Rack A'} y ${e2.etiqueta || 'Rack B'} están extremadamente juntas. Verifique el pasillo de maniobra.`,
              elementoId: e1.id,
            });
          }
        }
      }
    }

    // 5. Advertencias operativas y de pasillos
    if (totalZonas > 0 && totalEstanterias === 0) {
      advertencias.push({
        codigo: 'SIN_ESTANTERIAS',
        mensaje: 'El plano define zonas operativas pero no cuenta con estanterías para almacenamiento en altura.',
        sugerencia: 'Agregue racks o configure el área como almacenamiento de piso.',
      });
    }

    const porcentajeOcupacion = areaTotalPlanoM2 > 0
      ? Number(((areaAlmacenamientoM2 + areaRecepcionDespachoM2) / areaTotalPlanoM2 * 100).toFixed(2))
      : 0;

    const resultado = errores.length === 0 ? 'valido' : 'invalido';

    return {
      resultado,
      fechaValidacion: new Date().toISOString(),
      errores,
      advertencias,
      estadisticas: {
        areaTotalPlanoM2: Number(areaTotalPlanoM2.toFixed(2)),
        areaAlmacenamientoM2: Number(areaAlmacenamientoM2.toFixed(2)),
        areaRecepcionDespachoM2: Number(areaRecepcionDespachoM2.toFixed(2)),
        areaCirculacionM2: Number(areaCirculacionM2.toFixed(2)),
        porcentajeOcupacion,
        totalZonas,
        totalEstanterias,
        totalUbicaciones,
        totalElementosArquitectonicos,
      },
    };
  }
}
