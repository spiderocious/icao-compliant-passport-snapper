/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        // Nigeria Immigration green/gold accents + neutral slate base
        brand: {
          50: '#edf7f0',
          100: '#d3ebda',
          200: '#a8d7b6',
          300: '#73bd8b',
          400: '#45a066',
          500: '#1f7a43', // primary NIS green
          600: '#176234',
          700: '#124e2a',
          800: '#0f3e22',
          900: '#0b2e19',
        },
        gold: {
          400: '#e3b23c',
          500: '#c9971f',
        },
      },
      boxShadow: {
        card: '0 1px 2px rgba(16,24,40,0.04), 0 8px 24px rgba(16,24,40,0.06)',
        lift: '0 10px 40px rgba(16,24,40,0.12)',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
        'pulse-ring': {
          '0%': { boxShadow: '0 0 0 0 rgba(31,122,67,0.4)' },
          '70%': { boxShadow: '0 0 0 12px rgba(31,122,67,0)' },
          '100%': { boxShadow: '0 0 0 0 rgba(31,122,67,0)' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.4s ease-out both',
        'pulse-ring': 'pulse-ring 1.6s infinite',
      },
    },
  },
  plugins: [],
}
