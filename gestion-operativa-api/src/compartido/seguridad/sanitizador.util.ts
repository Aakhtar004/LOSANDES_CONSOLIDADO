export class UtilSanitizador {
  private static readonly CLAVES_SECRETAS = new Set([
    'hash_contrasena',
    'hash_token',
    'contrasena',
    'contrasenaActual',
    'contrasenaNueva',
    'token',
    'secreto',
    'clave_privada',
    'firma_privada',
    'cookie',
  ]);

  static sanitizarObjeto(objeto: any): any {
    if (objeto === null || objeto === undefined) return objeto;
    if (typeof objeto !== 'object') return objeto;
    if (Array.isArray(objeto)) {
      return objeto.map((item) => this.sanitizarObjeto(item));
    }

    const resultado: Record<string, any> = {};
    for (const [clave, valor] of Object.entries(objeto)) {
      if (this.CLAVES_SECRETAS.has(clave)) {
        resultado[clave] = '[REDACTADO]';
      } else if (typeof valor === 'object' && valor !== null) {
        resultado[clave] = this.sanitizarObjeto(valor);
      } else {
        resultado[clave] = valor;
      }
    }
    return resultado;
  }

  static neutralizarCsv(valor: string | number | null | undefined): string {
    if (valor === null || valor === undefined) return '';
    const texto = String(valor);
    if (/^[=+\-@\t\r]/.test(texto)) {
      return `'${texto.replace(/"/g, '""')}`;
    }
    return texto.replace(/"/g, '""');
  }
}
