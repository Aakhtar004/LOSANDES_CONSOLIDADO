import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const ahora = new Date();
  const fecha = ahora.toLocaleDateString('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const hora = ahora.toLocaleTimeString('es-PE', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });

  // Extraer IP de quien se conecta (sea por túnel o red local)
  const ipCliente =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('cf-connecting-ip') ||
    '127.0.0.1';

  const metodo = request.method;
  const ruta = request.nextUrl.pathname;

  console.log(`[${fecha} ${hora}] [IP: ${ipCliente}] ${metodo} ${ruta}`);

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Capturar todas las peticiones a páginas y APIs,
     * ignorando archivos internos de compilación e imágenes para no saturar la consola.
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
};
