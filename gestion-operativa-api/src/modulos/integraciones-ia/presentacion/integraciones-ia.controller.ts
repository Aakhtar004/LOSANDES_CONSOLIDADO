import {
  Controller,
  Get,
  Put,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  UseGuards,
  Req,
  BadRequestException,
} from '@nestjs/common';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsNumber,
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
}

export class DetectarFormatoIaDto {
  @IsString()
  apiKey!: string;

  @IsOptional()
  @IsString()
  proveedorSugerido?: string;
}

export class ValidarPreviaIaDto {
  @IsString()
  apiKey!: string;

  @IsIn(['google', 'openai', 'anthropic'])
  proveedor!: CodigoProveedorIa;

  @IsBoolean()
  consentimientoVerificacionRemota!: boolean;

  @IsOptional()
  @IsString()
  modeloPrueba?: string;
}

export class AgregarCredencialIaDto {
  @IsIn(['google', 'openai', 'anthropic'])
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
  constructor(private readonly servicio: IntegracionesIaService) {}

  private validarCodigoProveedor(proveedor: string): CodigoProveedorIa {
    if (proveedor !== 'google' && proveedor !== 'openai' && proveedor !== 'anthropic') {
      throw new BadRequestException(
        `Proveedor no válido (${proveedor}). Valores admitidos: google, openai, anthropic.`,
      );
    }
    return proveedor;
  }

  // ============================================================================
  // RUTAS MULTI-IA ADMINISTRATIVAS V09 (SIEMPRE ANTES DE :proveedor)
  // ============================================================================

  @Get()
  async listarConfiguraciones(@Req() req: any) {
    const contexto: ContextoUsuario = req.usuario;
    return this.servicio.listarConfiguracionesOrganizacion(contexto);
  }

  @Get('credenciales')
  async listarCredencialesAdministrativas(@Req() req: any) {
    const contexto: ContextoUsuario = req.usuario;
    return this.servicio.listarCredencialesAdministrativas(contexto);
  }

  @Post('detectar-formato')
  async detectarFormato(@Req() req: any, @Body() dto: DetectarFormatoIaDto) {
    const contexto: ContextoUsuario = req.usuario;
    return this.servicio.detectarFormatoApiKey(contexto, dto.apiKey);
  }

  @Post('validar-previa')
  async validarPrevia(@Req() req: any, @Body() dto: ValidarPreviaIaDto) {
    const contexto: ContextoUsuario = req.usuario;
    const proveedor = this.validarCodigoProveedor(dto.proveedor);
    return this.servicio.validarPreviaCredencial(contexto, {
      apiKey: dto.apiKey,
      proveedorPropuesto: proveedor,
      autorizacionValidacionExterna: Boolean(dto.consentimientoVerificacionRemota),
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
    });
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
