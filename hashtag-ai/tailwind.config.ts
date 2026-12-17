import type { Config } from 'tailwindcss';
export default {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: '#1451BA', 50: '#F3F8FF', 100: '#E3EEFF', 200: '#C5DAFB', 300: '#94B9F2', 400: '#5B8FE0', 500: '#2F6BD0', 600: '#1451BA', 700: '#0F4199', 800: '#0E3577', 900: '#112F52' },
        ink: { DEFAULT: '#112F52', soft: '#3D5573', muted: '#6B7F99' },
        line: '#D9E4F2',
      },
      fontFamily: { sans: ['"Inter Variable"', 'Inter', 'system-ui', 'sans-serif'] },
      boxShadow: { card: '0 1px 2px rgba(17,47,82,.04), 0 4px 16px rgba(17,47,82,.06)', pop: '0 12px 40px rgba(17,47,82,.16)' },
      borderRadius: { xl: '14px', '2xl': '18px' },
    },
  },
  plugins: [],
} satisfies Config;
