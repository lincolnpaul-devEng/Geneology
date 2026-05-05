/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        base: '#0B0E14',
        panel: '#161B22',
        borderLight: '#30363D',
        indigo: '#6366F1',
        emerald: '#10B981',
        amber: '#F59E0B',
        textMain: '#F0F6FC',
        textMuted: '#8B949E'
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        display: ['Outfit', 'sans-serif']
      }
    },
  },
  plugins: [],
}
