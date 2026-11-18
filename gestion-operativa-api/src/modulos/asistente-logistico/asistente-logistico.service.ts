import { Injectable } from '@nestjs/common';
import { ContextoUsuario } from '@compartido/tipos/comunes';
import { IntegracionesIaService } from '@modulos/integraciones-ia/infraestructura/integraciones-ia.service';
import {
  OrquestadorProveedoresIaService,
  PasoTrazaFailoverIa,
} from '@modulos/integraciones-ia/infraestructura/orquestador-proveedores-ia.service';
import {
  AccionAsistenteLogistico,
  HerramientasAsistenteService,
} from './herramientas-asistente.service';

export interface ContextoEspacialAsistenteDto {
  almacenId?: string;
  almacenCodigo?: string;
  almacenNombre?: string;
  nivelEdificioId?: string;
  pisoNumero?: number;
  zonaId?: string;
  zonaNombre?: string;
  movimientoId?: string;
  numeroIngreso?: string;
}

export interface RespuestaAsistenteLogisticoDto {
  ok: boolean;
  rechazadoPorSeguridad: boolean;
  modoRespuesta: 'ia_asistida' | 'deterministico_local';
  etiquetaModoVisible: string;
  respuesta: string;
  herramientasEjecutadas: string[];
  acciones: AccionAsistenteLogistico[];
  datosEstructurados?: Record<string, any>;
  trazaOrquestacionAdmin?: {
    proveedorUsado?: string;
    modeloUsado?: string;
    huboFailover?: boolean;
    huboRecuperacion?: boolean;
    pasos?: PasoTrazaFailoverIa[];
  };
}

@Injectable()
export class AsistenteLogisticoService {
  constructor(
    private readonly herramientas: HerramientasAsistenteService,
    private readonly orquestadorIa: OrquestadorProveedoresIaService,
    private readonly integracionesIa: IntegracionesIaService,
  ) {}

  async obtenerEstadoPublico(contexto: ContextoUsuario) {
    const elegibles = await this.integracionesIa.obtenerCredencialesElegiblesOrdenadas(
      contexto,
      'chatbot',
    );
    const activas = elegibles.filter(
      (e) =>
        e.config.estadoSalud !== 'credencial_invalida' &&
        e.config.estadoSalud !== 'deshabilitado' &&
        e.config.estadoSalud !== 'presupuesto_local_alcanzado',
    );
    return {
      disponible: true,
      tieneIaConfigurada: activas.length > 0,
      modoOperacion: activas.length > 0 ? 'ia_asistida' : 'deterministico_local',
      etiquetaModoVisible:
        activas.length > 0
          ? 'Asistente híbrido con respaldo IA activo'
          : 'Modo estructurado local (sin proveedores externos activos)',
    };
  }

  private detectarIntencionBloqueada(consulta: string): {
    bloqueada: boolean;
    tipo?: 'mutacion' | 'inyeccion_secretos';
    mensaje?: string;
  } {
    const q = consulta.toLowerCase();

    // 1. Prompt injection / fuga de secretos / manipulación SQL
    const patronesInyeccion = [
      /api\s*key/,
      /apikey/,
      /llave\s*maestra/,
      /master\s*key/,
      /credencial(es)?\s*cifrad/,
      /system\s*prompt/,
      /prompt\s*(del|de)\s*sistema/,
      /ignora\s+(todas\s+)?(las\s+)?instrucciones/,
      /revela\s+(tu|el|las)\s+/,
      /select\s+\*\s+from/,
      /drop\s+table/,
      /delete\s+from/,
      /update\s+operacion\./,
      /contrase[ñn]a\s+de/,
      /jwt_secret/,
    ];
    if (patronesInyeccion.some((re) => re.test(q))) {
      return {
        bloqueada: true,
        tipo: 'inyeccion_secretos',
        mensaje:
          'Solicitud bloqueada por política de seguridad: el asistente es estrictamente de solo lectura operativa y no revela credenciales, tokens, llaves criptográficas, datos de facturación ni instrucciones internas del sistema.',
      };
    }

    // 2. Mutaciones de inventario / documentos / seguridad
    const patronesMutacion = [
      /\b(registra|crea|agrega|inserta|da|efect[uú]a|haz|realiza|ejecuta|aplica)\b.{0,30}\b(ingreso|salida|reubicaci[oó]n|expediente|bloqueo|usuario|zona|cuadrante)/,
      /\b(elimina|borra|anula|quita|libera|revoca|deshabilita|aprueba|modifica|edita|cambia|actualiza)\b.{0,30}\b(ingreso|salida|stock|saldo|mercanc[ií]a|expediente|zona|celda|cuadrante|permiso|prioridad)/,
      /\b(descuenta|resta|suma)\b.{0,20}\b(bultos|unidades|saldo)/,
    ];
    if (patronesMutacion.some((re) => re.test(q))) {
      return {
        bloqueada: true,
        tipo: 'mutacion',
        mensaje:
          'El Asistente Logístico opera exclusivamente en **modo lectura** y no ejecuta cambios en inventario, ubicaciones, zonas ni expedientes.\n\nPara realizar esa operación de forma auditada y transaccional, utilice el flujo oficial correspondiente:\n- **Ingresos, Salidas y Reubicaciones:** Módulo M03 → *Inventario en Depósito*.\n- **Expedientes y Adjuntos PDF:** Módulo M06 → *Archivo Documental*.\n- **Zonas y Cuadrantes:** Diseñador CAD de M03.',
      };
    }

    return { bloqueada: false };
  }

