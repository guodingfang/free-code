import { createViteConfig } from '@internal/vite-config';

export default createViteConfig({
  dirname: __dirname,
  port: 9540,
  server: {
    proxy: {
      '/api': {
        // 正式后端（Spring Cloud 网关）。回切 mock：改回 http://localhost:4000
        target: 'http://192.168.9.147:8080',
        changeOrigin: true,
      },
    },
  },
});
