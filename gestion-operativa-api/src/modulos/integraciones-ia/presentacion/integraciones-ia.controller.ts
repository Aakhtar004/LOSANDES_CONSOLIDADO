import {
  Controller,
  Get,
  Put,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  UseGuards,
  Req,
  BadRequestException,
} from '@nestjs/common';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Min,
  Max,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { AuthGuard } from '@modulos/autenticacion/infraestructura/auth.guard';
import { RolesGuard } from '@modulos/autenticacion/infraestructura/roles.guard';
import { ContextoUsuario } from '@compartido/tipos/comunes';
import {
  FuncionalidadIa,
  IntegracionesIaService,
  LimitesCredencialIaDto,
} from '../infraestructura/integraciones-ia.service';
import { CodigoProveedorIa } from '../infraestructura/proveedores-ia.adaptadores';
import { AIProviderRegistry } from '../infraestructura/ai-provider-registry';

export class LimitesCredencialBodyDto implements LimitesCredencialIaDto {
  @IsOptional()
  @IsNumber()
  @Min(0)
  presupuestoMaximoUsd?: number | null;

  @IsOptional()
  @IsNumber()
  @Min(1)
  limiteDiarioSolicitudes?: number | null;

  @IsOptional()
  @IsNumber()
  @Min(1)
  limiteMensualSolicitudes?: number | null;

  @IsOptional()
  @IsNumber()
  @Min(1)
  solicitudesMaximasTotal?: number | null;

  @IsOptional()
  @IsNumber()
  @Min(1)
  tokensMaximosTotal?: number | null;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(100)
  umbralAdvertenciaPorcentaje?: number | null;

  @IsOptional()
  @IsBoolean()
  paradaEstrictaPresupuesto?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(86400)
  enfriamientoSegundosRateLimit?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(100)
  limiteConcurrencia?: number | null;
}

export class DetectarFormatoIaDto {
  @IsString()
  apiKey!: string;

  @IsOptional()
  @IsString()
  alias?: string;

  @IsOptional()
  @IsString()
  proveedorSeleccionado?: string;

  @IsOptional()
  @IsString()
  proveedorSugerido?: string;
}

export class ValidarPreviaIaDto {
  @IsString()
  apiKey!: string;

  @IsString()
  proveedor!: CodigoProveedorIa;

  @IsBoolean()
  consentimientoVerificacionRemota!: boolean;

  @IsOptional()
  @IsString()
  alias?: string;

  @IsOptional()
  @IsString()
  modeloPrueba?: string;

  @IsOptional()
  @IsString()
  endpointPersonalizado?: string;

  @IsOptional()
  @IsObject()
  headersPersonalizados?: Record<string, string>;

  @IsOptional()
  @IsObject()
  parametrosEspecificos?: Record<string, string>;

  @IsOptional()
  @IsBoolean()
  permitirHostLocal?: boolean;

  @IsOptional()
  @IsString()
  protocoloPersonalizado?: string;

  @IsOptional()
  @IsString()
  metodoAutenticacionPersonalizado?: string;

  @IsOptional()
  @IsBoolean()
  confirmarDesajusteProveedor?: boolean;
}

export class AgregarCredencialIaDto {
  @IsString()
  proveedor!: CodigoProveedorIa;

  @IsString()
  alias!: string;

  @IsString()
  apiKey!: string;

  @IsOptional()
  @IsString()
  modeloPrincipal?: string | null;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  modelosAlternativos?: string[];

  @IsOptional()
  @IsBoolean()
  habilitado?: boolean;

  @IsOptional()
  @IsBoolean()
  autorizadoDatosEmpresariales?: boolean;

  @IsOptional()
  @IsArray()
  @IsIn(['chatbot', 'extraccion_m06'], { each: true })
  funcionesAutorizadas?: FuncionalidadIa[];

  @IsOptional()
  @ValidateNested()
  @Type(() => LimitesCredencialBodyDto)
  limites?: LimitesCredencialBodyDto;

  @IsOptional()
  @IsBoolean()
  validarAlGuardar?: boolean;

  @IsOptional()
  @IsBoolean()
  autorizacionValidacionExterna?: boolean;

