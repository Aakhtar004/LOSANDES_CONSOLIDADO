import { BadRequestException } from '@nestjs/common';
import * as dns from 'dns';
import * as net from 'net';

export interface OpcionesValidacionEndpointIa {
  permitirHostLocal?: boolean;
}

const HEADERS_PROHIBIDOS = new Set([
  'host',
  'cookie',
  'set-cookie',
  'content-length',
  'transfer-encoding',
  'connection',
  'keep-alive',
  'upgrade',
  'proxy-authorization',
  'x-forwarded-for',
  'x-real-ip',
]);

function ipv4AEntero(ip: string): number {
  const partes = ip.split('.').map((p) => Number(p));
  if (partes.length !== 4 || partes.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return 0;
  }
  return ((partes[0] << 24) | (partes[1] << 16) | (partes[2] << 8) | partes[3]) >>> 0;
}

export function esIpPrivadaOReservada(ip: string): { bloqueada: boolean; esLoopback: boolean } {
  const limpia = (ip || '').trim().toLowerCase();
  if (!limpia) return { bloqueada: true, esLoopback: false };

  // Map IPv4-mapped IPv6 (::ffff:127.0.0.1)
  if (limpia.startsWith('::ffff:')) {
    return esIpPrivadaOReservada(limpia.slice(7));
  }

  if (net.isIPv4(limpia)) {
    const v = ipv4AEntero(limpia);
    const b0 = (v >>> 24) & 0xff;
    const b1 = (v >>> 16) & 0xff;

    const esLoopback = b0 === 127; // 127.0.0.0/8
    const esPrivada =
      b0 === 10 || // 10.0.0.0/8
      (b0 === 172 && b1 >= 16 && b1 <= 31) || // 172.16.0.0/12
      (b0 === 192 && b1 === 168) || // 192.168.0.0/16
      (b0 === 169 && b1 === 254) || // 169.254.0.0/16 link-local & AWS/GCP metadata
      b0 === 0 || // 0.0.0.0/8
      (b0 === 100 && b1 >= 64 && b1 <= 127) || // 100.64.0.0/10 CGNAT
      b0 >= 224; // multicast / reserved
    return { bloqueada: esPrivada || esLoopback, esLoopback };
  }

  if (net.isIPv6(limpia)) {
    const esLoopback = limpia === '::1';
    const esPrivada =
      esLoopback ||
      limpia === '::' ||
      limpia.startsWith('fc') ||
      limpia.startsWith('fd') || // fc00::/7 ULA
      limpia.startsWith('fe8') ||
      limpia.startsWith('fe9') ||
      limpia.startsWith('fea') ||
      limpia.startsWith('feb') || // fe80::/10 link-local
      limpia.startsWith('ff'); // multicast
    return { bloqueada: esPrivada, esLoopback };
  }

  return { bloqueada: true, esLoopback: false };
}

function esHostnameLoopbackLiteral(host: string): boolean {
  const h = host.toLowerCase();
  return h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === '[::1]';
}

export class SeguridadEndpointIaUtil {
  /**
   * Valida sintaxis, esquema, credenciales embebidas, hosts reservados e IPs literales privadas/loopback
   * sin realizar resolución DNS externa (fail-closed síncrono).
   */
  static validarEstructuraEndpointSeguroIa(
    urlStr: string,
    opciones: OpcionesValidacionEndpointIa = {},
  ): { url: URL; requiereDns: boolean } {
    const cruda = (urlStr || '').trim();
    if (!cruda || cruda.length > 512) {
      throw new BadRequestException('Endpoint de IA inválido o vacío.');
    }
    if (/[\s\r\n\0]/.test(cruda)) {
      throw new BadRequestException('El endpoint contiene caracteres no permitidos.');
    }

    let url: URL;
    try {
      url = new URL(cruda);
    } catch {
      throw new BadRequestException('Formato de URL del endpoint de IA inválido.');
    }

    const host = url.hostname.toLowerCase();
    const esLoopbackNombre = esHostnameLoopbackLiteral(host);
    const permitirLocal = Boolean(opciones.permitirHostLocal);

    if (url.protocol === 'https:') {
      // HTTPS permitido salvo hosts internos prohibidos
    } else if (url.protocol === 'http:') {
      if (!permitirLocal || !esLoopbackNombre) {
        throw new BadRequestException(
          'Por seguridad se exige protocolo HTTPS. HTTP únicamente está permitido para localhost/127.0.0.1 cuando autoriza explícitamente host local.',
        );
      }
    } else {
      throw new BadRequestException(
        `Protocolo «${url.protocol}» rechazado por política anti-SSRF. Utilice únicamente HTTPS.`,
      );
    }

    if (url.username || url.password) {
      throw new BadRequestException('No se permiten credenciales embebidas en la URL del endpoint.');
    }

    // Bloquear metadata endpoints y dominios internos
    if (
      host === '169.254.169.254' ||
      host === 'metadata.google.internal' ||
      host.endsWith('.internal') ||
      host.endsWith('.local')
    ) {
      if (!(permitirLocal && esLoopbackNombre)) {
        throw new BadRequestException(
          `El destino «${host}» está bloqueado por política de prevención SSRF.`,
        );
      }
    }

    // Validación si hostname es literal IP (IPv4 o IPv6 con/sin corchetes)
    const hostSinCorchetes = host.replace(/^\[|\]$/g, '');
    if (net.isIP(hostSinCorchetes)) {
      const checkIp = esIpPrivadaOReservada(hostSinCorchetes);
      if (checkIp.bloqueada && !(permitirLocal && checkIp.esLoopback)) {
        throw new BadRequestException(
          `Dirección IP privada/reservada «${host}» bloqueada por prevención SSRF.`,
        );
      }
      return { url, requiereDns: false };
    }

    if (esLoopbackNombre) {
      if (!permitirLocal) {
        throw new BadRequestException(
          'Host local (localhost/127.0.0.1) bloqueado salvo autorización explícita para modelos locales.',
        );
      }
      return { url, requiereDns: false };
    }

    return { url, requiereDns: true };
  }

