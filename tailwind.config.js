/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F5F4F0',
        surface: '#FFFFFF',
        hairline: '#E4E1D9',
        ink: {
          900: '#0E2033',
          800: '#183149',
          700: '#26445E',
          500: '#5B7186',
          400: '#8496A6',
          300: '#A9B7C3',
        },
        teal: {
          50: '#EAF6F6',
          100: '#CFEAEA',
          400: '#3FA0A6',
          500: '#17838C',
          600: '#0E6A73',
          700: '#0A5158',
        },
        cobalt: {
          50: '#EBF1F9',
          100: '#D3E1F1',
          400: '#4E85C4',
          500: '#2C63A5',
          600: '#1F4C85',
        },
        ember: {
          50: '#FDF1E9',
          100: '#F9DDC9',
          400: '#E08B4E',
          500: '#CE6B2C',
          600: '#A9511C',
        },
        moss: {
          400: '#68A46B',
          500: '#4A8A4E',
        },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'Helvetica Neue', 'Arial', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'Liberation Mono', 'monospace'],
      },
      fontSize: {
        '2xs': ['0.6875rem', { lineHeight: '1rem' }],
      },
      boxShadow: {
        card: '0 1px 2px rgba(14, 32, 51, 0.04), 0 1px 3px rgba(14, 32, 51, 0.03)',
        lift: '0 2px 4px rgba(14, 32, 51, 0.05), 0 8px 24px rgba(14, 32, 51, 0.07)',
      },
      letterSpacing: {
        label: '0.09em',
      },
    },
  },
  plugins: [],
};
