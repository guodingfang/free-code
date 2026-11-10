import { createViteConfig } from '@internal/vite-config';
import { defineConfig, loadEnv, mergeConfig } from 'vite';

const DEFAULT_PROXY_TARGET = 'http://192.168.9.123:8080';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, __dirname, '');

  const baseConfig = createViteConfig({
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
    // CodeEditor 的 monaco 只在编辑器里用，renderer 首屏不需要；避免启动时预构建整包 + 语言包。
    optimizeDeps: {
      exclude: ['monaco-editor'],
    },
  });

  const merged = mergeConfig(baseConfig, {
    build: {
      rollupOptions: {
        output: {},
      },
    },
  });

  // renderer 页面里哪些 EP 组件被用是运行期才知道的；element 组会把懒加载组件用到的 EP
  // 也塞进首屏共享 chunk（实测首屏 875KB → 458KB），所以这里只保留 vue / dnd 两个组。
  // 必须在 mergeConfig 之后整体赋值：深合并会把共享配置里的 element 组保留下来。
  (merged.build!.rollupOptions!.output as Record<string, unknown>).codeSplitting = {
    groups: [
      {
        name: 'vue',
        test: /[\\/]node_modules[\\/](?:vue|@vue|pinia|vue-router|vue-demi)[\\/]/,
        priority: 30,
      },
      {
        name: 'dnd',
        test: /[\\/]node_modules[\\/](?:vue3-dnd|react-dnd(?:[^\\/]*)|dnd-core)[\\/]/,
        priority: 10,
      },
    ],
  };
  return merged;
});
