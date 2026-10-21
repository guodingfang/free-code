import { createViteConfig } from '@internal/vite-config';
import { mergeConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import monacoEditorPlugin from 'vite-plugin-monaco-editor';
import path from 'path';

const baseConfig = createViteConfig({
  dirname: __dirname,
  port: 9538,
  server: {
    proxy: {
      '/api': {
        // 正式后端（Spring Cloud 网关）
        target: 'http://192.168.9.147:8080',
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

export default mergeConfig(baseConfig, {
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
  build: {
    rollupOptions: {
      output: {
        // 用 Rolldown 原生 codeSplitting 替代共享的 manualChunks（等价拆分），
        // 关键点：includeDependenciesRecursively 默认 true 会把 vite 的
        // `\0vite/preload-helper.js` 递归吞进 monaco_editor 组，导致入口静态
        // import 它、monaco 被首屏强制加载。设为 false 后 preload 助手回到
        // 独立的共享 chunk，monaco 只在打开 CodeEditor 时才按需下载。
        codeSplitting: {
          includeDependenciesRecursively: false,
          groups: [
            {
              name: (id: string) => {
                if (!id.includes('node_modules')) return null;
                if (id.includes('vue') || id.includes('pinia') || id.includes('vue-router')) return 'vue';
                if (id.includes('element-plus') || id.includes('@element-plus')) return 'element';
                if (id.includes('monaco-editor')) return 'monaco_editor';
                if (id.includes('vue3-dnd')) return 'dnd';
                if (id.includes('@vue-flow')) return 'vue_flow';
                return null;
              },
            },
          ],
        },
      },
    },
  },
});
