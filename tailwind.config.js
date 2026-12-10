/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        border: 'var(--ui-border)',
        background: 'var(--ui-bg)',
        foreground: 'var(--ui-fg)',
      },
    },
  },
  plugins: [],
}
