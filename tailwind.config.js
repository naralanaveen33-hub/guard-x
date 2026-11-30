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
        guardx: {
          white: '#FFFFFF',
          black: '#111111',
          orange: '#FF8A00',
          orangeHover: '#E67C00',
          grey: '#F2F2F2',
          darkSurface: '#181818',
          darkBorder: '#262626',
          lightSurface: '#F2F2F2',
          lightBorder: '#E5E5E5',
          textMutedDark: '#888888',
          textMutedLight: '#666666',
        }
      },
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Display"',
          '"SF Pro Text"',
          '"Helvetica Neue"',
          'sans-serif',
        ],
        mono: [
          '"SF Mono"',
          'Menlo',
          'Consolas',
          'monospace',
        ],
      },
    },
  },
  plugins: [],
}
