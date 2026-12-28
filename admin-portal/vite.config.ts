import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig({
  root: __dirname,
  envDir: path.resolve(__dirname, '..'),
  plugins: [react(), tailwindcss()],
  build: {
    outDir: path.resolve(__dirname, '../dist-admin'),
    emptyOutDir: true,
  },
  server: {
    port: 3001,
  },
});
