/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    './index.html',
    './src/**/*.{js,jsx,ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: '#14213d',
          50: '#eef2f9',
          100: '#d7e0f0',
          700: '#1c2e54',
          800: '#14213d',
          900: '#0d1629',
        },
        royal: {
          DEFAULT: '#0b3d91',
          50: '#eff5ff',
          100: '#dbe8fe',
          600: '#0b3d91',
          700: '#093175',
        },
      },
      fontFamily: {
        sans: [
          'Inter',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
      },
      boxShadow: {
        soft: '0 2px 12px -2px rgba(20, 33, 61, 0.06), 0 1px 4px -1px rgba(20, 33, 61, 0.04)',
        card: '0 4px 20px -4px rgba(20, 33, 61, 0.08), 0 2px 6px -2px rgba(20, 33, 61, 0.04)',
      },
    },
  },
  plugins: [],
}
