export type UUID = string;
export type DecimalTexto = string;
export type EnteroGrandeTexto = string;
export type FechaIso8601 = string;
export type FechaLocal = string;

export interface ContextoUsuario {
  usuarioId: UUID;
  organizacionId: UUID;
  correo: string;
  nombreCompleto: string;
  roles: string[];
  permisos: Array<{ modulo: string; accion: string; alcance: 'propios' | 'todos' }>;
  solicitudId: string;
}

export interface ResultadoPaginado<T> {
  elementos: T[];
  total: number;
  pagina: number;
  limite: number;
  totalPaginas: number;
}
