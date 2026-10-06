import type { Metadata } from 'next';
import './globals.css';
import { ProveedorTema } from '@/proveedores/proveedor-tema';
import { ProveedorConsultas } from '@/proveedores/proveedor-consultas';
import { ProveedorAutenticacion } from '@/proveedores/proveedor-autenticacion';

export const metadata: Metadata = {
  title: 'Gestión Operativa · Los Andes de América',
  description: 'Sistema integral de gestión operativa, finanzas, asistencia, depósito y expedientes.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body>
        <ProveedorTema>
          <ProveedorConsultas>
            <ProveedorAutenticacion>{children}</ProveedorAutenticacion>
          </ProveedorConsultas>
        </ProveedorTema>
      </body>
    </html>
  );
}
