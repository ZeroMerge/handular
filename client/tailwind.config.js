import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const toPosix = (p) => p.replace(/\\/g, '/');

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    toPosix(path.join(__dirname, 'index.html')),
    toPosix(path.join(__dirname, 'src/**/*.{js,ts,jsx,tsx}')),
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
    './client/index.html',
    './client/src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Inter Tight"', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', 'sans-serif'],
        mono: ['"Inter Tight"', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', 'sans-serif'],
      },
      colors: {
        cloudflare: {
          blue: '#0051c3',
          hover: '#0043a8',
          subtle: '#eaf2fd',
          orange: '#f38020',
        },
      },
      borderRadius: {
        '2xl': '16px',
        xl: '12px',
        lg: '10px',
      },
    },
  },
  plugins: [],
};
