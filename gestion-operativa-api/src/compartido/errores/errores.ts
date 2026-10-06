export class ErrorDominio extends Error {
  constructor(public override readonly message: string, public readonly codigo: string = 'ERROR_DOMINIO') {
    super(message);
    this.name = 'ErrorDominio';
  }
}

export class ErrorNoAutorizado extends Error {
  constructor(public override readonly message: string = 'Acceso no autorizado', public readonly codigo: string = 'NO_AUTORIZADO') {
    super(message);
    this.name = 'ErrorNoAutorizado';
  }
}

export class ErrorPermisoDenegado extends Error {
  constructor(public override readonly message: string = 'Permiso denegado para esta acción', public readonly codigo: string = 'PERMISO_DENEGADO') {
    super(message);
    this.name = 'ErrorPermisoDenegado';
  }
}

export class ErrorEntidadNoEncontrada extends Error {
  constructor(public override readonly message: string = 'Registro no encontrado', public readonly codigo: string = 'NO_ENCONTRADO') {
    super(message);
    this.name = 'ErrorEntidadNoEncontrada';
  }
}

export class ErrorConflictoConcurrencia extends Error {
  constructor(public override readonly message: string = 'Conflicto de concurrencia: el registro fue modificado', public readonly codigo: string = 'CONFLICTO_CONCURRENCIA') {
    super(message);
    this.name = 'ErrorConflictoConcurrencia';
  }
}

export class ErrorValidacion extends Error {
  constructor(public override readonly message: string, public readonly erroresCampos?: Record<string, string[]>, public readonly codigo: string = 'ERROR_VALIDACION') {
    super(message);
    this.name = 'ErrorValidacion';
  }
}
