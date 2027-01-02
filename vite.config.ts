import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => ({
  // GitHub Pages serves the app from /FIVEFOLD/; Azure serves it from the domain root.
  base: mode === 'azure' ? '/' : '/FIVEFOLD/',
  plugins: [react()],
}));
