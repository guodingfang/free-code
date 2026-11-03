import { createViteConfig } from '@internal/vite-config';
import { defineConfig, loadEnv } from 'vite';

const DEFAULT_PROXY_TARGET = 'http://192.168.9.123:8080';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, __dirname, '');

  return createViteConfig({
    dirname: __dirname,
    port: 9540,
    server: {
      proxy: {
        '/api': {
          target: env.VITE_PROXY_TARGET || DEFAULT_PROXY_TARGET,
          changeOrigin: true,
        },
      },
    },
  });
});
