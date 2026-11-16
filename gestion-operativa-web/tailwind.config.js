/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primario: {
          50: '#f0f9ff',
          100: '#e0f2fe',
          200: '#bae6fd',
          300: '#7dd3fc',
          400: '#38bdf8',
          500: '#136f94',
          600: '#0f4c81',
          700: '#0c4a6e',
          800: '#0f294a',
          900: '#0f1d35',
          950: '#0a1424',
        },
        marino: {
          950: 'var(--ds-navy-950)',
          900: 'var(--ds-navy-900)',
          800: 'var(--ds-navy-800)',
          700: 'var(--ds-navy-700)',
        },
        petroleo: {
          800: 'var(--ds-petroleo-800)',
          700: 'var(--ds-petroleo-700)',
          600: 'var(--ds-petroleo-600)',
          100: 'var(--ds-petroleo-100)',
          50: 'var(--ds-petroleo-50)',
        },
        dorado: {
          800: 'var(--ds-dorado-800)',
          700: 'var(--ds-dorado-700)',
          600: 'var(--ds-dorado-600)',
          400: 'var(--ds-dorado-400)',
          100: 'var(--ds-dorado-100)',
          50: 'var(--ds-dorado-50)',
        },
        fondo: 'var(--color-fondo)',
        superficie: 'var(--color-superficie)',
        borde: 'var(--color-borde)',
        'texto-principal': 'var(--color-texto-principal)',
        'texto-secundario': 'var(--color-texto-secundario)',
        'texto-apagado': 'var(--color-texto-apagado)',
        // Tokens semánticos estandarizados con soporte de modo claro y oscuro
        card: {
          DEFAULT: 'var(--color-card)',
          foreground: 'var(--color-card-foreground)',
        },
        background: 'var(--color-background)',
        foreground: 'var(--color-foreground)',
        border: 'var(--color-border)',
        input: 'var(--color-input)',
        ring: 'var(--color-ring)',
        muted: {
          DEFAULT: 'var(--color-muted)',
          foreground: 'var(--color-muted-foreground)',
        },
        popover: {
          DEFAULT: 'var(--color-popover)',
          foreground: 'var(--color-popover-foreground)',
        },
      },
    },
  },
  plugins: [],
};
