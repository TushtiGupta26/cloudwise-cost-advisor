/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        canvas: 'var(--bg-canvas)',
        surface: 'var(--bg-surface)',
        'surface-raised': 'var(--bg-surface-raised)',
        border: 'var(--border-color)',
        ink: 'var(--text-primary)',
        'ink-muted': 'var(--text-muted)',
        brand: 'var(--color-brand)',
        'brand-soft': 'var(--color-brand-soft)',
      },
    },
  },
  plugins: [],
};
