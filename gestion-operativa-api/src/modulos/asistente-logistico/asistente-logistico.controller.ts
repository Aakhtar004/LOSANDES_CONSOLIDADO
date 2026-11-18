import {
  Controller,
  Get,
  Post,
  Body,
  UseGuards,
  Req,
} from '@nestjs/common';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { AuthGuard } from '@modulos/autenticacion/infraestructura/auth.guard';
import { RolesGuard } from '@modulos/autenticacion/infraestructura/roles.guard';
import { ContextoUsuario } from '@compartido/tipos/comunes';
import {
  AsistenteLogisticoService,
  ContextoConversacionAsistenteDto,
  ContextoEspacialAsistenteDto,
} from './asistente-logistico.service';

export class ContextoEspacialBodyDto implements ContextoEspacialAsistenteDto {
  @IsOptional()
  @IsString()
  almacenId?: string;

  @IsOptional()
  @IsString()
  almacenCodigo?: string;

  @IsOptional()
  @IsString()
  almacenNombre?: string;

  @IsOptional()
  @IsString()
  nivelEdificioId?: string;

  @IsOptional()
  @IsNumber()
  pisoNumero?: number;

  @IsOptional()
  @IsString()
  zonaId?: string;

  @IsOptional()
  @IsString()
  zonaNombre?: string;

  @IsOptional()
  @IsString()
  movimientoId?: string;

  @IsOptional()
  @IsString()
  numeroIngreso?: string;
}

export class DimensionesContextoBodyDto {
  @IsOptional()
  @IsNumber()
  anchoM?: number;

  @IsOptional()
  @IsNumber()
  largoM?: number;

  @IsOptional()
  @IsNumber()
  areaM2?: number;

  @IsOptional()
  @IsNumber()
  cantidadCeldas?: number;
}

export class ContextoConversacionBodyDto implements ContextoConversacionAsistenteDto {
  @IsOptional()
  @IsString()
  ultimoAlmacenId?: string;

  @IsOptional()
  @IsString()
  ultimoAlmacenCodigo?: string;

  @IsOptional()
  @IsString()
  ultimoAlmacenNombre?: string;

  @IsOptional()
  @IsNumber()
  ultimoPisoNumero?: number;

  @IsOptional()
  @IsString()
  ultimaZonaId?: string;

  @IsOptional()
  @IsString()
  ultimaZonaNombre?: string;

  @IsOptional()
  @IsString()
  ultimoIngresoCodigo?: string;

  @IsOptional()
  @IsString()
  ultimoMovimientoId?: string;

  @IsOptional()
  @IsString()
  ultimoExpedienteId?: string;

  @IsOptional()
  @IsString()
  ultimoClienteNombre?: string;

  @IsOptional()
  @IsString()
  ultimaIntencion?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => DimensionesContextoBodyDto)
  ultimasDimensiones?: DimensionesContextoBodyDto;
}

export class MensajeHistorialBodyDto {
  @IsIn(['user', 'assistant'])
  role!: 'user' | 'assistant';

  @IsString()
  @MaxLength(4000)
  content!: string;
}

export class ConsultarAsistenteLogisticoDto {
  @IsString()
  @MaxLength(1200)
  consulta!: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => ContextoEspacialBodyDto)
  contextoEspacial?: ContextoEspacialBodyDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => ContextoConversacionBodyDto)
  contextoConversacion?: ContextoConversacionBodyDto;

  @IsOptional()
  @IsBoolean()
  preferirModoLocal?: boolean;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MensajeHistorialBodyDto)
  historialReciente?: MensajeHistorialBodyDto[];
}

@Controller('asistente-logistico')
@UseGuards(AuthGuard, RolesGuard)
export class AsistenteLogisticoController {
  constructor(private readonly asistente: AsistenteLogisticoService) {}

  @Get('estado')
  async obtenerEstado(@Req() req: any) {
    const contexto: ContextoUsuario = req.usuario;
    return this.asistente.obtenerEstadoPublico(contexto);
  }

  @Post('consultar')
  async consultar(
    @Req() req: any,
    @Body() dto: ConsultarAsistenteLogisticoDto,
  ) {
    const contexto: ContextoUsuario = req.usuario;
    return this.asistente.consultar(contexto, {
      consulta: dto.consulta,
      contextoEspacial: dto.contextoEspacial,
      contextoConversacion: dto.contextoConversacion,
      preferirModoLocal: dto.preferirModoLocal,
      historialReciente: dto.historialReciente,
    });
  }
}
