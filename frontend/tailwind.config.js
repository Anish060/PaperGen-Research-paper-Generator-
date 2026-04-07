/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'brand': {
          'dark': '#0a0a0c',
          'card': 'rgba(23, 23, 27, 0.7)',
          'primary': '#7c3aed',
          'secondary': '#ff4d94',
          'accent': '#00f2fe',
        },
        'glass': {
          'bg': 'rgba(255, 255, 255, 0.03)',
          'border': 'rgba(255, 255, 255, 0.1)',
        }
      },
      fontFamily: {
        'inter': ['Inter', 'sans-serif'],
        'outfit': ['Outfit', 'sans-serif'],
      },
      backdropBlur: {
        'xs': '2px',
        'xl': '24px',
      },
    },
  },
  plugins: [],
}
