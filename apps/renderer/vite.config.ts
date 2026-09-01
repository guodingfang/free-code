import { createViteConfig } from '@internal/vite-config';

export default createViteConfig({
  dirname: __dirname,
  port: 9540,
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:4000',
        changeOrigin: true,
      },
    },
  },
});
