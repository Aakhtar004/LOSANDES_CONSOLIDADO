import {
  Controller,
  Get,
  Put,
  Post,
  Delete,
  Param,
  Body,
  UseGuards,
  Req,
  BadRequestException,
} from '@nestjs/common';
import { IsBoolean, IsOptional, IsString } from 'class-validator';
import { AuthGuard } from '@modulos/autenticacion/infraestructura/auth.guard';
import { RolesGuard } from '@modulos/autenticacion/infraestructura/roles.guard';
import { ContextoUsuario } from '@compartido/tipos/comunes';
import { IntegracionesIaService } from '../infraestructura/integraciones-ia.service';
import { CodigoProveedorIa } from '../infraestructura/proveedores-ia.adaptadores';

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

  @Get()
  async listarConfiguraciones(@Req() req: any) {
    const contexto: ContextoUsuario = req.usuario;
    return this.servicio.listarConfiguracionesOrganizacion(contexto);
  }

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
    @Body() dto?: ProbarModeloIaDto,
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

