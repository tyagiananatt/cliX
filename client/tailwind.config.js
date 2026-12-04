/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      colors: {
        studio: {
          bg: '#09090d',
          panel: '#111118',
          card: '#161621',
          elevated: '#1d1d2b',
          border: '#262638',
          accent: '#7c5cff',
          accentHover: '#8f73ff',
          cyan: '#22d3ee',
          pink: '#f43f5e',
        },
      },
    },
  },
  plugins: [],
};
