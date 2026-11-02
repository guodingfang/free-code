import { createViteConfig } from '@internal/vite-config';
import { defineConfig, loadEnv } from 'vite';
import path from 'node:path';

/** 网关默认地址；用 VITE_PROXY_TARGET 覆盖（见 .env） */
const DEFAULT_PROXY_TARGET = 'http://192.168.9.123:8080';

/**
 * 页面作为乾坤子应用时的产物：ESM 入口 + 动态 chunk，入口 HTML 走 classic loader。
 * 不能出 UMD 单文件：renderer 的 echarts / vxe 都是动态 import，UMD 会强制内联成数 MB。
 */
export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, __dirname, '');
  const shared = createViteConfig({
    dirname: __dirname,
    port: 9542,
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

  return {
    ...shared,
    // 生产产物由父应用按相对路径加载；dev harness 仍走根路径，相对 base 会让 /@vite/client 404
    base: command === 'build' ? './' : '/',
    build: {
      ...shared.build,
      outDir: 'dist',
      emptyOutDir: true,
      cssCodeSplit: false,
      lib: {
        entry: path.resolve(__dirname, 'src/entry.tsx'),
        formats: ['es'],
        fileName: () => 'entry.js',
        cssFileName: 'entry',
      },
      rollupOptions: {
        ...shared.build?.rollupOptions,
        output: {
          ...shared.build?.rollupOptions?.output,
          entryFileNames: 'entry.js',
          chunkFileNames: 'chunks/[name]-[hash].js',
          // CSS 固定在根目录的 entry.css：rolldown 下 lib.cssFileName 不生效，
          // 交给 assetFileNames 也不能带 hash，否则 index.html 里写死的链接会 404。
          assetFileNames: (assetInfo) =>
            assetInfo.name?.endsWith('.css') ? 'entry.css' : 'static/[name]-[hash][extname]',
        },
      },
    },
  };
});
