/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Leaf green. White text on brand-700 meets WCAG AA.
        brand: {
          50: '#f1f8f3', 100: '#dcefe2', 200: '#bbdfc7', 300: '#8cc7a1', 400: '#55a874',
          500: '#2f8c55', 600: '#1f7343', 700: '#175c36', 800: '#13492c', 900: '#0f3b25',
        },
      },
      fontFamily: {
        sans: ['"Noto Sans Tamil"', '"Noto Sans Devanagari"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
