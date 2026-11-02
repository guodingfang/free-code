import { createViteConfig } from '@internal/vite-config';
import { defineConfig, loadEnv } from 'vite';

/** 网关默认地址；用 VITE_PROXY_TARGET 覆盖（见 .env） */
const DEFAULT_PROXY_TARGET = 'http://192.168.9.123:8080';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, __dirname, '');

  return createViteConfig({
    dirname: __dirname,
    port: 9540,
    server: {
      proxy: {
        '/api': {
          // 正式后端（Spring Cloud 网关）
          target: env.VITE_PROXY_TARGET || DEFAULT_PROXY_TARGET,
          changeOrigin: true,
        },
      },
    },
  });
});
