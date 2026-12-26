import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  // Caminhos relativos: o build funciona em qualquer subpasta, como no GitHub Pages.
  base: './',
  plugins: [tailwindcss()],
  // IPv4 explícito: no WSL2, `localhost` pode virar ::1 e não chegar ao navegador do Windows.
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
});
