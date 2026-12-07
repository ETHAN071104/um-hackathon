import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    rollupOptions: { input: { retriever: 'index.html', umate: 'umate.html' } },
  },
  server: {
    host: '127.0.0.1',
    port: Number(process.env.RETRIEVER_DEV_PORT ?? 5173),
    strictPort: true,
    proxy: {
      '/api/': `http://127.0.0.1:${Number(process.env.RETRIEVER_HTTP_PORT ?? 8080)}`,
    },
  },
});