  /**
   * Valida estrictamente cualquier URL externa o local para evitar SSRF, acceso a metadata cloud,
   * esquemas inseguros (file://, javascript:, ftp:) o redirecciones a red interna vía DNS rebinding.
   */
  static async validarEndpointSeguroIa(
    urlStr: string,
    opciones: OpcionesValidacionEndpointIa = {},
  ): Promise<URL> {
    const { url, requiereDns } = SeguridadEndpointIaUtil.validarEstructuraEndpointSeguroIa(
      urlStr,
      opciones,
    );
    if (!requiereDns) {
      return url;
    }

    const host = url.hostname.toLowerCase();

    // Resolver DNS para evitar DNS rebinding hacia IPs privadas o metadata
    try {
      const registros = await dns.promises.lookup(host, { all: true });
      if (!registros || registros.length === 0) {
        throw new BadRequestException(`No fue posible resolver el dominio «${host}».`);
      }
      for (const reg of registros) {
        const chk = esIpPrivadaOReservada(reg.address);
        if (chk.bloqueada) {
          throw new BadRequestException(
            `El dominio «${host}» resuelve hacia una red privada o reservada y fue bloqueado (SSRF).`,
          );
        }
      }
    } catch (err: any) {
      if (err instanceof BadRequestException) throw err;
      throw new BadRequestException(
        `No se pudo verificar el DNS del endpoint «${host}» de forma segura.`,
      );
    }

    return url;
  }

  static sanitizarHeadersPersonalizados(
    headers?: Record<string, string> | null,
  ): Record<string, string> {
    if (!headers || typeof headers !== 'object') return {};
    const salida: Record<string, string> = {};
    for (const [claveRaw, valRaw] of Object.entries(headers)) {
      const clave = String(claveRaw || '').trim();
      const val = String(valRaw ?? '').trim();
      if (!clave || !val) continue;
      if (/[\r\n\0]/.test(clave) || /[\r\n\0]/.test(val)) {
        throw new BadRequestException(`Cabecera personalizada inválida («${clave}»).`);
      }
      if (!/^[A-Za-z0-9-]+$/.test(clave)) {
        throw new BadRequestException(`Nombre de cabecera no permitido («${clave}»).`);
      }
      if (HEADERS_PROHIBIDOS.has(clave.toLowerCase())) {
        throw new BadRequestException(`La cabecera «${clave}» está restringida por seguridad.`);
      }
      salida[clave] = val.slice(0, 512);
    }
    return salida;
  }

  static redactarSecretosTexto(texto: string): string {
    if (!texto) return '';
    return String(texto)
      .replace(/\b(nvapi-[A-Za-z0-9_-]{8,})/g, 'nvapi-••••[REDACTADO]')
      .replace(/\b(sk-ant-[A-Za-z0-9_-]{8,})/g, 'sk-ant-••••[REDACTADO]')
      .replace(/\b(sk-or-[A-Za-z0-9_-]{8,})/g, 'sk-or-••••[REDACTADO]')
      .replace(/\b(sk-[A-Za-z0-9_-]{10,})/g, 'sk-••••[REDACTADO]')
      .replace(/\b(AIza[0-9A-Za-z_-]{10,})/g, 'AIza••••[REDACTADO]')
      .replace(/\b(gsk_[A-Za-z0-9_-]{10,})/g, 'gsk_••••[REDACTADO]')
      .replace(/\b(xai-[A-Za-z0-9_-]{10,})/g, 'xai-••••[REDACTADO]')
      .replace(/\b(hf_[A-Za-z0-9_-]{10,})/g, 'hf_••••[REDACTADO]')
      .replace(/Bearer\s+[A-Za-z0-9._-]{10,}/gi, 'Bearer ••••[REDACTADO]')
      .replace(/([?&]key=)[^&\s]+/gi, '$1••••[REDACTADO]');
  }
}
