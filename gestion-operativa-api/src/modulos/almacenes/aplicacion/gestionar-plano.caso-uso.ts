import { Injectable } from '@nestjs/common';
import {
  PlanoRepositorio,
  PlanoCompletoDetalle,
  VersionPlanoItem,
  NivelEdificioItem,
  ZonaItem,
  EstanteriaItem,
  UbicacionItem,
} from '../infraestructura/plano.repositorio';
import { ValidadorEspacialService, InformeValidacionPlano } from '../dominio/validador-espacial.service';
import { UUID, ContextoUsuario } from '@compartido/tipos/comunes';
import {
  CrearNivelEdificioDto,
  CrearZonaDto,
  CrearEstanteriaDto,
  GenerarMatrizUbicacionesDto,
  SincronizarPlanoDto,
} from '../presentacion/dtos/plano.dtos';
import { ErrorDominio } from '@compartido/errores/errores';

@Injectable()
export class ObtenerPlanoCompletoCasoUso {
  constructor(private readonly repositorio: PlanoRepositorio) {}

  async ejecutar(contexto: ContextoUsuario, versionPlanoId: UUID): Promise<PlanoCompletoDetalle> {
    const plano = await this.repositorio.obtenerPlanoCompleto(contexto, versionPlanoId);
    if (!plano) {
      throw new ErrorDominio('No se encontró el plano del depósito solicitado');
    }
    return plano;
  }
}

@Injectable()
export class ListarVersionesPlanoCasoUso {
  constructor(private readonly repositorio: PlanoRepositorio) {}

  async ejecutar(contexto: ContextoUsuario, almacenId: UUID): Promise<VersionPlanoItem[]> {
    return await this.repositorio.listarVersionesPlano(contexto, almacenId);
  }
}

@Injectable()
export class CrearNuevaRevisionPlanoCasoUso {
  constructor(private readonly repositorio: PlanoRepositorio) {}

  async ejecutar(
    contexto: ContextoUsuario,
    almacenId: UUID,
    observaciones?: string,
  ): Promise<VersionPlanoItem> {
    return await this.repositorio.crearNuevaRevision(
      contexto,
      almacenId,
      observaciones,
    );
  }
}

@Injectable()
export class SincronizarPlanoCasoUso {
  constructor(private readonly repositorio: PlanoRepositorio) {}

  async ejecutar(
    contexto: ContextoUsuario,
    versionPlanoId: UUID,
    dto: SincronizarPlanoDto,
  ): Promise<PlanoCompletoDetalle> {
    return await this.repositorio.sincronizarPlano(
      contexto,
      versionPlanoId,
      dto,
    );
  }
}

@Injectable()
export class ValidarPlanoCasoUso {
  constructor(
    private readonly repositorio: PlanoRepositorio,
    private readonly validador: ValidadorEspacialService,
  ) {}

  async ejecutar(
    contexto: ContextoUsuario,
    versionPlanoId: UUID,
  ): Promise<InformeValidacionPlano> {
    const plano = await this.repositorio.obtenerPlanoCompleto(contexto, versionPlanoId);
    if (!plano) {
      throw new ErrorDominio('No se encontró el plano para validar');
    }

    const nivelesDto = plano.nivelesPlano.map((np) => ({
      nivelEdificioId: np.nivelEdificioId,
      elevacionM: Number(np.elevacionM),
      alturaLibreM: Number(np.alturaLibreM),
      contorno: np.contorno,
      cargaMaximaKg: np.cargaMaximaKg ? Number(np.cargaMaximaKg) : undefined,
    }));

    const elementosDto = plano.elementos.map((el) => ({
      id: el.id,
      nivelEdificioId: el.nivelEdificioId,
      tipo: el.tipo as any,
      zonaId: el.zonaId || undefined,
      ubicacionId: el.ubicacionId || undefined,
      estanteriaId: el.estanteriaId || undefined,
      etiqueta: el.etiqueta || undefined,
      poligono: el.poligono,
      cotaZM: Number(el.cotaZM),
      alturaM: el.alturaM ? Number(el.alturaM) : undefined,
      rotacionGrados: Number(el.rotacionGrados),
      apariencia: el.apariencia,
    }));

    return this.validador.validarPlano(nivelesDto, elementosDto);
  }
}

