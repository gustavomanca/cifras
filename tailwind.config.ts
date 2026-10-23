import type { Config } from 'tailwindcss'

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: { stage: { 950: '#09090b', 900: '#15151b', 800: '#22222b' } },
      fontFamily: { display: ['Outfit', 'ui-sans-serif', 'system-ui'] }
    }
  },
  plugins: []
} satisfies Config
