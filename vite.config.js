import {defineConfig} from 'vite';

// Publica os arquivos de logo, fundo e selos guardados em /public.
// O index.html continua carregando /src/main.js.
export default defineConfig({
  publicDir: 'public',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
