import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { ContextoTransaccionalService } from '@infraestructura/base-datos/contexto-transaccional.service';
import { ContextoUsuario } from '@compartido/tipos/comunes';
import { CifradoCredencialesUtil } from '@compartido/seguridad/cifrado-credenciales.util';
import {
  CatalogoAdaptadoresIaService,
  CodigoProveedorIa,
  ModeloIaDisponible,
} from './proveedores-ia.adaptadores';
import { DatosGeneralesIngresoExtraidos } from '@modulos/archivo/infraestructura/extractor-pdf-declaracion.service';

export interface EstadoConfiguracionProveedorIaDto {
  proveedor: CodigoProveedorIa;
  nombreProveedor: string;
  habilitado: boolean;
  tieneCredencial: boolean;
  mascaraVisible: string | null;
  modeloSeleccionado: string | null;
  modelosDisponibles: ModeloIaDisponible[];
  estadoConexion: 'sin_configurar' | 'configurado' | 'validado' | 'error';
  ultimoMensajeValidacion: string | null;
  fechaUltimaValidacion: string | null;
  versionFila: number;
}

@Injectable()
export class IntegracionesIaService {
  constructor(
    private readonly db: ContextoTransaccionalService,
    private readonly catalogo: CatalogoAdaptadoresIaService,
  ) {}

  private verificarPermisoAdministracion(contexto: ContextoUsuario) {
    const roles = (contexto.roles || []).map((r) => r.toLowerCase());
    const esAdmin =
      roles.includes('administracion') ||
      roles.includes('administrador') ||
      roles.includes('gerencia');
    if (!esAdmin) {
      throw new ForbiddenException(
        'Solo usuarios con rol de Administración pueden gestionar credenciales de proveedores de IA.',
      );
    }
  }

