/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,jsx}',
    './components/**/*.{js,jsx}',
    './lib/**/*.{js,jsx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        base: '#0E1116',
        surface: '#171B24',
        surface2: '#1E2330',
        brass: {
          DEFAULT: '#C9A227',
          soft: '#E3C566',
          deep: '#8F7318',
        },
        emerald2: '#2F6F62',
        rust: '#B23B3B',
        ink: {
          DEFAULT: '#EDEAE2',
          dim: '#9AA0AC',
        },
        line: '#2A2F3B',
      },
      fontFamily: {
        display: ['var(--font-fraunces)', 'Georgia', 'serif'],
        sans: ['var(--font-manrope)', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 10px 30px -12px rgba(0,0,0,0.55)',
        lift: '0 18px 44px -16px rgba(0,0,0,0.65)',
        brassGlow: '0 0 0 1px rgba(201,162,39,0.35), 0 8px 30px -8px rgba(201,162,39,0.35)',
      },
      keyframes: {
        riseIn: {
          '0%': { opacity: '0', transform: 'translateY(14px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        tickerScroll: {
          '0%': { transform: 'translateX(0)' },
          '100%': { transform: 'translateX(-50%)' },
        },
        pulseSoft: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.55' },
        },
        spinSlow: { to: { transform: 'rotate(360deg)' } },
        orbBreathe: {
          '0%, 100%': { transform: 'scale(1)', opacity: '0.85' },
          '50%': { transform: 'scale(1.18)', opacity: '1' },
        },
      },
      animation: {
        riseIn: 'riseIn .55s cubic-bezier(.22,.9,.28,1) both',
        ticker: 'tickerScroll 28s linear infinite',
        pulseSoft: 'pulseSoft 2s ease-in-out infinite',
        spinSlow: 'spinSlow 1.1s linear infinite',
        orb: 'orbBreathe 1.6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
