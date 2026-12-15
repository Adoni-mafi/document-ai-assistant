import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    // During development the page comes from Vite (port 5173).
    // Requests starting with /api are passed on to Express (port 3000),
    // so the browser sees one address and no CORS setup is needed.
    // The Host header is left alone, so the server's same-website check works
    proxy: { '/api': { target: 'http://127.0.0.1:3000', changeOrigin: false } },
  },
});
