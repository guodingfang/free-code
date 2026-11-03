import { createViteConfig } from '@internal/vite-config';
import { defineConfig, loadEnv } from 'vite';
import qiankun from 'vite-plugin-qiankun';

const DEFAULT_PROXY_TARGET = 'http://192.168.9.123:8080';

const MICRO_APP_NAME = 'free-code-renderer';

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, __dirname, '');
  const microOrigin = (env.VITE_MICRO_ORIGIN || '').trim().replace(/\/+$/, '');
  if (command === 'build' && !microOrigin) {
    console.warn('[renderer-micro] 未设置 VITE_MICRO_ORIGIN：生产入口会指向相对根路径，只能独立部署在源根');
  }
  const shared = createViteConfig({
    dirname: __dirname,
    port: 9542,
    plugins: [qiankun(MICRO_APP_NAME, { useDevMode: true })],
    server: {
      origin: microOrigin || undefined,
      proxy: {
        '/api': {
          target: env.VITE_PROXY_TARGET || DEFAULT_PROXY_TARGET,
          changeOrigin: true,
        },
      },
    },
  });

  return {
    ...shared,
    base: command === 'build' ? `${microOrigin || ''}/` : '/',
  };
});