  @IsOptional()
  @IsString()
  endpointPersonalizado?: string | null;

  @IsOptional()
  @IsObject()
  headersPersonalizados?: Record<string, string> | null;

  @IsOptional()
  @IsObject()
  parametrosEspecificos?: Record<string, string> | null;

  @IsOptional()
  @IsBoolean()
  permitirHostLocal?: boolean;

  @IsOptional()
  @IsString()
  protocoloPersonalizado?: string | null;

  @IsOptional()
  @IsString()
  metodoAutenticacionPersonalizado?: string | null;

  @IsOptional()
  @IsBoolean()
  permitirFailoverHaciaOtrosProveedores?: boolean;

  @IsOptional()
  @IsBoolean()
  confirmarDesajusteProveedor?: boolean;
}

export class ActualizarCredencialIaDto {
  @IsOptional()
  @IsString()
  alias?: string;

  @IsOptional()
  @IsString()
  apiKey?: string;

  @IsOptional()
  @IsString()
  modeloPrincipal?: string | null;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  modelosAlternativos?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  modelosDeshabilitados?: string[];

  @IsOptional()
  @IsBoolean()
  habilitado?: boolean;

  @IsOptional()
  @IsBoolean()
  autorizadoDatosEmpresariales?: boolean;

  @IsOptional()
  @IsArray()
  @IsIn(['chatbot', 'extraccion_m06'], { each: true })
  funcionesAutorizadas?: FuncionalidadIa[];

  @IsOptional()
  @ValidateNested()
  @Type(() => LimitesCredencialBodyDto)
  limites?: LimitesCredencialBodyDto;

  @IsOptional()
  @IsBoolean()
  validarAlGuardar?: boolean;

  @IsOptional()
  @IsString()
  endpointPersonalizado?: string | null;

  @IsOptional()
  @IsObject()
  headersPersonalizados?: Record<string, string> | null;

  @IsOptional()
  @IsObject()
  parametrosEspecificos?: Record<string, string> | null;

  @IsOptional()
  @IsBoolean()
  permitirHostLocal?: boolean;

  @IsOptional()
  @IsString()
  protocoloPersonalizado?: string | null;

  @IsOptional()
  @IsString()
  metodoAutenticacionPersonalizado?: string | null;

  @IsOptional()
  @IsBoolean()
  permitirFailoverHaciaOtrosProveedores?: boolean;
}

export class AgregarModeloManualIaDto {
  @IsString()
  id!: string;

  @IsOptional()
  @IsString()
  nombre?: string;

  @IsOptional()
  @IsNumber()
  @Min(256)
  limiteContextoTokens?: number | null;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  capacidades?: string[];
}

export class ReordenarPrioridadesIaDto {
  @IsArray()
  @IsString({ each: true })
  ordenCredencialesIds!: string[];
}

export class ProbarCredencialIaDto {
  @IsOptional()
  @IsString()
  modeloPrueba?: string;

  @IsOptional()
  @IsString()
  modelo?: string;
}

export class GuardarConfiguracionIaDto {
  @IsOptional()
  @IsString()
  apiKey?: string;

  @IsOptional()
  @IsBoolean()
  habilitado?: boolean;

  @IsOptional()
  @IsString()
  modeloSeleccionado?: string | null;

  @IsOptional()
  @IsBoolean()
  validarAlGuardar?: boolean;
}

export class ProbarModeloIaDto {
  @IsOptional()
  @IsString()
  modelo?: string;
}

@Controller('configuracion/integraciones-ia')
@UseGuards(AuthGuard, RolesGuard)
export class IntegracionesIaController {
  constructor(
    private readonly servicio: IntegracionesIaService,
    private readonly registry: AIProviderRegistry,
  ) {}

  private validarCodigoProveedor(proveedor: string): CodigoProveedorIa {
    const limpio = (proveedor || '').trim().toLowerCase();
    if (!this.registry.existe(limpio)) {
      throw new BadRequestException(
        `Proveedor no válido (${proveedor}). Consulte GET /configuracion/integraciones-ia/proveedores.`,
      );
    }
    return limpio;
  }

