export interface RespuestaApiError {
  codigo: string;
  mensaje: string;
  erroresCampos?: Record<string, string[]>;
  solicitudId?: string;
}

export class ErrorApi extends Error {
  constructor(
    public override readonly message: string,
    public readonly codigo: string,
    public readonly status: number,
    public readonly erroresCampos?: Record<string, string[]>,
    public readonly solicitudId?: string,
  ) {
    super(message);
    this.name = 'ErrorApi';
  }
}

export class ClienteApi {
  private static readonly BASE_URL = '/api/v1';

  static async peticion<T>(
    endpoint: string,
    opciones: RequestInit = {},
  ): Promise<T> {
    const url = endpoint.startsWith('http') ? endpoint : `${this.BASE_URL}${endpoint}`;
    const token = typeof window !== 'undefined' ? localStorage.getItem('sesion_token') : null;
    const orgId = typeof window !== 'undefined' ? localStorage.getItem('organizacion_activa_id') : null;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(opciones.headers as Record<string, string>),
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    if (orgId) {
      headers['x-organizacion-id'] = orgId;
    }

    const respuesta = await fetch(url, {
      ...opciones,
      headers,
      credentials: 'include',
    });

    if (respuesta.status === 204) {
      return {} as T;
    }

    const contentType = respuesta.headers.get('content-type');
    if (contentType && contentType.includes('application/json')) {
      const data = await respuesta.json();
      if (!respuesta.ok) {
        let mensajeCompleto = data.mensaje || 'Error en la solicitud';
        if (data.erroresCampos && typeof data.erroresCampos === 'object') {
          const detalles = Object.values(data.erroresCampos)
            .flatMap((v) => (Array.isArray(v) ? v : [v]))
            .filter(Boolean);
          if (detalles.length > 0) {
            mensajeCompleto = `${mensajeCompleto}: ${detalles.join(' | ')}`;
          }
        }
        throw new ErrorApi(
          mensajeCompleto,
          data.codigo || 'ERROR_DESCONOCIDO',
          respuesta.status,
          data.erroresCampos,
          data.solicitudId,
        );
      }
      return data as T;
    }

    if (!respuesta.ok) {
      const texto = await respuesta.text();
      throw new ErrorApi(texto || 'Error en la solicitud', 'ERROR_HTTP', respuesta.status);
    }

    return (await respuesta.text()) as unknown as T;
  }

  static get<T>(endpoint: string, params?: Record<string, any>): Promise<T> {
    let url = endpoint;
    if (params) {
      const query = new URLSearchParams();
      for (const [clave, valor] of Object.entries(params)) {
        if (valor !== undefined && valor !== null && valor !== '') {
          query.append(clave, String(valor));
        }
      }
      const qs = query.toString();
      if (qs) url += `?${qs}`;
    }
    return this.peticion<T>(url, { method: 'GET' });
  }

  static post<T>(endpoint: string, body?: any, opcionesExtra: RequestInit = {}): Promise<T> {
    return this.peticion<T>(urlSinDobleBarra(endpoint), {
      ...opcionesExtra,
      method: 'POST',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  }

  static patch<T>(endpoint: string, body?: any): Promise<T> {
    return this.peticion<T>(urlSinDobleBarra(endpoint), {
      method: 'PATCH',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  }

  static put<T>(endpoint: string, body?: any): Promise<T> {
    return this.peticion<T>(urlSinDobleBarra(endpoint), {
      method: 'PUT',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  }

  static delete<T>(endpoint: string, body?: any): Promise<T> {
    return this.peticion<T>(urlSinDobleBarra(endpoint), {
      method: 'DELETE',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  }

  static async obtenerBlob(endpoint: string): Promise<Blob> {
    const url = endpoint.startsWith('http') ? endpoint : `${this.BASE_URL}${endpoint}`;
    const token = typeof window !== 'undefined' ? localStorage.getItem('sesion_token') : null;
    const orgId = typeof window !== 'undefined' ? localStorage.getItem('organizacion_activa_id') : null;

    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (orgId) headers['x-organizacion-id'] = orgId;

    const respuesta = await fetch(url, {
      method: 'GET',
      headers,
      credentials: 'include',
    });

    if (!respuesta.ok) {
      const errTexto = await respuesta.text().catch(() => '');
      throw new ErrorApi(errTexto || 'No se pudo obtener el archivo binario', 'ERROR_BLOB', respuesta.status);
    }

    return await respuesta.blob();
  }
}

function urlSinDobleBarra(url: string): string {
  return url;
}
