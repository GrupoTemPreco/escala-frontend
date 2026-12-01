/** @type {import('tailwindcss').Config} */

// As cores usadas na Escala vêm de variáveis CSS (src/index.css) para ter tema escuro e claro.
// O tema é escolhido pelo Hub (data-tema="claro" no <html>); o padrão é escuro.
const FAMILIAS = ['gray', 'blue', 'amber', 'emerald', 'purple', 'red'];
const TONS = ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'];

const cores = Object.fromEntries(
  FAMILIAS.map((f) => [f, Object.fromEntries(TONS.map((t) => [t, `rgb(var(--c-${f}-${t}) / <alpha-value>)`]))])
);

export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ...cores,
        white: 'rgb(var(--c-white) / <alpha-value>)',
      },
    },
  },
  plugins: [],
};