  // ============================================================================
  // RUTAS MULTI-IA ADMINISTRATIVAS V09/HAL-077 (SIEMPRE ANTES DE :proveedor)
  // ============================================================================

  @Get()
  async listarConfiguraciones(@Req() req: any) {
    const contexto: ContextoUsuario = req.usuario;
    return this.servicio.listarConfiguracionesOrganizacion(contexto);
  }

  @Get('proveedores')
  async listarCatalogoProveedores(@Req() req: any) {
    const contexto: ContextoUsuario = req.usuario;
    return this.servicio.listarProveedoresCatalogo(contexto);
  }

  @Get('modelos')
  async listarCatalogoModelos(
    @Req() req: any,
    @Query('proveedor') proveedor?: string,
    @Query('credencialId') credencialId?: string,
    @Query('capacidad') capacidad?: string,
  ) {
    const contexto: ContextoUsuario = req.usuario;
    return this.servicio.listarCatalogoModelos(contexto, {
      proveedor,
      credencialId,
      capacidad,
    });
  }

  @Get('credenciales')
  async listarCredencialesAdministrativas(@Req() req: any) {
    const contexto: ContextoUsuario = req.usuario;
    return this.servicio.listarCredencialesAdministrativas(contexto);
  }

  @Post('detectar-formato')
  async detectarFormato(@Req() req: any, @Body() dto: DetectarFormatoIaDto) {
    const contexto: ContextoUsuario = req.usuario;
    return this.servicio.detectarFormatoApiKey(
      contexto,
      dto.apiKey,
      dto.alias,
      dto.proveedorSeleccionado || dto.proveedorSugerido,
    );
  }

  @Post('validar-previa')
  async validarPrevia(@Req() req: any, @Body() dto: ValidarPreviaIaDto) {
    const contexto: ContextoUsuario = req.usuario;
    const proveedor = this.validarCodigoProveedor(dto.proveedor);
    return this.servicio.validarPreviaCredencial(contexto, {
      apiKey: dto.apiKey,
      proveedorPropuesto: proveedor,
      autorizacionValidacionExterna: Boolean(dto.consentimientoVerificacionRemota),
      alias: dto.alias,
      endpointPersonalizado: dto.endpointPersonalizado,
      headersPersonalizados: dto.headersPersonalizados,
      parametrosEspecificos: dto.parametrosEspecificos,
      permitirHostLocal: dto.permitirHostLocal,
      protocoloPersonalizado: dto.protocoloPersonalizado,
      metodoAutenticacionPersonalizado: dto.metodoAutenticacionPersonalizado,
      confirmarDesajusteProveedor: dto.confirmarDesajusteProveedor,
    });
  }

  @Post('credenciales')
  async agregarCredencial(@Req() req: any, @Body() dto: AgregarCredencialIaDto) {
    const contexto: ContextoUsuario = req.usuario;
    const proveedor = this.validarCodigoProveedor(dto.proveedor);
    return this.servicio.agregarCredencial(contexto, {
      alias: dto.alias,
      apiKey: dto.apiKey,
      proveedor,
      modeloPrincipal: dto.modeloPrincipal,
      modelosAlternativos: dto.modelosAlternativos,
      habilitado: dto.habilitado,
      autorizadoDatosEmpresariales: dto.autorizadoDatosEmpresariales,
      funcionesAutorizadas: dto.funcionesAutorizadas,
      limites: dto.limites,
      validarAlGuardar: dto.validarAlGuardar,
      autorizacionValidacionExterna: dto.autorizacionValidacionExterna,
      endpointPersonalizado: dto.endpointPersonalizado,
      headersPersonalizados: dto.headersPersonalizados,
      parametrosEspecificos: dto.parametrosEspecificos,
      permitirHostLocal: dto.permitirHostLocal,
      protocoloPersonalizado: dto.protocoloPersonalizado,
      metodoAutenticacionPersonalizado: dto.metodoAutenticacionPersonalizado,
      permitirFailoverHaciaOtrosProveedores: dto.permitirFailoverHaciaOtrosProveedores,
      confirmarDesajusteProveedor: dto.confirmarDesajusteProveedor,
    });
  }

