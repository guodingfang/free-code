import { createViteConfig } from '@internal/vite-config';
import { defineConfig, loadEnv, mergeConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import monacoEditorPlugin from 'vite-plugin-monaco-editor';
import path from 'path';

/** 网关默认地址；用 VITE_PROXY_TARGET 覆盖（见 .env） */
const DEFAULT_PROXY_TARGET = 'http://192.168.9.147:8080';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, __dirname, '');

  const baseConfig = createViteConfig({
    dirname: __dirname,
    port: 9538,
    server: {
      proxy: {
        '/api': {
          // 正式后端（Spring Cloud 网关）
          target: env.VITE_PROXY_TARGET || DEFAULT_PROXY_TARGET,
          changeOrigin: true,
        },
      },
    },
    plugins: [
      // Tailwind v4：CSS-first 配置见 src/style/tailwind.css（只引 theme/utilities，不引 preflight）
      tailwindcss(),
      monacoEditorPlugin({
        languageWorkers: ['editorWorkerService', 'json', 'css', 'html', 'typescript'],
      }),
    ],
  });

  return mergeConfig(baseConfig, {
    resolve: {
      alias: {
        // 绕过 @free-code/ui 的 exports 限制，直接指向源码，实现 monaco 的按需加载
        '@free-code/ui/src': path.resolve(__dirname, '../../packages/ui/src'),
      },
    },
    optimizeDeps: {
      include: [
        'monaco-editor',
        'echarts',
        'vxe-table',
        'vxe-pc-ui',
        'vue-element-plus-x',
        'element-plus',
        '@vueuse/core',
        'lodash-es',
        '@vue-flow/core',
        '@vue-flow/background',
        '@vue-flow/controls',
        '@vue-flow/minimap',
      ],
    },
  });
});
