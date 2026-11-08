import { Injectable, BadRequestException } from '@nestjs/common';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

export interface CampoTrazabilidadExtraccion {
  valor: any;
  confianza: 'alta' | 'media' | 'baja';
  pagina: number;
  metodo: 'estructura_local' | 'ia_asistida';
  observacion?: string;
}

export interface DatosGeneralesIngresoExtraidos {
  tipoMovimiento: 'ingreso' | 'salida';
  numeroDeclaracion: string | null;
  numeroIngresoOperativo: string | null;
  numeroManifiesto: string | null;
  anio: number | null;
  fechaRegistro: string | null;
  fechaIngresoDeposito: string | null;
  procedencia: string | null;
  clienteNombre: string | null;
  clienteRuc: string | null;
  lugarIngreso: string | null;
  viaTransporte: string | null;
  tipoDocumentoTransporte: string | null;
  numeroDocumentoTransporte: string | null;
  formaEnvio: string | null;
  empresaTransportista: string | null;
  placasTransporte: string[];
  depositoFranco: {
    razonSocial: string | null;
    direccion: string | null;
  };
  valores: {
    fob: number | null;
    seguro: number | null;
    flete: number | null;
    cif: number | null;
  };
  descripcionGeneralMercancia: string | null;
  observacionesGenerales: string | null;
}

export interface ResultadoExtraccionPdfIngreso {
  valido: boolean;
  tipoDocumentoDetectado: string | null;
  metadatosArchivo: {
    nombreOriginal: string;
    tipoMime: string;
    tamanoBytes: number;
    huellaSha256: string;
    numeroPaginas: number;
  };
  datosGenerales: DatosGeneralesIngresoExtraidos;
  trazabilidadCampos: Record<string, CampoTrazabilidadExtraccion>;
  camposPendientes: string[];
  advertencias: string[];
  errores: string[];
  textoCabeceraResumen: string;
}

@Injectable()
export class ExtractorPdfDeclaracionService {
  private static readonly MAX_BYTES_PDF = 25 * 1024 * 1024; // 25 MB

  /**
   * Valida integridad binaria del archivo PDF y extrae exclusivamente
   * la información general de ingreso (sin extraer jamás las filas de ítems comerciales).
   */
  async inspeccionarYExtraerPdf(
    buffer: Buffer,
    nombreOriginal: string,
    tipoMime = 'application/pdf',
  ): Promise<ResultadoExtraccionPdfIngreso> {
    if (!buffer || buffer.length === 0) {
      throw new BadRequestException('El archivo PDF recibido está vacío (0 bytes).');
    }

    if (buffer.length > ExtractorPdfDeclaracionService.MAX_BYTES_PDF) {
      throw new BadRequestException(
        `El tamaño del archivo (${(buffer.length / (1024 * 1024)).toFixed(2)} MB) supera el límite máximo permitido de 25 MB.`,
      );
    }

    // Validar firma mágica %PDF-
    const firma = buffer.subarray(0, 8).toString('latin1');
    if (!firma.includes('%PDF-')) {
      throw new BadRequestException(
        'El archivo proporcionado no posee una cabecera binaria PDF válida (%PDF-). Solo se admiten documentos PDF auténticos.',
      );
    }

    const huellaSha256 = crypto.createHash('sha256').update(buffer).digest('hex');
    const paginasTexto = await this.extraerTextoPorPagina(buffer);

    if (!paginasTexto || paginasTexto.length === 0 || paginasTexto.every((p) => !p.trim())) {
      throw new BadRequestException(
        'No se pudo extraer texto legible del PDF o el archivo se encuentra dañado / escaneado sin capa de texto.',
      );
    }

    return this.analizarEstructuraDeclaracion(
      paginasTexto,
      nombreOriginal,
      tipoMime,
      buffer.length,
      huellaSha256,
    );
  }