@Injectable()
export class PublicarPlanoCasoUso {
  constructor(
    private readonly repositorio: PlanoRepositorio,
    private readonly validador: ValidadorEspacialService,
  ) {}

  async ejecutar(
    contexto: ContextoUsuario,
    versionPlanoId: UUID,
  ): Promise<VersionPlanoItem> {
    const plano = await this.repositorio.obtenerPlanoCompleto(contexto, versionPlanoId);
    if (!plano) {
      throw new ErrorDominio('No se encontró la versión de plano');
    }

    if (plano.versionPlano.estado !== 'borrador') {
      throw new ErrorDominio('Solo se pueden publicar planos en estado borrador');
    }

    const nivelesDto = plano.nivelesPlano.map((np) => ({
      nivelEdificioId: np.nivelEdificioId,
      elevacionM: Number(np.elevacionM),
      alturaLibreM: Number(np.alturaLibreM),
      contorno: np.contorno,
      cargaMaximaKg: np.cargaMaximaKg ? Number(np.cargaMaximaKg) : undefined,
    }));

    const elementosDto = plano.elementos.map((el) => ({
      id: el.id,
      nivelEdificioId: el.nivelEdificioId,
      tipo: el.tipo as any,
      zonaId: el.zonaId || undefined,
      ubicacionId: el.ubicacionId || undefined,
      estanteriaId: el.estanteriaId || undefined,
      etiqueta: el.etiqueta || undefined,
      poligono: el.poligono,
      cotaZM: Number(el.cotaZM),
      alturaM: el.alturaM ? Number(el.alturaM) : undefined,
      rotacionGrados: Number(el.rotacionGrados),
      apariencia: el.apariencia,
    }));

    const informe = this.validador.validarPlano(nivelesDto, elementosDto);
    if (informe.resultado !== 'valido') {
      throw new ErrorDominio(
        `El plano contiene ${informe.errores.length} error(es) geométrico(s) y no puede ser publicado: ${informe.errores.map((e) => e.mensaje).join('; ')}`,
      );
    }

    return await this.repositorio.publicarPlano(
      contexto,
      versionPlanoId,
      informe,
    );
  }
}

@Injectable()
export class GestionarEntidadesEspacialesCasoUso {
  constructor(private readonly repositorio: PlanoRepositorio) {}

  async listarNiveles(contexto: ContextoUsuario, almacenId: UUID): Promise<NivelEdificioItem[]> {
    return await this.repositorio.listarNivelesEdificio(contexto, almacenId);
  }

  async crearNivel(contexto: ContextoUsuario, almacenId: UUID, dto: CrearNivelEdificioDto): Promise<NivelEdificioItem> {
    return await this.repositorio.crearNivelEdificio(contexto, almacenId, dto);
  }

  async listarZonas(contexto: ContextoUsuario, almacenId: UUID): Promise<ZonaItem[]> {
    return await this.repositorio.listarZonas(contexto, almacenId);
  }

  async crearZona(contexto: ContextoUsuario, almacenId: UUID, dto: CrearZonaDto): Promise<ZonaItem> {
    return await this.repositorio.crearZona(contexto, almacenId, dto);
  }

  async listarEstanterias(contexto: ContextoUsuario, almacenId: UUID): Promise<EstanteriaItem[]> {
    return await this.repositorio.listarEstanterias(contexto, almacenId);
  }

  async crearEstanteria(contexto: ContextoUsuario, almacenId: UUID, dto: CrearEstanteriaDto): Promise<EstanteriaItem> {
    return await this.repositorio.crearEstanteria(contexto, almacenId, dto);
  }

  async listarUbicaciones(contexto: ContextoUsuario, almacenId: UUID): Promise<UbicacionItem[]> {
    return await this.repositorio.listarUbicaciones(contexto, almacenId);
  }

  async generarMatrizUbicaciones(
    contexto: ContextoUsuario,
    almacenId: UUID,
    dto: GenerarMatrizUbicacionesDto,
  ): Promise<UbicacionItem[]> {
    return await this.repositorio.generarMatrizUbicaciones(
      contexto,
      almacenId,
      dto,
    );
  }
}
