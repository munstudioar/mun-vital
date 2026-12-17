/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['"Jost Variable"', 'system-ui', 'sans-serif'] },
      colors: {
        paper: '#EEEEEC',
        ink: { DEFAULT: '#151517', soft: '#5E5E66', mute: '#9A9AA2' }
      },
      borderRadius: { orb: '30px' },
      boxShadow: {
        glass: '0 1px 0 rgba(255,255,255,.7) inset, 0 10px 30px -12px rgba(20,20,30,.18)',
        orb: '0 30px 60px -30px rgba(20,20,40,.35)'
      }
    }
  },
  plugins: []
}