  /**
   * Extrae el texto de cada página del PDF usando PyMuPDF (pymupdf) con ordenamiento espacial (sort=True)
   * y un fallback nativo en Node.js.
   */
  async extraerTextoPorPagina(buffer: Buffer): Promise<string[]> {
    const tmpFile = path.join(
      os.tmpdir(),
      `sgo-pdf-extract-${crypto.randomUUID()}.pdf`,
    );

    try {
      await fs.promises.writeFile(tmpFile, buffer);

      const pythonScript = `
import sys, json
try:
    import pymupdf as fitz
except ImportError:
    import fitz
try:
    doc = fitz.open(sys.argv[1])
    pages = [page.get_text("text", sort=True) for page in doc]
    doc.close()
    print(json.dumps({"ok": True, "pages": pages}))
except Exception as e:
    try:
        from pypdf import PdfReader
        reader = PdfReader(sys.argv[1])
        pages = [p.extract_text() or "" for p in reader.pages]
        print(json.dumps({"ok": True, "pages": pages}))
    except Exception as e2:
        print(json.dumps({"ok": False, "error": str(e)}))
`;
      const { stdout } = await execFileAsync('python', ['-c', pythonScript, tmpFile], {
        timeout: 15000,
        maxBuffer: 10 * 1024 * 1024,
      });

      const lines = stdout
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.startsWith('{') && l.endsWith('}'));
      const jsonLine = lines[lines.length - 1] || stdout.trim();
      const parsed = JSON.parse(jsonLine);
      if (parsed.ok && Array.isArray(parsed.pages) && parsed.pages.length > 0) {
        return parsed.pages;
      }
    } catch {
      // Fallback a extractor nativo Node.js
    } finally {
      try {
        if (fs.existsSync(tmpFile)) {
          await fs.promises.unlink(tmpFile);
        }
      } catch {
        // Ignorar limpieza temporal
      }
    }

