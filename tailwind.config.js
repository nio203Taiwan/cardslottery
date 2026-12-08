/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './App.tsx', './components/**/*.tsx'],
  theme: {
    extend: {
      fontFamily: {
        serif: ['"Noto Serif TC"', 'serif'],
        sans: ['"Noto Sans TC"', 'system-ui', 'sans-serif'],
      },
      colors: {
        pine: { DEFAULT: '#1f3a2c', 2: '#2f4b3c', 3: '#3f6150' },
        brick: { DEFAULT: '#b0473b', dark: '#8e362c' },
        gold: '#d4b06a',
        cream: '#f8f3e8',
      },
    },
  },
  plugins: [],
};
