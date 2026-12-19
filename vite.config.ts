import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // Relative asset URLs keep the build deployable from a GitHub Pages project path.
  base: './',
  plugins: [react()],
  server: { host: 'localhost', port: 5173, open: false },
});