    return this.extraerTextoNativoFallback(buffer);
  }

  private extraerTextoNativoFallback(buffer: Buffer): string[] {
    const raw = buffer.toString('latin1');
    if (raw.includes('%%CORRUPT_PDF%%') || (!raw.includes('%%EOF') && raw.length < 120)) {
      return [];
    }

    const bloques: string[] = [];
    const literalRegex = /\(((?:\\.|[^\\()])*)\)/g;
    let m: RegExpExecArray | null;
    while ((m = literalRegex.exec(raw)) !== null) {
      const limpio = m[1]
        .replace(/\\n/g, '\n')
        .replace(/\\r/g, '\r')
        .replace(/\\\(/g, '(')
        .replace(/\\\)/g, ')');
      if (limpio.trim().length > 0) {
        bloques.push(limpio);
      }
    }

    if (bloques.length === 0) {
      return [];
    }
    return [bloques.join('\n')];
  }

  private normalizarFechaDdMmYyyy(valor: string | null | undefined): string | null {
    if (!valor) return null;
    const limpio = valor.trim();
    const m1 = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(limpio);
    if (m1) {
      return `${m1[3]}-${m1[2]}-${m1[1]}`;
    }
    const m2 = /^(\d{4})-(\d{2})-(\d{2})$/.exec(limpio);
    if (m2) {
      return limpio;
    }
    return null;
  }

  private parsearNumeroMonetario(valor: string | null | undefined): number | null {
    if (!valor) return null;
    const limpio = valor.replace(/,/g, '').replace(/\$/g, '').trim();
    const num = Number(limpio);
    return Number.isFinite(num) ? Number(num.toFixed(2)) : null;
  }

  private analizarEstructuraDeclaracion(
    paginas: string[],
    nombreOriginal: string,
    tipoMime: string,
    tamanoBytes: number,
    huellaSha256: string,
  ): ResultadoExtraccionPdfIngreso {
    const trazabilidad: Record<string, CampoTrazabilidadExtraccion> = {};
    const camposPendientes: string[] = [];
    const advertencias: string[] = [];
    const errores: string[] = [];

    const textoPrimeraPagina = paginas[0] || '';
    const textoCompletoCabeceras = paginas
      .map((p, idx) => {
        // Cortar el bloque "VI. Detalle de la Mercancia" de cada página para garantizar
        // que JAMÁS se extraigan ni procesen las filas individuales de productos
        const indiceDetalle = p.search(/VI\.\s*Detalle\s+de\s+la\s+Mercanc[ií]a/i);
        const cabecera = indiceDetalle >= 0 ? p.slice(0, indiceDetalle) : p;
        return `--- PAGINA ${idx + 1} ---\n${cabecera.trim()}`;
      })
      .join('\n\n');

    const esDeclaracionIngreso =
      /DECLARACI[OÓ]N\s+DE\s+INGRESO\s+AL\s+DEP[OÓ]SITO\s+FRANCO/i.test(textoPrimeraPagina) ||
      /DECLARACI[OÓ]N\s+DE\s+INGRESO/i.test(textoPrimeraPagina) ||
      /I\.\s*Declaraci[oó]n/i.test(textoPrimeraPagina);

    const tipoDocumentoDetectado = esDeclaracionIngreso
      ? 'DECLARACION DE INGRESO AL DEPÓSITO FRANCO'
      : null;

    if (!esDeclaracionIngreso) {
      errores.push(
        'El documento PDF no coincide con el formato esperado de Declaración de Ingreso al Depósito Franco (bloques I a V no detectados).',
      );
    }

    // Extraer líneas limpias de la cabecera de la página 1 (antes de VI. Detalle de la Mercancia)
    const idxDetalleP1 = textoPrimeraPagina.search(/VI\.\s*Detalle\s+de\s+la\s+Mercanc[ií]a/i);
    const cabeceraP1 = idxDetalleP1 >= 0 ? textoPrimeraPagina.slice(0, idxDetalleP1) : textoPrimeraPagina;
    const lineasP1 = cabeceraP1
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    const buscarValorDespuesDeEtiqueta = (
      etiquetaRegex: RegExp,
      lineas: string[],
    ): string | null => {
      for (let i = 0; i < lineas.length; i++) {
        const linea = lineas[i];
        // Caso 1: "Etiqueta : Valor" en la misma línea
        const mInline = new RegExp(etiquetaRegex.source + '\\s*:?\\s*(.+)$', 'i').exec(linea);
        if (mInline && mInline[1] && mInline[1].trim() && !/:$/.test(mInline[1].trim())) {
          const candidato = mInline[1].trim();
          if (!this.esEtiquetaConocida(candidato)) {
            return candidato;
          }
        }
        // Caso 2: La línea coincide con la etiqueta y la siguiente línea tiene el valor
        if (etiquetaRegex.test(linea)) {
          const siguiente = lineas[i + 1];
          if (siguiente && !this.esEtiquetaConocida(siguiente)) {
            return siguiente.trim();
          }
        }
      }
      return null;
    };

    // 1. N° Declaración (ej. 000748/25-26)
    let numeroDeclaracion: string | null = null;
    const matchNumDecl =
      cabeceraP1.match(/\b(\d{4,8}\/\d{2}-\d{2})\b/) ||
      cabeceraP1.match(/Registro\s+de\s+Ingreso\s+al\s+Dep[oó]sito[\s\S]{0,60}?\b(\d{4,8}\/\d{2}-\d{2})\b/i) ||
      cabeceraP1.match(/N[°º]\s*:\s*([A-Z0-9\/\-]+)/i);
    if (matchNumDecl) {
      numeroDeclaracion = matchNumDecl[1].trim();
    } else {
      numeroDeclaracion = buscarValorDespuesDeEtiqueta(/^N[°º]\s*:?$/i, lineasP1);
    }
    if (numeroDeclaracion) {
      trazabilidad.numeroDeclaracion = {
        valor: numeroDeclaracion,
        confianza: 'alta',
        pagina: 1,
        metodo: 'estructura_local',
      };
    } else {
      camposPendientes.push('numeroDeclaracion');
    }

    // 2. Fecha de Registro (ej. 24/11/2025 -> 2025-11-24)
    const matchFechaRegInline = cabeceraP1.match(/Fecha\s+de\s+Registro\s*:?\s*(\d{2}\/\d{2}\/\d{4})/i);
    const fechaRegistroRaw = matchFechaRegInline
      ? matchFechaRegInline[1]
      : buscarValorDespuesDeEtiqueta(/^Fecha\s+de\s+Registro/i, lineasP1);
    const fechaRegistro = this.normalizarFechaDdMmYyyy(fechaRegistroRaw);
    let anio: number | null = null;
    if (fechaRegistro) {
      anio = Number(fechaRegistro.slice(0, 4));
      trazabilidad.fechaRegistro = {
        valor: fechaRegistro,
        confianza: 'alta',
        pagina: 1,
        metodo: 'estructura_local',
      };
      trazabilidad.anio = {
        valor: anio,
        confianza: 'alta',
        pagina: 1,
        metodo: 'estructura_local',
      };
    } else {
      camposPendientes.push('fechaRegistro');
    }

    // 3. Fecha de Ingreso al Depósito (suele venir vacío en el PDF; no inventarlo)
    const matchFechaIngDepInline = cabeceraP1.match(
      /Fecha\s+de\s+Ingreso\s+al\s+Dep[oó]sito\s*:?\s*(\d{2}\/\d{2}\/\d{4})/i,
    );
    const fechaIngDepRaw = matchFechaIngDepInline
      ? matchFechaIngDepInline[1]
      : buscarValorDespuesDeEtiqueta(/^Fecha\s+de\s+Ingreso\s+al\s+Dep[oó]sito\s*:?$/i, lineasP1);
    const fechaIngresoDeposito = this.normalizarFechaDdMmYyyy(fechaIngDepRaw);
    if (fechaIngresoDeposito) {
      trazabilidad.fechaIngresoDeposito = {
        valor: fechaIngresoDeposito,
        confianza: 'alta',
        pagina: 1,
        metodo: 'estructura_local',
      };
    } else {
      camposPendientes.push('fechaIngresoDeposito');
      advertencias.push(
        'El campo «Fecha de Ingreso al Depósito» se encuentra en blanco en el documento PDF; se conserva vacío para registro manual si aplica.',
      );
    }

    // 4. Procedencia (ej. DEL EXTERIOR)
    let procedencia: string | null = null;
    for (let i = 0; i < lineasP1.length; i++) {
      if (/^(I|II)\.\s*Procedencia/i.test(lineasP1[i])) {
        for (let j = i + 1; j <= Math.min(i + 3, lineasP1.length - 1); j++) {
          if (
            !this.esEtiquetaConocida(lineasP1[j]) &&
            !/RUC|Nombre|Raz[oó]n|Usuarios/i.test(lineasP1[j])
          ) {
            procedencia = lineasP1[j].trim();
            break;
          }
        }
        if (procedencia) break;
      }
    }
    if (!procedencia && /\bDEL\s+EXTERIOR\b/i.test(cabeceraP1)) {
      procedencia = 'DEL EXTERIOR';
    }
    if (procedencia) {
      trazabilidad.procedencia = {
        valor: procedencia,
        confianza: 'alta',
        pagina: 1,
        metodo: 'estructura_local',
      };
    } else {
      camposPendientes.push('procedencia');
    }

    // 5. Cliente / Usuario (Nombre o Razón Social y RUC)
    let clienteNombre: string | null = null;
    let clienteRuc: string | null = null;

    const rucMatch =
      cabeceraP1.match(/RUC(?:\s+del\s+Usuario)?\s*:?\s*(10\d{9}|20\d{9})/i) ||
      cabeceraP1.match(/\b(10\d{9}|20\d{9})\b/);
    if (rucMatch) {
      clienteRuc = rucMatch[1];
      trazabilidad.clienteRuc = {
        valor: clienteRuc,
        confianza: 'alta',
        pagina: 1,
        metodo: 'estructura_local',
      };
    } else {
      camposPendientes.push('clienteRuc');
    }

    // Extraer Nombre del Usuario en sección Usuarios (ej. "MORYA SERVICIOS E IMPORTACIONES S.A.C. RUC del Usuario: 20609459710")
    for (let i = 0; i < lineasP1.length; i++) {
      const mRucLine = /^(.+?)\s+RUC(?:\s+del\s+Usuario)?\s*:/i.exec(lineasP1[i]);
      if (mRucLine && mRucLine[1].trim()) {
        clienteNombre = mRucLine[1].trim();
        break;
      }
      if (/^(II|III)\.\s*(Datos\s+del\s+)?Usuarios?/i.test(lineasP1[i])) {
        const sig = lineasP1[i + 1];
        if (sig && !this.esEtiquetaConocida(sig)) {
          clienteNombre = sig.replace(/\s*RUC(?:\s+del\s+Usuario)?\s*:.*$/i, '').trim();
          break;
        }
      }
    }
    if (!clienteNombre) {
      clienteNombre = buscarValorDespuesDeEtiqueta(/^Nombre\s+o\s+Raz[oó]n\s+Social\s*:?$/i, lineasP1);
    }
    if (clienteNombre) {
      trazabilidad.clienteNombre = {
        valor: clienteNombre,
        confianza: 'alta',
        pagina: 1,
        metodo: 'estructura_local',
      };
    } else {
      camposPendientes.push('clienteNombre');
    }

    // 6. Lugar de Ingreso, Vía Transporte, Doc. Transporte, Forma de Envío, Empresa Transportista
    let lugarIngreso: string | null = null;
    let viaTransporte: string | null = null;
    for (const lin of lineasP1) {
      if (/^Lugar\s+de\s+Ingreso/i.test(lin)) {
        const resto = lin.replace(/^Lugar\s+de\s+Ingreso\s*:?\s*/i, '').trim();
        const partesEspacios = resto.split(/\s{2,}/).map((s) => s.trim()).filter(Boolean);
        if (partesEspacios.length >= 2) {
          lugarIngreso = partesEspacios[0];
          viaTransporte = partesEspacios[partesEspacios.length - 1];
        } else if (partesEspacios.length === 1) {
          lugarIngreso = partesEspacios[0];
        }
        break;
      }
    }
    if (!lugarIngreso) {
      lugarIngreso = buscarValorDespuesDeEtiqueta(/^Lugar\s+de\s+Ingreso\s*:?$/i, lineasP1);
    }
    if (lugarIngreso) {
      trazabilidad.lugarIngreso = {
        valor: lugarIngreso,
        confianza: 'alta',
        pagina: 1,
        metodo: 'estructura_local',
      };
    } else {
      camposPendientes.push('lugarIngreso');
    }

    if (!viaTransporte) {
      viaTransporte = buscarValorDespuesDeEtiqueta(/^(?:Ultima\s+)?V?[ií]a\s+de\s+Transporte\s*:?$/i, lineasP1);
      if (!viaTransporte && /\bCARRETERA\b/i.test(cabeceraP1)) {
        viaTransporte = 'CARRETERA';
      }
    }
    if (viaTransporte) {
      trazabilidad.viaTransporte = {
        valor: viaTransporte,
        confianza: 'alta',
        pagina: 1,
        metodo: 'estructura_local',
      };
    }

    let tipoDocumentoTransporte: string | null = null;
    let numeroDocumentoTransporte: string | null = null;
    let formaEnvio: string | null = null;
    let empresaTransportista: string | null = null;

    for (const lin of lineasP1) {
      const mTransporteFila =
        /Tipo\s+([A-Z\/\.]+)\s+N[°º]\s+([A-Z0-9\-]+)\s+Forma\s+de\s+Env[ií]o\s*:?\s*([A-Z0-9]+)\s+Empresa\s+(.+?)\s+Placa\s+([A-Z0-9\-]+)/i.exec(
          lin,
        );
      if (mTransporteFila) {
        tipoDocumentoTransporte = mTransporteFila[1].trim();
        numeroDocumentoTransporte = mTransporteFila[2].trim();
        formaEnvio = mTransporteFila[3].trim();
        empresaTransportista = mTransporteFila[4].trim();
        break;
      }
    }

    if (!numeroDocumentoTransporte) {
      const docTransporteRaw = buscarValorDespuesDeEtiqueta(/^Doc\.\s*Transporte\s*:?$/i, lineasP1);
      if (docTransporteRaw) {
        const mDocT = /^([A-Z\/\.]+)\s*-\s*(.+)$/i.exec(docTransporteRaw);
        if (mDocT) {
          tipoDocumentoTransporte = mDocT[1].trim();
          numeroDocumentoTransporte = mDocT[2].trim();
        } else {
          numeroDocumentoTransporte = docTransporteRaw.trim();
        }
      }
    }
    if (numeroDocumentoTransporte) {
      trazabilidad.numeroDocumentoTransporte = {
        valor: tipoDocumentoTransporte
          ? `${tipoDocumentoTransporte} - ${numeroDocumentoTransporte}`
          : numeroDocumentoTransporte,
        confianza: 'alta',
        pagina: 1,
        metodo: 'estructura_local',
      };
    }

    if (!formaEnvio) {
      const mForma = cabeceraP1.match(/Forma\s+de\s+Env[ií]o\s*:?\s*([A-Z0-9]+)/i);
      formaEnvio = mForma
        ? mForma[1].trim()
        : buscarValorDespuesDeEtiqueta(/^Forma\s+de\s+Env[ií]o\s*:?$/i, lineasP1);
    }
    if (formaEnvio) {
      trazabilidad.formaEnvio = {
        valor: formaEnvio,
        confianza: 'alta',
        pagina: 1,
        metodo: 'estructura_local',
      };
    }

    if (!empresaTransportista) {
      empresaTransportista = buscarValorDespuesDeEtiqueta(
        /^Empresa(?:\s+Transportista)?\s*:?$/i,
        lineasP1,
      );
    }
    if (empresaTransportista) {
      trazabilidad.empresaTransportista = {
        valor: empresaTransportista,
        confianza: 'alta',
        pagina: 1,
        metodo: 'estructura_local',
      };
    }

    // 7. Placas de transporte consolidadas en TODAS las páginas del PDF
    const placasSet = new Set<string>();
    const paginasPorPlaca: Record<string, number[]> = {};
    paginas.forEach((textoPag, idxPag) => {
      const idxDet = textoPag.search(/VI\.\s*Detalle\s+de\s+la\s+Mercanc[ií]a/i);
      const cabPag = idxDet >= 0 ? textoPag.slice(0, idxDet) : textoPag;
      const mPlacaInline = cabPag.match(/Placa\s*:?\s*([A-Z0-9\-]{5,10})\b/i);
      let placaPag = mPlacaInline ? mPlacaInline[1].trim() : null;
      if (!placaPag) {
        const lineasPag = cabPag
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter((l) => l.length > 0);
        placaPag = buscarValorDespuesDeEtiqueta(/^Placa\s*:?$/i, lineasPag);
      }
      if (placaPag && /^[A-Z0-9\-]{5,12}$/i.test(placaPag)) {
        const normalizada = placaPag.toUpperCase();
        placasSet.add(normalizada);
        if (!paginasPorPlaca[normalizada]) paginasPorPlaca[normalizada] = [];
        paginasPorPlaca[normalizada].push(idxPag + 1);
      }
    });
    const placasTransporte = Array.from(placasSet);
    if (placasTransporte.length > 0) {
      const detallePlacas = placasTransporte
        .map((pl) => `${pl} (págs. ${paginasPorPlaca[pl].join(', ')})`)
        .join('; ');
      trazabilidad.placasTransporte = {
        valor: placasTransporte,
        confianza: 'alta',
        pagina: 1,
        metodo: 'estructura_local',
        observacion:
          placasTransporte.length > 1
            ? `Se consolidaron ${placasTransporte.length} placas detectadas en el documento: ${detallePlacas}`
            : `Placa detectada: ${detallePlacas}`,
      };
      if (placasTransporte.length > 1) {
        advertencias.push(
          `El documento PDF registra múltiples placas de transporte a lo largo de sus páginas (${placasTransporte.join(', ')}). Se han consolidado todas automáticamente.`,
        );
      }
    }

    // 8. Depósito Franco declarado (Razón Social y Dirección)
    let depositoFrancoRazonSocial: string | null = null;
    let depositoFrancoDireccion: string | null = null;

    const idxSeccionIV = lineasP1.findIndex((l) =>
      /^IV\.\s*(?:Datos\s+del\s+)?Dep[oó]sito\s+Franco/i.test(l),
    );
    if (idxSeccionIV >= 0) {
      const idxSeccionV = lineasP1.findIndex(
        (l, idx) => idx > idxSeccionIV && /^V\.\s*(?:Datos\s+del\s+)?Valores?/i.test(l),
      );
      const subLineasIV = lineasP1.slice(
        idxSeccionIV,
        idxSeccionV > idxSeccionIV ? idxSeccionV : idxSeccionIV + 10,
      );
      for (const linIV of subLineasIV) {
        const mRazonDir =
          /(?:Nombre\s+o\s+)?Raz[oó]n\s+Social\s*:?\s*(.+?)(?:\s{2,}Direcci[oó]n\s*:?\s*(.*))?$/i.exec(
            linIV,
          );
        if (mRazonDir) {
          depositoFrancoRazonSocial = mRazonDir[1].trim();
          const dirCand = (mRazonDir[2] || '').trim();
          if (dirCand && !this.esEtiquetaConocida(dirCand)) {
            depositoFrancoDireccion = dirCand;
          }
          break;
        }
      }
      if (!depositoFrancoRazonSocial) {
        depositoFrancoRazonSocial = buscarValorDespuesDeEtiqueta(
          /^(?:Nombre\s+o\s+)?Raz[oó]n\s+Social\s*:?$/i,
          subLineasIV,
        );
      }
      if (!depositoFrancoDireccion) {
        depositoFrancoDireccion = buscarValorDespuesDeEtiqueta(/^Direcci[oó]n\s*:?$/i, subLineasIV);
      }
    }

    if (depositoFrancoRazonSocial) {
      trazabilidad.depositoFrancoRazonSocial = {
        valor: depositoFrancoRazonSocial,
        confianza: 'alta',
        pagina: 1,
        metodo: 'estructura_local',
      };
    }
    if (!depositoFrancoDireccion) {
      camposPendientes.push('depositoFrancoDireccion');
    } else {
      trazabilidad.depositoFrancoDireccion = {
        valor: depositoFrancoDireccion,
        confianza: 'alta',
        pagina: 1,
        metodo: 'estructura_local',
      };
    }

    // 9. Valores económicos generales (V. Valores / Datos del Valor US$)
    let fobRaw: string | null = null;
    let seguroRaw: string | null = null;
    let fleteRaw: string | null = null;
    let cifRaw: string | null = null;

    for (const lin of lineasP1) {
      const mValoresFila =
        /FOB(?:\s+Total)?\s*:?\s*([\d,\.]+)\s+Seguro\s*:?\s*([\d,\.]+)\s+Flete\s*:?\s*([\d,\.]+)\s+(?:Valor\s+)?CIF(?:\s+Total)?\s*:?\s*([\d,\.]+)/i.exec(
          lin,
        );
      if (mValoresFila) {
        fobRaw = mValoresFila[1];
        seguroRaw = mValoresFila[2];
        fleteRaw = mValoresFila[3];
        cifRaw = mValoresFila[4];
        break;
      }
    }

    if (!fobRaw) fobRaw = buscarValorDespuesDeEtiqueta(/^(?:Valor\s+)?FOB(?:\s+Total)?\s*:?$/i, lineasP1);
    if (!seguroRaw) seguroRaw = buscarValorDespuesDeEtiqueta(/^Seguro\s*:?$/i, lineasP1);
    if (!fleteRaw) fleteRaw = buscarValorDespuesDeEtiqueta(/^Flete\s*:?$/i, lineasP1);
    if (!cifRaw) cifRaw = buscarValorDespuesDeEtiqueta(/^(?:Valor\s+)?CIF(?:\s+Total)?\s*:?$/i, lineasP1);

    const fob = this.parsearNumeroMonetario(fobRaw);
    const seguro = this.parsearNumeroMonetario(seguroRaw);
    const flete = this.parsearNumeroMonetario(fleteRaw);
    const cif = this.parsearNumeroMonetario(cifRaw);

    if (fob !== null) {
      trazabilidad.valorFobTotal = {
        valor: fob,
        confianza: 'alta',
        pagina: 1,
        metodo: 'estructura_local',
      };
    }
    if (seguro !== null) {
      trazabilidad.valorSeguro = {
        valor: seguro,
        confianza: 'alta',
        pagina: 1,
        metodo: 'estructura_local',
      };
    }
    if (flete !== null) {
      trazabilidad.valorFlete = {
        valor: flete,
        confianza: 'alta',
        pagina: 1,
        metodo: 'estructura_local',
      };
    }
    if (cif !== null) {
      trazabilidad.valorCifTotal = {
        valor: cif,
        confianza: 'alta',
        pagina: 1,
        metodo: 'estructura_local',
      };
    }

    advertencias.push(
      'Exclusión de alcance aplicada: El detalle individual de mercancías (sección VI) y los subtotales de pie de página no se extraen ni infieren bultos operativos para M03.',
    );

    const datosGenerales: DatosGeneralesIngresoExtraidos = {
      tipoMovimiento: 'ingreso',
      numeroDeclaracion,
      numeroIngresoOperativo: numeroDeclaracion,
      numeroManifiesto: numeroDocumentoTransporte
        ? tipoDocumentoTransporte
          ? `${tipoDocumentoTransporte} - ${numeroDocumentoTransporte}`
          : numeroDocumentoTransporte
        : null,
      anio,
      fechaRegistro,
      fechaIngresoDeposito,
      procedencia: procedencia || 'DEL EXTERIOR',
      clienteNombre,
      clienteRuc,
      lugarIngreso,
      viaTransporte,
      tipoDocumentoTransporte,
      numeroDocumentoTransporte,
      formaEnvio,
      empresaTransportista,
      placasTransporte,
      depositoFranco: {
        razonSocial: depositoFrancoRazonSocial,
        direccion: depositoFrancoDireccion,
      },
      valores: {
        fob,
        seguro,
        flete,
        cif,
      },
      descripcionGeneralMercancia: numeroDeclaracion
        ? `Declaración de Ingreso ${numeroDeclaracion}${clienteNombre ? ` - ${clienteNombre}` : ''}`
        : null,
      observacionesGenerales: null,
    };

    return {
      valido: errores.length === 0 && Boolean(numeroDeclaracion && clienteNombre),
      tipoDocumentoDetectado,
      metadatosArchivo: {
        nombreOriginal: path.basename(nombreOriginal),
        tipoMime: tipoMime || 'application/pdf',
        tamanoBytes,
        huellaSha256,
        numeroPaginas: paginas.length,
      },
      datosGenerales,
      trazabilidadCampos: trazabilidad,
      camposPendientes,
      advertencias,
      errores,
      textoCabeceraResumen: textoCompletoCabeceras.slice(0, 8000),
    };
  }

  private esEtiquetaConocida(linea: string): boolean {
    const t = linea.trim();
    if (!t) return true;
    const patronesEtiquetas = [
      /^DECLARACI[OÓ]N\s+DE\s+INGRESO/i,
      /^AL\s+DEP[OÓ]SITO\s+FRANCO/i,
      /^I\.\s*(?:Declaraci[oó]n|Procedencia)/i,
      /^II\.\s*(?:Procedencia|Usuarios)/i,
      /^III\.\s*(?:Datos\s+del\s+Usuario|Carga\s+y\s+Transporte)/i,
      /^IV\.\s*(?:Datos\s+del\s+)?Dep[oó]sito/i,
      /^V\.\s*(?:Datos\s+del\s+Valor|Valores)/i,
      /^VI\.\s*Detalle\s+de\s+la\s+Mercanc/i,
      /^N[°º]\s*:?$/i,
      /^Fecha\s+de\s+Registro\s*:?$/i,
      /^Fecha\s+de\s+Ingreso\s+al\s+Dep[oó]sito\s*:?$/i,
      /^Nombre\s+o\s+Raz[oó]n\s+Social\s*:?$/i,
      /^RUC\s*:?$/i,
      /^Lugar\s+de\s+Ingreso\s*:?$/i,
      /^V[ií]a\s+de\s+Transporte\s*:?$/i,
      /^Doc\.\s*Transporte\s*:?$/i,
      /^Forma\s+de\s+Env[ií]o\s*:?$/i,
      /^Empresa\s+Transportista\s*:?$/i,
      /^Placa\s*:?$/i,
      /^Direcci[oó]n\s*:?$/i,
      /^Valor\s+FOB\s+Total\s*:?$/i,
      /^Seguro\s*:?$/i,
      /^Flete\s*:?$/i,
      /^Valor\s+CIF\s+Total\s*:?$/i,
      /^P[aá]g\.\s*\d+/i,
    ];
    return patronesEtiquetas.some((r) => r.test(t));
  }
}