  /**
   * Lista el estado resumido de los 3 proveedores para cualquier usuario de M06/M03
   * (sin exponer jamás llaves completas ni vectores criptográficos).
   */
  async listarConfiguracionesOrganizacion(
    contexto: ContextoUsuario,
  ): Promise<EstadoConfiguracionProveedorIaDto[]> {
    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      const res = await cliente.query(
        `SELECT
           proveedor,
           nombre_proveedor AS "nombreProveedor",
           habilitado,
           (credencial_cifrada IS NOT NULL AND credencial_cifrada <> '') AS "tieneCredencial",
           mascara_visible AS "mascaraVisible",
           modelo_seleccionado AS "modeloSeleccionado",
           modelos_disponibles AS "modelosDisponibles",
           estado_conexion AS "estadoConexion",
           ultimo_mensaje_validacion AS "ultimoMensajeValidacion",
           fecha_ultima_validacion AS "fechaUltimaValidacion",
           version_fila AS "versionFila"
         FROM operacion.configuraciones_ia_organizacion
         WHERE organizacion_id = $1`,
        [contexto.organizacionId],
      );

      const mapa = new Map<string, any>();
      for (const row of res.rows) {
        mapa.set(row.proveedor, row);
      }

      const proveedoresBase = this.catalogo.listarProveedoresSoportados();
      return proveedoresBase.map((p) => {
        const existente = mapa.get(p.codigo);
        if (existente) {
          return {
            proveedor: p.codigo,
            nombreProveedor: existente.nombreProveedor || p.nombre,
            habilitado: Boolean(existente.habilitado),
            tieneCredencial: Boolean(existente.tieneCredencial),
            mascaraVisible: existente.mascaraVisible || null,
            modeloSeleccionado: existente.modeloSeleccionado || null,
            modelosDisponibles: Array.isArray(existente.modelosDisponibles)
              ? existente.modelosDisponibles
              : [],
            estadoConexion: existente.estadoConexion || 'sin_configurar',
            ultimoMensajeValidacion: existente.ultimoMensajeValidacion || null,
            fechaUltimaValidacion: existente.fechaUltimaValidacion || null,
            versionFila: Number(existente.versionFila || 1),
          };
        }

        return {
          proveedor: p.codigo,
          nombreProveedor: p.nombre,
          habilitado: false,
          tieneCredencial: false,
          mascaraVisible: null,
          modeloSeleccionado: null,
          modelosDisponibles: [],
          estadoConexion: 'sin_configurar',
          ultimoMensajeValidacion: null,
          fechaUltimaValidacion: null,
          versionFila: 1,
        };
      });
    });
  }

  /**
   * Guarda o actualiza la configuración de un proveedor (Google, OpenAI o Anthropic).
   * Si se proporciona una nueva API key, la cifra con AES-256-GCM y valida/lista los modelos compatibles.
   */
  async guardarConfiguracionProveedor(
    contexto: ContextoUsuario,
    proveedor: CodigoProveedorIa,
    dto: {
      apiKey?: string;
      habilitado?: boolean;
      modeloSeleccionado?: string | null;
      validarAlGuardar?: boolean;
    },
  ): Promise<EstadoConfiguracionProveedorIaDto> {
    this.verificarPermisoAdministracion(contexto);
    const adaptador = this.catalogo.obtenerAdaptador(proveedor);

    const resultado = await this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      const actualRes = await cliente.query(
        `SELECT * FROM operacion.configuraciones_ia_organizacion
         WHERE organizacion_id = $1 AND proveedor = $2 LIMIT 1`,
        [contexto.organizacionId, proveedor],
      );
      const actual = actualRes.rows[0] || null;

      let credencialCifrada = actual?.credencial_cifrada || null;
      let vectorInicializacion = actual?.vector_inicializacion || null;
      let etiquetaAutenticacion = actual?.etiqueta_autenticacion || null;
      let mascaraVisible = actual?.mascara_visible || null;
      let apiKeyPlanaParaValidar: string | null = null;

      if (dto.apiKey && dto.apiKey.trim()) {
        apiKeyPlanaParaValidar = dto.apiKey.trim();
        const cifrado = CifradoCredencialesUtil.cifrarCredencial(apiKeyPlanaParaValidar);
        credencialCifrada = cifrado.credencialCifrada;
        vectorInicializacion = cifrado.vectorInicializacion;
        etiquetaAutenticacion = cifrado.etiquetaAutenticacion;
        mascaraVisible = cifrado.mascaraVisible;
      } else if (
        credencialCifrada &&
        vectorInicializacion &&
        etiquetaAutenticacion &&
        dto.validarAlGuardar
      ) {
        apiKeyPlanaParaValidar = CifradoCredencialesUtil.descifrarCredencial(
          credencialCifrada,
          vectorInicializacion,
          etiquetaAutenticacion,
        );
      }

      if (!credencialCifrada && dto.habilitado === true) {
        throw new BadRequestException(
          `No se puede habilitar el proveedor ${adaptador.nombreMostrar} sin registrar una API key válida.`,
        );
      }

      let modelosDisponibles: ModeloIaDisponible[] = Array.isArray(actual?.modelos_disponibles)
        ? actual.modelos_disponibles
        : [];
      let estadoConexion: 'sin_configurar' | 'configurado' | 'validado' | 'error' =
        credencialCifrada ? actual?.estado_conexion || 'configurado' : 'sin_configurar';
      let ultimoMensajeValidacion: string | null = actual?.ultimo_mensaje_validacion || null;
      let fechaUltimaValidacion: string | null = actual?.fecha_ultima_validacion || null;
      let modeloSeleccionado: string | null =
        dto.modeloSeleccionado !== undefined
          ? dto.modeloSeleccionado
          : actual?.modelo_seleccionado || null;

      if (apiKeyPlanaParaValidar && dto.validarAlGuardar !== false) {
        const val = await adaptador.validarCredencialYListarModelos(apiKeyPlanaParaValidar);
        estadoConexion = val.estadoConexion;
        ultimoMensajeValidacion = val.mensaje;
        fechaUltimaValidacion = new Date().toISOString();
        if (val.valido) {
          modelosDisponibles = val.modelosDisponibles;
          if (
            !modeloSeleccionado ||
            !modelosDisponibles.some((m) => m.id === modeloSeleccionado)
          ) {
            modeloSeleccionado = val.modeloRecomendado;
          }
        }
      }

      // Si el usuario seleccionó un modelo específico y hay lista de modelos disponibles, validar compatibilidad
      if (
        modeloSeleccionado &&
        modelosDisponibles.length > 0 &&
        !modelosDisponibles.some((m) => m.id === modeloSeleccionado)
      ) {
        throw new BadRequestException(
          `El modelo «${modeloSeleccionado}» no es compatible o no está disponible para la credencial configurada en ${adaptador.nombreMostrar}.`,
        );
      }

      const habilitadoFinal =
        dto.habilitado !== undefined
          ? Boolean(dto.habilitado)
          : actual
          ? Boolean(actual.habilitado)
          : Boolean(credencialCifrada && estadoConexion === 'validado');

      if (!actual) {
        await cliente.query(
          `INSERT INTO operacion.configuraciones_ia_organizacion (
             organizacion_id, proveedor, nombre_proveedor, habilitado,
             credencial_cifrada, vector_inicializacion, etiqueta_autenticacion,
             mascara_visible, modelo_seleccionado, modelos_disponibles,
             estado_conexion, ultimo_mensaje_validacion, fecha_ultima_validacion,
             usuario_creacion_id
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11, $12, $13, $14)`,
          [
            contexto.organizacionId,
            proveedor,
            adaptador.nombreMostrar,
            habilitadoFinal,
            credencialCifrada,
            vectorInicializacion,
            etiquetaAutenticacion,
            mascaraVisible,
            modeloSeleccionado,
            JSON.stringify(modelosDisponibles),
            estadoConexion,
            ultimoMensajeValidacion,
            fechaUltimaValidacion,
            contexto.usuarioId,
          ],
        );
      } else {
        await cliente.query(
          `UPDATE operacion.configuraciones_ia_organizacion
           SET habilitado = $3,
               credencial_cifrada = $4,
               vector_inicializacion = $5,
               etiqueta_autenticacion = $6,
               mascara_visible = $7,
               modelo_seleccionado = $8,
               modelos_disponibles = $9::jsonb,
               estado_conexion = $10,
               ultimo_mensaje_validacion = $11,
               fecha_ultima_validacion = $12,
               usuario_modificacion_id = $13,
               fecha_modificacion = now()
           WHERE organizacion_id = $1 AND proveedor = $2`,
          [
            contexto.organizacionId,
            proveedor,
            habilitadoFinal,
            credencialCifrada,
            vectorInicializacion,
            etiquetaAutenticacion,
            mascaraVisible,
            modeloSeleccionado,
            JSON.stringify(modelosDisponibles),
            estadoConexion,
            ultimoMensajeValidacion,
            fechaUltimaValidacion,
            contexto.usuarioId,
          ],
        );
      }

      return { ok: true };
    });

    const lista = await this.listarConfiguracionesOrganizacion(contexto);
    return lista.find((x) => x.proveedor === proveedor)!;
  }

  /**
   * Valida la credencial almacenada y refresca la lista de modelos compatibles del proveedor.
   */
  async validarCredencialAlmacenada(
    contexto: ContextoUsuario,
    proveedor: CodigoProveedorIa,
  ): Promise<EstadoConfiguracionProveedorIaDto> {
    this.verificarPermisoAdministracion(contexto);
    return this.guardarConfiguracionProveedor(contexto, proveedor, {
      validarAlGuardar: true,
    });
  }

  /**
   * Verifica la disponibilidad puntual del modelo seleccionado en el proveedor.
   */
  async probarModeloSeleccionado(
    contexto: ContextoUsuario,
    proveedor: CodigoProveedorIa,
    modeloOpcional?: string,
  ): Promise<{
    disponible: boolean;
    proveedor: CodigoProveedorIa;
    modelo: string;
    mensaje: string;
  }> {
    this.verificarPermisoAdministracion(contexto);
    const adaptador = this.catalogo.obtenerAdaptador(proveedor);

    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      const res = await cliente.query(
        `SELECT credencial_cifrada, vector_inicializacion, etiqueta_autenticacion, modelo_seleccionado
         FROM operacion.configuraciones_ia_organizacion
         WHERE organizacion_id = $1 AND proveedor = $2 LIMIT 1`,
        [contexto.organizacionId, proveedor],
      );
      if (res.rows.length === 0 || !res.rows[0].credencial_cifrada) {
        throw new BadRequestException(
          `El proveedor ${adaptador.nombreMostrar} no tiene una API key configurada.`,
        );
      }

      const row = res.rows[0];
      const modeloEvaluar = modeloOpcional || row.modelo_seleccionado;
      if (!modeloEvaluar) {
        throw new BadRequestException(
          `Seleccione primero un modelo para el proveedor ${adaptador.nombreMostrar}.`,
        );
      }

      const apiKey = CifradoCredencialesUtil.descifrarCredencial(
        row.credencial_cifrada,
        row.vector_inicializacion,
        row.etiqueta_autenticacion,
      );

      const resultado = await adaptador.verificarDisponibilidadModelo(apiKey, modeloEvaluar);

      await cliente.query(
        `UPDATE operacion.configuraciones_ia_organizacion
         SET estado_conexion = $3,
             ultimo_mensaje_validacion = $4,
             fecha_ultima_validacion = now(),
             usuario_modificacion_id = $5,
             fecha_modificacion = now()
         WHERE organizacion_id = $1 AND proveedor = $2`,
        [
          contexto.organizacionId,
          proveedor,
          resultado.disponible ? 'validado' : 'error',
          resultado.mensaje,
          contexto.usuarioId,
        ],
      );

      return {
        disponible: resultado.disponible,
        proveedor,
        modelo: modeloEvaluar,
        mensaje: resultado.mensaje,
      };
    });
  }

  /**
   * Elimina / revoca la credencial cifrada de un proveedor y lo deshabilita de forma segura.
   */
  async eliminarCredencialProveedor(
    contexto: ContextoUsuario,
    proveedor: CodigoProveedorIa,
  ): Promise<EstadoConfiguracionProveedorIaDto> {
    this.verificarPermisoAdministracion(contexto);
    this.catalogo.obtenerAdaptador(proveedor);

    const resultado = await this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      await cliente.query(
        `UPDATE operacion.configuraciones_ia_organizacion
         SET habilitado = false,
             credencial_cifrada = NULL,
             vector_inicializacion = NULL,
             etiqueta_autenticacion = NULL,
             mascara_visible = NULL,
             modelo_seleccionado = NULL,
             modelos_disponibles = '[]'::jsonb,
             estado_conexion = 'sin_configurar',
             ultimo_mensaje_validacion = 'Credencial revocada por el administrador.',
             fecha_ultima_validacion = now(),
             usuario_modificacion_id = $3,
             fecha_modificacion = now()
         WHERE organizacion_id = $1 AND proveedor = $2`,
        [contexto.organizacionId, proveedor, contexto.usuarioId],
      );

      return { ok: true };
    });

    const lista = await this.listarConfiguracionesOrganizacion(contexto);
    return lista.find((x) => x.proveedor === proveedor)!;
  }

  /**
   * Ejecuta la extracción asistida con el proveedor de IA activo o especificado,
   * exigiendo consentimiento expreso del usuario para enviar el texto de cabecera del documento.
   */
  async ejecutarExtraccionGeneralConIa(
    contexto: ContextoUsuario,
    opciones: {
      proveedorPreferido?: CodigoProveedorIa;
      modeloPreferido?: string;
      consentimientoExpreso: boolean;
      textoCabeceraResumen: string;
      datosBaseLocales: DatosGeneralesIngresoExtraidos;
    },
  ) {
    if (!opciones.consentimientoExpreso) {
      throw new BadRequestException(
        'Para procesar el documento con un proveedor externo de IA, debe marcar la autorización explícita de envío de datos.',
      );
    }

    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      let query = `
        SELECT proveedor, nombre_proveedor, habilitado, credencial_cifrada,
               vector_inicializacion, etiqueta_autenticacion, modelo_seleccionado, estado_conexion
        FROM operacion.configuraciones_ia_organizacion
        WHERE organizacion_id = $1 AND habilitado = true AND credencial_cifrada IS NOT NULL
      `;
      const params: any[] = [contexto.organizacionId];
      if (opciones.proveedorPreferido) {
        query += ` AND proveedor = $2`;
        params.push(opciones.proveedorPreferido);
      }
      query += ` ORDER BY fecha_modificacion DESC LIMIT 1`;

      const res = await cliente.query(query, params);
      if (res.rows.length === 0) {
        throw new NotFoundException(
          opciones.proveedorPreferido
            ? `El proveedor de IA «${opciones.proveedorPreferido}» no está habilitado o no tiene credencial configurada. Puede continuar con extracción estructurada local o registro manual.`
            : 'No hay ningún proveedor de IA habilitado en Configuración → Integraciones IA. Puede continuar con extracción estructurada local o registro manual.',
        );
      }

      const conf = res.rows[0];
      const proveedor = conf.proveedor as CodigoProveedorIa;
      const adaptador = this.catalogo.obtenerAdaptador(proveedor);
      const modelo = opciones.modeloPreferido || conf.modelo_seleccionado;
      if (!modelo) {
        throw new BadRequestException(
          `El proveedor ${adaptador.nombreMostrar} no tiene un modelo seleccionado en Configuración → Integraciones IA.`,
        );
      }

      const apiKey = CifradoCredencialesUtil.descifrarCredencial(
        conf.credencial_cifrada,
        conf.vector_inicializacion,
        conf.etiqueta_autenticacion,
      );

      return adaptador.extraerInformacionGeneralIngreso(
        apiKey,
        modelo,
        opciones.textoCabeceraResumen,
        opciones.datosBaseLocales,
      );
    });
  }
}

