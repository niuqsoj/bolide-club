import { defineConfig } from 'vite';

export default defineConfig({
  // Relative asset URLs keep the static build portable to GitHub Pages project sites.
  base: './',
  server: { host: '127.0.0.1', port: 5199, strictPort: true },
  preview: { host: '0.0.0.0', port: 5205, strictPort: true },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
} as any);