  @Put('prioridades')
  async reordenarPrioridades(@Req() req: any, @Body() dto: ReordenarPrioridadesIaDto) {
    const contexto: ContextoUsuario = req.usuario;
    return this.servicio.reordenarPrioridades(contexto, dto.ordenCredencialesIds);
  }

  @Patch('credenciales/:id')
  async actualizarCredencial(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: ActualizarCredencialIaDto,
  ) {
    const contexto: ContextoUsuario = req.usuario;
    return this.servicio.actualizarCredencial(contexto, id, {
      alias: dto.alias,
      apiKey: dto.apiKey,
      modeloPrincipal: dto.modeloPrincipal,
      modelosAlternativos: dto.modelosAlternativos,
      modelosDeshabilitados: dto.modelosDeshabilitados,
      habilitado: dto.habilitado,
      autorizadoDatosEmpresariales: dto.autorizadoDatosEmpresariales,
      funcionesAutorizadas: dto.funcionesAutorizadas,
      limites: dto.limites,
      validarAlGuardar: dto.validarAlGuardar,
      endpointPersonalizado: dto.endpointPersonalizado,
      headersPersonalizados: dto.headersPersonalizados,
      parametrosEspecificos: dto.parametrosEspecificos,
      permitirHostLocal: dto.permitirHostLocal,
      protocoloPersonalizado: dto.protocoloPersonalizado,
      metodoAutenticacionPersonalizado: dto.metodoAutenticacionPersonalizado,
      permitirFailoverHaciaOtrosProveedores: dto.permitirFailoverHaciaOtrosProveedores,
    });
  }

  @Post('credenciales/:id/modelos-personalizados')
  async agregarModeloManual(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: AgregarModeloManualIaDto,
  ) {
    const contexto: ContextoUsuario = req.usuario;
    return this.servicio.agregarModeloPersonalizado(contexto, id, dto);
  }

  @Post('credenciales/:id/probar')
  async probarCredencialPorId(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: ProbarCredencialIaDto,
  ) {
    const contexto: ContextoUsuario = req.usuario;
    return this.servicio.probarYRecuperarCredencialPorId(
      contexto,
      id,
      dto?.modeloPrueba || dto?.modelo,
    );
  }

  @Delete('credenciales/:id')
  async revocarCredencialPorId(@Req() req: any, @Param('id') id: string) {
    const contexto: ContextoUsuario = req.usuario;
    return this.servicio.revocarCredencialPorId(contexto, id);
  }

  // ============================================================================
  // RUTAS LEGACY COMPATIBLES POR PROVEEDOR (M06 / PANEL RÁPIDO)
  // ============================================================================

  @Put(':proveedor')
  async guardarConfiguracion(
    @Req() req: any,
    @Param('proveedor') proveedorParam: string,
    @Body() dto: GuardarConfiguracionIaDto,
  ) {
    const contexto: ContextoUsuario = req.usuario;
    const proveedor = this.validarCodigoProveedor(proveedorParam);
    return this.servicio.guardarConfiguracionProveedor(contexto, proveedor, dto);
  }

  @Post(':proveedor/validar')
  async validarCredencial(
    @Req() req: any,
    @Param('proveedor') proveedorParam: string,
  ) {
    const contexto: ContextoUsuario = req.usuario;
    const proveedor = this.validarCodigoProveedor(proveedorParam);
    return this.servicio.validarCredencialAlmacenada(contexto, proveedor);
  }

  @Post(':proveedor/probar')
  async probarModelo(
    @Req() req: any,
    @Param('proveedor') proveedorParam: string,
    @Body() dto: ProbarModeloIaDto,
  ) {
    const contexto: ContextoUsuario = req.usuario;
    const proveedor = this.validarCodigoProveedor(proveedorParam);
    return this.servicio.probarModeloSeleccionado(contexto, proveedor, dto?.modelo);
  }

  @Delete(':proveedor/credencial')
  async eliminarCredencial(
    @Req() req: any,
    @Param('proveedor') proveedorParam: string,
  ) {
    const contexto: ContextoUsuario = req.usuario;
    const proveedor = this.validarCodigoProveedor(proveedorParam);
    return this.servicio.eliminarCredencialProveedor(contexto, proveedor);
  }
}
