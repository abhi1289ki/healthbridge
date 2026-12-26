/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Primary trustworthy medical blue palette
        brand: {
          50: '#EAF3FF',
          100: '#D5E7FF',
          200: '#B0D0FF',
          300: '#7FB2FF',
          400: '#4E94F7',
          500: '#2878E5', // Secondary blue
          600: '#1259C3', // Primary blue
          700: '#0E48A1',
          800: '#0C3A82',
          900: '#17324D', // Dark navy text
        },
        // Remap navy & teal utility scales to the unified accessible blue theme
        // so every existing page automatically matches the new design vision
        navy: {
          950: '#0F2438',
          900: '#17324D',
          800: '#1E4062',
          700: '#26507A',
          600: '#356594',
          100: '#E2ECF7',
          50: '#F2F6FB',
        },
        teal: {
          50: '#EAF3FF',
          100: '#D5E7FF',
          200: '#B0D0FF',
          300: '#7FB2FF',
          400: '#4E94F7',
          500: '#2878E5',
          600: '#1259C3',
          700: '#0E48A1',
          800: '#0C3A82',
          900: '#17324D',
        },
      },
      fontFamily: {
        sans: ['Inter', '"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 3px rgba(23, 50, 77, 0.05), 0 8px 24px -14px rgba(18, 89, 195, 0.14)',
        elevated: '0 4px 14px rgba(23, 50, 77, 0.08), 0 20px 40px -16px rgba(18, 89, 195, 0.2)',
      },
    },
  },
  plugins: [],
};