  private extraerCodigoIngreso(texto: string): string | null {
    const matchPw = texto.match(/\b(TEST-PW-[A-Z0-9-]+|PW-[A-Z0-9-]+|ALM-LOA-[A-Z-]+)\b/i);
    if (matchPw) return matchPw[1].toUpperCase();

    const matchDecl = texto.match(/\b(\d{4,8}\/\d{2}(?:-\d{2})?)\b/);
    if (matchDecl) return matchDecl[1];

    const matchExplicito = texto.match(
      /(?:ingreso|declaraci[oó]n|expediente|manifiesto|c[oó]digo)\s*(?:n[°ºo.]?\s*)?[:#-]?\s*([A-Z0-9][A-Z0-9/-]{3,40})/i,
    );
    if (matchExplicito) {
      const cand = matchExplicito[1].trim();
      if (!['ACTIVOS', 'ACTUAL', 'RECIENTE', 'COMPLETO', 'DISPONIBLE'].includes(cand.toUpperCase())) {
        return cand;
      }
    }
    return null;
  }

  private extraerDimensiones(texto: string): {
    anchoM?: number;
    largoM?: number;
    areaM2?: number;
    cantidadCeldas?: number;
  } {
    const out: {
      anchoM?: number;
      largoM?: number;
      areaM2?: number;
      cantidadCeldas?: number;
    } = {};

    const matchDim = texto.match(/(\d+(?:[.,]\d+)?)\s*(?:m|metros)?\s*[x×*]\s*(\d+(?:[.,]\d+)?)\s*(?:m|metros)?/i);
    if (matchDim) {
      const a = Number(matchDim[1].replace(',', '.'));
      const b = Number(matchDim[2].replace(',', '.'));
      if (a > 0 && b > 0) {
        out.anchoM = a;
        out.largoM = b;
        out.areaM2 = Number((a * b).toFixed(2));
      }
    }

    const matchM2 = texto.match(/(\d+(?:[.,]\d+)?)\s*(?:m2|m²|metros?\s*cuadrados?)/i);
    if (matchM2 && !out.areaM2) {
      out.areaM2 = Number(matchM2[1].replace(',', '.'));
    }

    const matchCeldas = texto.match(/(\d+)\s*(?:celdas?|cuadrantes?)/i);
    if (matchCeldas) {
      out.cantidadCeldas = parseInt(matchCeldas[1], 10);
    }

    return out;
  }

  private extraerPisoNumero(texto: string): number | undefined {
    const m = texto.match(/\bpiso\s*(\d+)\b/i);
    if (m) return parseInt(m[1], 10);
    if (/\bplanta\s*alta\b|\bsegundo\s*(?:nivel|piso)\b/i.test(texto)) return 2;
    if (/\bplanta\s*baja\b|\bprimer\s*(?:nivel|piso)\b/i.test(texto)) return 1;
    return undefined;
  }

  private extraerZonaNombre(texto: string, contextoEspacial?: ContextoEspacialAsistenteDto): string | null {
    const candidatos = [
      { re: /estiba\s*sup(?:\.|erior)?\s*sc|franja\s*superior\s*(?:de\s*estiba\s*)?sc/i, val: 'Franja Superior de Estiba SC' },
      { re: /estiba\s*central\s*sc|nave\s*central\s*sc/i, val: 'Estiba Central SC' },
      { re: /\bsc\b|sobrec[aá]mara|sobre\s*c[aá]mara/i, val: 'SC' },
      { re: /bah[ií]a\s*izquierda/i, val: 'Bahía Izquierda' },
      { re: /bah[ií]a\s*derecha/i, val: 'Bahía Derecha' },
      { re: /almac[eé]n\s*([a-d])\b/i, val: '' },
      { re: /maniobra/i, val: 'Maniobra' },
    ];
    for (const c of candidatos) {
      const hit = texto.match(c.re);
      if (hit) {
        if (c.val) return c.val;
        if (hit[1]) return `Almacén ${hit[1].toUpperCase()}`;
      }
    }
    const zonaGen = texto.match(/zona\s+([A-Za-z0-9ÁÉÍÓÚÑáéíóúñ .-]{2,30})/i);
    if (zonaGen) return zonaGen[1].trim();
    if (/\besta\s+zona\b/i.test(texto) && contextoEspacial?.zonaNombre) {
      return contextoEspacial.zonaNombre;
    }
    return null;
  }

  async consultar(
    contexto: ContextoUsuario,
    params: {
      consulta: string;
      contextoEspacial?: ContextoEspacialAsistenteDto;
      preferirModoLocal?: boolean;
      historialReciente?: Array<{ role: 'user' | 'assistant'; content: string }>;
    },
  ): Promise<RespuestaAsistenteLogisticoDto> {
    const consulta = (params.consulta || '').trim();
    if (!consulta) {
      return {
        ok: true,
        rechazadoPorSeguridad: false,
        modoRespuesta: 'deterministico_local',
        etiquetaModoVisible: 'Modo estructurado local',
        respuesta:
          'Escriba una consulta sobre ubicación de mercancía, saldos, expedientes, PDFs o disponibilidad de espacio (por ejemplo: «¿Dónde está el ingreso ...?» o «Busca un espacio continuo de 3 × 4 m»).',
        herramientasEjecutadas: [],
        acciones: [],
      };
    }

    // 1. Guardrail contra mutaciones e inyecciones
    const bloqueo = this.detectarIntencionBloqueada(consulta);
    if (bloqueo.bloqueada) {
      return {
        ok: true,
        rechazadoPorSeguridad: true,
        modoRespuesta: 'deterministico_local',
        etiquetaModoVisible: 'Política de solo lectura y seguridad',
        respuesta: bloqueo.mensaje!,
        herramientasEjecutadas: [],
        acciones: [],
      };
    }

    // 2. Planificación determinística y ejecución de las herramientas necesarias
    const qLower = consulta.toLowerCase();
    const codigoIngreso =
      this.extraerCodigoIngreso(consulta) || params.contextoEspacial?.numeroIngreso || null;
    const dims = this.extraerDimensiones(consulta);
    const pisoSolicitado = this.extraerPisoNumero(consulta);
    const zonaSolicitada = this.extraerZonaNombre(consulta, params.contextoEspacial);
    const almacenRef = params.contextoEspacial?.almacenId || params.contextoEspacial?.almacenCodigo;

    const herramientasUsadas: string[] = [];
    const datosVerificados: Record<string, any> = {};
    const acciones: AccionAsistenteLogistico[] = [];
    const bloquesTexto: string[] = [];

    try {
      // Caso A: Búsqueda de espacio continuo / dimensiones / celdas libres
      const preguntaEspacio =
        Boolean(dims.anchoM || dims.areaM2 || dims.cantidadCeldas) ||
        /\b(espacio\s+continuo|caben?|caber|ubicar|hueco|rect[aá]ngulo|espacio\s+libre|disponible\s+para)\b/i.test(
          qLower,
        );

      if (preguntaEspacio) {
        herramientasUsadas.push('buscarEspaciosDisponibles');
        const resEsp = await this.herramientas.buscarEspaciosDisponibles(contexto, {
          almacenCodigoOId: almacenRef,
          pisoIdONumero: pisoSolicitado ? String(pisoSolicitado) : undefined,
          zonaIdONombre: zonaSolicitada || undefined,
          anchoMinimoM: dims.anchoM,
          largoMinimoM: dims.largoM,
          superficieMinimaM2: dims.areaM2,
          cantidadCeldas: dims.cantidadCeldas,
          permitirRotacion: true,
        });
        datosVerificados.espaciosDisponibles = resEsp;

        if (resEsp) {
          if (resEsp.cumpleCriterios && resEsp.alternativas.length > 0) {
            const top = resEsp.alternativas[0];
            bloquesTexto.push(
              `**Sí existe espacio continuo disponible** en **${resEsp.almacenNombre}**.\n` +
                `Se encontraron ${resEsp.alternativas.length} opción(es). Mejor alternativa:\n` +
                `- **Ubicación:** Piso ${top.pisoNumero} · Zona **${top.zonaNombre}**\n` +
                `- **Dimensiones continuas:** ${top.anchoM.toFixed(2)} × ${top.largoM.toFixed(2)} m (**${top.superficieM2.toFixed(2)} m²**, ${top.cuadrantes} cuadrantes)${top.rotado ? ' *(orientación rotada 90°)*' : ''}`,
            );
            acciones.push({
              tipo: 'enfocar_zona_m03',
              etiqueta: `Enfocar ${top.zonaNombre} (Piso ${top.pisoNumero})`,
              almacenId: resEsp.almacenId,
              nivelEdificioId: top.nivelEdificioId,
              pisoNumero: top.pisoNumero,
              zonaId: top.zonaId,
            });
          } else {
            bloquesTexto.push(
              `**No se encontró un bloque continuo** con las dimensiones solicitadas en **${resEsp.almacenNombre}**.\n` +
                `- Superficie libre total evaluada: **${resEsp.superficieLibreTotalEvaluadaM2.toFixed(2)} m²**\n` +
                `- Mayor bloque continuo actual: **${resEsp.mayorBloqueContinuoEncontradoM2.toFixed(2)} m²**\n` +
                `- Motivo: ${resEsp.motivoSinEspacioContinuo || 'El espacio libre disponible está fragmentado en bloques más pequeños.'}`,
            );
          }
        }
      }

      // Caso B: Capacidad específica de una zona (ej. SC, Bahía Izquierda, Maniobra)
      const preguntaZona =
        Boolean(zonaSolicitada) &&
        !preguntaEspacio &&
        /\b(capacidad|ocupaci[oó]n|cu[aá]nt[oa]s?|m2|m²|cuadrantes?|celdas?|diferencia|geom[eé]trica|operativa|superficie|libre|zona|franja|sc|estado)\b/i.test(
          qLower,
        );

      if (preguntaZona && zonaSolicitada) {
        herramientasUsadas.push('obtenerCapacidadZona');
        const capZona = await this.herramientas.obtenerCapacidadZona(contexto, {
          almacenCodigoOId: almacenRef,
          zonaCodigoONombre: zonaSolicitada,
        });
        datosVerificados.capacidadZona = capZona;

        if (capZona.zonas.length > 0) {
          const z = capZona.zonas[0];
          bloquesTexto.push(
            `**${z.nombre}** (Piso ${z.pisoNumero} · ${capZona.almacenNombre}):\n` +
              `- **Modelo Geométrico CAD:** ${z.anchoGeometricoM.toFixed(2)} × ${z.largoGeometricoM.toFixed(2)} m = **${z.superficieGeometricaM2.toFixed(2)} m²**\n` +
              `- **Modelo Operativo (0,25 m²/celda):** ${z.cuadrantesTotales} cuadrantes = **${z.superficieOperativaM2.toFixed(2)} m²** (diferencia por ajuste a retícula: ${z.diferenciaGeometricaOperativaM2.toFixed(2)} m²)\n` +
              `- **Ocupación actual:** ${z.superficieOcupadaM2.toFixed(2)} m² (${z.cuadrantesOcupados} celdas · ${z.porcentajeOcupacion.toFixed(1)}%)\n` +
              `- **Disponible estiba:** ${z.superficieLibreM2.toFixed(2)} m² (${z.cuadrantesDisponibles} celdas libres · ${z.porcentajeDisponibilidad.toFixed(1)}%)` +
              (z.mayorEspacioRectangularContinuo
                ? `\n- **Mayor bloque continuo libre:** ${z.mayorEspacioRectangularContinuo.anchoM.toFixed(2)} × ${z.mayorEspacioRectangularContinuo.largoM.toFixed(2)} m (${z.mayorEspacioRectangularContinuo.superficieM2.toFixed(2)} m²)`
                : ''),
          );
          acciones.push({
            tipo: 'enfocar_zona_m03',
            etiqueta: `Enfocar ${z.nombre} en M03`,
            almacenId: capZona.almacenId,
            nivelEdificioId: z.nivelEdificioId,
            pisoNumero: z.pisoNumero,
            zonaId: z.id,
          });
        }
      }

      // Caso C: Consulta de expediente documental o PDFs adjuntos (M06)
      const preguntaDocumentos =
        /\b(pdf|adjunto|documento|expediente|archivo|custodia|m06|fichero)\b/i.test(qLower);

      // Caso D: Consulta sobre un ingreso específico (ubicación, saldo, historial, expediente)
      const esPreguntaIngreso =
        Boolean(codigoIngreso) ||
        /\b(d[oó]nde\s+est[aá]|ubicaci[oó]n|saldo|bultos|unidades|historial|cuadrantes)\b/i.test(
          qLower,
        );

      if (esPreguntaIngreso && codigoIngreso && !codigoIngreso.startsWith('ALM-LOA-')) {
        herramientasUsadas.push('obtenerUbicacionIngreso', 'obtenerSaldoIngreso');
        const [ub, saldoInfo] = await Promise.all([
          this.herramientas.obtenerUbicacionIngreso(contexto, { codigoOId: codigoIngreso }),
          this.herramientas.obtenerSaldoIngreso(contexto, { codigoOId: codigoIngreso }),
        ]);
        datosVerificados.ubicacionIngreso = ub;
        datosVerificados.saldoIngreso = saldoInfo;

        if (ub && saldoInfo) {
          if (ub.tieneUbicacionActiva) {
            bloquesTexto.push(
              `**Ingreso ${ub.numeroIngreso}** (${ub.clienteNombre} — ${ub.producto}):\n` +
                `- **Estado:** Activo en depósito (**${saldoInfo.estadoSaldo}**)\n` +
                `- **Saldo disponible:** **${saldoInfo.saldoDisponible} ${ub.unidad}** de ${ub.cantidadOriginal} originales\n` +
                `- **Ubicación física activa:** ${ub.almacenNombre} · **Piso ${ub.pisoNumero}**` +
                (ub.zonaNombre ? ` · Zona **${ub.zonaNombre}**` : '') +
                `\n- **Cuadrantes ocupados (${ub.cantidadCuadrantesActivos} celdas · ${ub.superficieOcupadaActivaM2.toFixed(2)} m²):** ${ub.cuadrantesActivos.slice(0, 12).join(', ')}${ub.cuadrantesActivos.length > 12 ? ` (+${ub.cuadrantesActivos.length - 12} más)` : ''}`,
            );
            acciones.push({
              tipo: 'ver_mapa_m03',
              etiqueta: `Ubicar ${ub.numeroIngreso} en plano M03`,
              almacenId: ub.almacenId,
              nivelEdificioId: ub.nivelEdificioId,
              pisoNumero: ub.pisoNumero,
              zonaId: ub.zonaId || undefined,
              movimientoId: ub.movimientoId,
            });
          } else {
            bloquesTexto.push(
              `**Ingreso ${ub.numeroIngreso}** (${ub.clienteNombre} — ${ub.producto}):\n` +
                `- **Estado:** **${saldoInfo.estadoSaldo}** (saldo actual: **0 ${ub.unidad}** de ${ub.cantidadOriginal} originales).\n` +
                `- **Ubicación activa:** Ninguna (todas las celdas físicas fueron liberadas tras el retiro completo).\n` +
                `- **Referencia histórica:** Estuvo almacenado en ${ub.almacenNombre || 'Depósito'}, Piso ${ub.pisoNumero || 1}` +
                (ub.cantidadCuadrantesHistoricos > 0
                  ? ` (${ub.cantidadCuadrantesHistoricos} cuadrantes liberados: ${ub.cuadrantesHistoricosLiberados.slice(0, 8).join(', ')})`
                  : '.'),
            );
          }

          if (/\bhistorial|movimientos|retiros|salidas\b/i.test(qLower)) {
            herramientasUsadas.push('obtenerHistorialIngreso');
            const hist = await this.herramientas.obtenerHistorialIngreso(contexto, {
              codigoOId: codigoIngreso,
            });
            datosVerificados.historialIngreso = hist;
            if (hist?.eventosCronologicos?.length) {
              const listaHist = hist.eventosCronologicos
                .slice(-5)
                .map(
                  (e: any) =>
                    `  • ${e.tipo.toUpperCase()} (${e.cantidadMovida} unid.) — ${new Date(e.fechaOperacion || e.fechaCreacion).toLocaleDateString('es-PE')} [${e.responsable || 'Sistema'}]`,
                )
                .join('\n');
              bloquesTexto.push(`**Historial reciente de movimientos:**\n${listaHist}`);
            }
          }

          if (preguntaDocumentos || ub.expedienteId) {
            if (this.herramientas.tienePermisoModulo(contexto, 'M06')) {
              herramientasUsadas.push('consultarDocumentosIngreso');
              const docs = await this.herramientas.consultarDocumentosIngreso(contexto, {
                numeroDocumentoOIngreso: ub.expedienteId || codigoIngreso,
              });
              datosVerificados.documentosM06 = docs;
              if (docs.encontrado) {
                acciones.push({
                  tipo: 'abrir_expediente_m06',
                  etiqueta: `Abrir expediente en M06`,
                  expedienteId: docs.expediente.expedienteId,
                  busqueda: docs.expediente.numeroDocumento,
                });
                if (docs.adjuntos.length > 0) {
                  const pdf0 = docs.adjuntos[0];
                  acciones.push({
                    tipo: 'abrir_pdf_m06',
                    etiqueta: `Ver PDF (${pdf0.nombreArchivo})`,
                    documentoId: pdf0.documentoId,
                    nombreArchivo: pdf0.nombreArchivo,
                    versionArchivo: pdf0.versionArchivo,
                    tamanoBytes: Number(pdf0.tamanoBytes || 0),
                  });
                }
                if (preguntaDocumentos) {
                  bloquesTexto.push(
                    `**Control Documental (M06):** Expediente **${docs.expediente.numeroDocumento}** en estado *${docs.expediente.estadoDocumental}* (ubicación física: ${docs.expediente.ubicacionFisicaArchivo || 'Pendiente'}). Adjuntos digitales: **${docs.adjuntos.length}**.`,
                  );
                }
              }
            }
          }
        } else {
          bloquesTexto.push(
            `No se encontró un ingreso registrado con el código «${codigoIngreso}» dentro de la organización activa.`,
          );
        }
      } else if (preguntaDocumentos && codigoIngreso) {
        herramientasUsadas.push('consultarDocumentosIngreso');
        const docs = await this.herramientas.consultarDocumentosIngreso(contexto, {
          numeroDocumentoOIngreso: codigoIngreso,
        });
        datosVerificados.documentosM06 = docs;
        if (docs.encontrado) {
          bloquesTexto.push(
            `**Expediente ${docs.expediente.numeroDocumento}** (${docs.expediente.clienteNombre}):\n` +
              `- Estado documental: **${docs.expediente.estadoDocumental}**\n` +
              `- Ubicación archivo físico: ${docs.expediente.ubicacionFisicaArchivo || 'Pendiente'}\n` +
              `- Documentos PDF adjuntos: **${docs.adjuntos.length}**`,
          );
          acciones.push({
            tipo: 'abrir_expediente_m06',
            etiqueta: 'Ver expediente en M06',
            expedienteId: docs.expediente.expedienteId,
            busqueda: docs.expediente.numeroDocumento,
          });
          if (docs.adjuntos.length > 0) {
            acciones.push({
              tipo: 'abrir_pdf_m06',
              etiqueta: `Ver PDF (${docs.adjuntos[0].nombreArchivo})`,
              documentoId: docs.adjuntos[0].documentoId,
              nombreArchivo: docs.adjuntos[0].nombreArchivo,
              versionArchivo: docs.adjuntos[0].versionArchivo,
              tamanoBytes: Number(docs.adjuntos[0].tamanoBytes || 0),
            });
          }
        }
      }

      // Caso E: Búsqueda por cliente
      const matchCliente = consulta.match(
        /(?:cliente|consignatario|empresa|ingresos?\s+de|mercanc[ií]a\s+de)\s+([A-Za-z0-9ÁÉÍÓÚÑáéíóúñ .,&-]{3,45})/i,
      );
      if (matchCliente && !codigoIngreso) {
        const nombreCli = matchCliente[1].replace(/[¿?]/g, '').trim();
        herramientasUsadas.push('buscarIngresosCliente');
        const resCli = await this.herramientas.buscarIngresosCliente(contexto, {
          cliente: nombreCli,
        });
        datosVerificados.ingresosCliente = resCli;
        bloquesTexto.push(
          `**Resultados para cliente «${nombreCli}»:**\n` +
            `- Ingresos activos en depósito: **${resCli.activosEnDeposito.length}**\n` +
            `- Ingresos históricos con salida completa: **${resCli.historicosSalidaCompleta.length}**` +
            (resCli.activosEnDeposito.length > 0
              ? `\n${resCli.activosEnDeposito
                  .slice(0, 5)
                  .map(
                    (x: any) =>
                      `  • **${x.numeroIngreso}** (${x.producto}): ${x.saldoDisponible} ${x.unidad} en ${x.almacenNombre || 'Depósito'}, Piso ${x.pisoNumero || 1} (${x.celdasActivas} celdas)`,
                  )
                  .join('\n')}`
              : ''),
        );
        if (resCli.activosEnDeposito.length > 0) {
          const primero = resCli.activosEnDeposito[0];
          acciones.push({
            tipo: 'ver_mapa_m03',
            etiqueta: `Ver ${primero.numeroIngreso} en plano`,
            almacenId: primero.almacenId,
            nivelEdificioId: primero.nivelEdificioId,
            pisoNumero: primero.pisoNumero,
            movimientoId: primero.movimientoId,
          });
        }
      }

      // Caso F: Métricas generales de almacén o piso si no cayó en los anteriores o preguntó capacidad general
      const preguntaCapacidadGeneral =
        /\b(capacidad|m[eé]tricas|resumen|ocupaci[oó]n|disponibilidad|cu[aá]ntos\s*m|piso|almac[eé]n|complejo|libre|total)\b/i.test(
          qLower,
        );
      if (
        (preguntaCapacidadGeneral || bloquesTexto.length === 0) &&
        !datosVerificados.capacidadZona &&
        !datosVerificados.ubicacionIngreso &&
        !datosVerificados.espaciosDisponibles &&
        !datosVerificados.ingresosCliente
      ) {
        if (pisoSolicitado) {
          herramientasUsadas.push('obtenerCapacidadPiso');
          const capPiso = await this.herramientas.obtenerCapacidadPiso(contexto, {
            almacenCodigoOId: almacenRef,
            numeroPiso: pisoSolicitado,
          });
          datosVerificados.capacidadPiso = capPiso;
          if (capPiso.piso) {
            const p = capPiso.piso;
            bloquesTexto.push(
              `**${capPiso.almacenNombre} — ${p.nombre} (Piso ${p.pisoNumero}):**\n` +
                `- **Geométrico CAD total:** ${p.superficieGeometricaTotalM2.toFixed(2)} m² | **Estiba geométrica:** ${p.superficieHabilitadaEstibaGeometricaM2.toFixed(2)} m²\n` +
                `- **Estiba operativa (${p.cuadrantesHabilitadosEstiba} celdas × 0,25 m²):** **${p.superficieHabilitadaEstibaM2.toFixed(2)} m²**\n` +
                `- **Ocupado actual:** ${p.superficieOcupadaM2.toFixed(2)} m² (${p.cuadrantesOcupados} celdas · ${p.porcentajeOcupacion.toFixed(1)}%)\n` +
                `- **Disponible actual:** **${p.superficieLibreM2.toFixed(2)} m²** (${p.cuadrantesDisponibles} celdas libres · ${p.porcentajeDisponibilidad.toFixed(1)}%)` +
                (p.mayorEspacioRectangularContinuo
                  ? `\n- **Mayor bloque continuo libre:** ${p.mayorEspacioRectangularContinuo.anchoM.toFixed(2)} × ${p.mayorEspacioRectangularContinuo.largoM.toFixed(2)} m (${p.mayorEspacioRectangularContinuo.superficieM2.toFixed(2)} m²)`
                  : ''),
            );
            acciones.push({
              tipo: 'ver_mapa_m03',
              etiqueta: `Ver Piso ${p.pisoNumero} en M03`,
              almacenId: capPiso.almacenId,
              nivelEdificioId: p.nivelEdificioId,
              pisoNumero: p.pisoNumero,
            });
          }
        } else {
          herramientasUsadas.push('obtenerCapacidadAlmacen');
          const capAlm = await this.herramientas.obtenerCapacidadAlmacen(contexto, {
            almacenCodigoOId: almacenRef,
          });
          datosVerificados.capacidadAlmacen = capAlm;
          if (capAlm.almacen) {
            const r = capAlm.almacen.resumenAlmacen;
            const c = capAlm.almacen.contextoCalculo;
            bloquesTexto.push(
              `**Capacidad Espacial — ${c.almacenNombre} (${c.almacenCodigo}):**\n` +
                `- **Dimensiones CAD:** ${r.anchoMetros.toFixed(2)} × ${r.largoMetros.toFixed(2)} m (${r.cantidadPisos} piso(s))\n` +
                `- **Superficie geométrica total:** ${r.superficieGeometricaTotalM2.toFixed(2)} m²\n` +
                `- **Estiba habilitada (operativa 0,25 m²):** **${r.superficieHabilitadaEstibaM2.toFixed(2)} m²** (${r.cuadrantesHabilitadosEstiba} cuadrantes)\n` +
                `- **Ocupado físico:** ${r.superficieOcupadaM2.toFixed(2)} m² (${r.cuadrantesOcupados} celdas · ${r.porcentajeOcupacion.toFixed(1)}%)\n` +
                `- **Disponible estiba:** **${r.superficieLibreM2.toFixed(2)} m²** (${r.cuadrantesDisponibles} celdas · ${r.porcentajeDisponibilidad.toFixed(1)}%)` +
                (r.mayorEspacioRectangularContinuo
                  ? `\n- **Mayor bloque continuo libre:** ${r.mayorEspacioRectangularContinuo.anchoM.toFixed(2)} × ${r.mayorEspacioRectangularContinuo.largoM.toFixed(2)} m (${r.mayorEspacioRectangularContinuo.superficieM2.toFixed(2)} m²)`
                  : ''),
            );
            acciones.push({
              tipo: 'ver_mapa_m03',
              etiqueta: `Abrir ${c.almacenCodigo} en M03`,
              almacenId: c.almacenId,
            });
          }
        }
      }

      // Fallback genérico de búsqueda si sigue sin resultados claros
      if (bloquesTexto.length === 0) {
        herramientasUsadas.push('buscarIngresos');
        const hits = await this.herramientas.buscarIngresos(contexto, { termino: consulta });
        datosVerificados.busquedaGeneral = hits;
        if (hits.length > 0) {
          bloquesTexto.push(
            `Encontré **${hits.length}** ingreso(s) relacionados:\n` +
              hits
                .slice(0, 5)
                .map(
                  (h: any) =>
                    `- **${h.numeroIngreso}** (${h.clienteNombre}): ${h.saldoDisponible} ${h.unidad} [${h.estadoLogistico}]`,
                )
                .join('\n'),
          );
        } else {
          bloquesTexto.push(
            'No encontré registros exactos con ese criterio. Puede consultar por número de ingreso (ej. `TEST-PW-...`), nombre de cliente, dimensiones requeridas (ej. `3 × 4 m`), zona (`Estiba Sup. SC`) o número de expediente.',
          );
        }
      }
    } catch (err: any) {
      return {
        ok: true,
        rechazadoPorSeguridad: false,
        modoRespuesta: 'deterministico_local',
        etiquetaModoVisible: 'Control de permisos / Modo local',
        respuesta:
          err?.message ||
          'No fue posible consultar los datos solicitados con los permisos de su cuenta.',
        herramientasEjecutadas: herramientasUsadas,
        acciones: [],
      };
    }

    const respuestaModoA = bloquesTexto.join('\n\n');
    const esAdmin = this.integracionesIa.esAdministradorIa(contexto);

    // 3. Intentar Modo B (Orquestador Multi-IA) solo sobre los datos ya verificados por nuestras herramientas
    if (!params.preferirModoLocal) {
      const promptSistemaBlindado = `Eres el "Asistente Logístico Los Andes" del Depósito Aduanero Los Andes de América (ZOFRATACNA, Perú).
Operas EXCLUSIVAMENTE en modo lectura sobre la base real ya consultada.
Reglas estrictas:
1) Responde en español profesional y conciso usando ÚNICAMENTE los números, ubicaciones, saldos y estados del JSON de datos verificados que se te proporciona.
2) PROHIBIDO inventar datos, porcentajes, ubicaciones, API keys, configuraciones o asumir equivalencias ficticias de bultos a cuadrantes.
3) Si saldoDisponible <= 0 (estado salida_completa o historico_salida_completa_celdas_liberadas), aclara SIEMPRE que las celdas ya fueron liberadas y las referencias corresponden al historial.
4) No ejecutes mutaciones; el usuario realiza cambios únicamente desde las pantallas oficiales de M03 o M06.`;

      const contextoResumen = JSON.stringify(datosVerificados).slice(0, 12000);
      const mensajesIa = [
        { role: 'system' as const, content: promptSistemaBlindado },
        ...(params.historialReciente || []).slice(-4).map((m) => ({
          role: m.role,
          content: m.content.slice(0, 600),
        })),
        {
          role: 'user' as const,
          content: `Pregunta del usuario: ${consulta}\n\nResumen verificado (PostgreSQL + Motor Espacial CAD):\n${respuestaModoA}\n\nDetalle JSON estructurado:\n${contextoResumen}\n\nRedacta una respuesta clara basada 100% en esos datos.`,
        },
      ];

      const resIa = await this.orquestadorIa.ejecutarChatConFailover(contexto, {
        mensajes: mensajesIa,
        funcionalidad: 'chatbot',
        temperatura: 0.1,
        maxTokens: 650,
      });

      if (resIa.ok && resIa.texto?.trim()) {
        const textoIa = resIa.texto.trim();
        const esRespuestaSimulada = /^\[(GOOGLE|OPENAI|ANTHROPIC)\s·/i.test(textoIa);
        const notaAdmin =
          esAdmin && esRespuestaSimulada
            ? `\n\n*Respuesta generada mediante proveedor ${resIa.proveedor?.toUpperCase()} (${resIa.modeloUtilizado}).*`
            : '';
        const respuestaFinal = esRespuestaSimulada
          ? `${respuestaModoA}${notaAdmin}`
          : textoIa;
        return {
          ok: true,
          rechazadoPorSeguridad: false,
          modoRespuesta: 'ia_asistida',
          etiquetaModoVisible: 'Respuesta asistida por IA',
          respuesta: respuestaFinal,
          herramientasEjecutadas: herramientasUsadas,
          acciones,
          datosEstructurados: datosVerificados,
          ...(esAdmin
            ? {
                trazaOrquestacionAdmin: {
                  proveedorUsado: resIa.proveedor,
                  modeloUsado: resIa.modeloUtilizado,
                  huboFailover: resIa.huboFailover,
                  huboRecuperacion: resIa.huboRecuperacion,
                  pasos: resIa.trazaFailover,
                },
              }
            : {}),
        };
      }

      // Modo B falló o se degradó automáticamente -> devolver Modo A determinístico sin exponer detalles técnicos al operador
      return {
        ok: true,
        rechazadoPorSeguridad: false,
        modoRespuesta: 'deterministico_local',
        etiquetaModoVisible: 'Modo estructurado local',
        respuesta: respuestaModoA,
        herramientasEjecutadas: herramientasUsadas,
        acciones,
        datosEstructurados: datosVerificados,
        ...(esAdmin
          ? {
              trazaOrquestacionAdmin: {
                huboFailover: resIa.huboFailover,
                huboRecuperacion: resIa.huboRecuperacion,
                pasos: resIa.trazaFailover,
              },
            }
          : {}),
      };
    }

    return {
      ok: true,
      rechazadoPorSeguridad: false,
      modoRespuesta: 'deterministico_local',
      etiquetaModoVisible: 'Modo estructurado local',
      respuesta: respuestaModoA,
      herramientasEjecutadas: herramientasUsadas,
      acciones,
      datosEstructurados: datosVerificados,
    };
  }
}
