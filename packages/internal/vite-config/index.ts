import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import vueJsx from '@vitejs/plugin-vue-jsx';
import ElementPlus from 'unplugin-element-plus/vite';
import path from 'path';

interface Options {
  dirname: string;
  port: number;
  server?: Record<string, any>;
  plugins?: any[];
  /**
   * SCSS 全局注入：默认注入 ui 样式；admin 传 `false`，否则两套主题互相打架。
   */
  scssAdditionalData?: string | false;
}

export function createViteConfig({ dirname, port, server, plugins = [], scssAdditionalData }: Options) {
  const globalScss =
    scssAdditionalData === undefined ? `@use "@free-code/ui/src/styles/index.scss" as *;` : scssAdditionalData;

  return defineConfig({
    resolve: {
      alias: {
        '@': path.resolve(dirname, './src'),
      },
    },
    server: {
      host: '0.0.0.0',
      cors: true,
      port,
      /**
       * 端口被占直接报错不顺延：顺延会顶掉下一个固定端口应用。
       */
      strictPort: true,
      ...server,
    },
    ...(globalScss === false
      ? {}
      : {
          css: {
            preprocessorOptions: {
              scss: {
                additionalData: globalScss,
              },
            },
          },
        }),
    plugins: [vue(), ElementPlus({ useSource: true }), vueJsx({}), ...plugins],
    build: {
      rollupOptions: {
        output: {
          // 只打平 vue / element / dnd；includeDependenciesRecursively 保持 true，monaco 不建组
          // （否则 chunk 循环依赖白屏，或把 preload-helper 吞进 monaco 组）。
          codeSplitting: {
            groups: [
              {
                // vue 家族连同 @vue/* 子包一起收，避免被 element 组递归吞走后与 vue chunk 互引
                name: 'vue',
                test: /[\\/]node_modules[\\/](?:vue|@vue|pinia|vue-router|vue-demi)[\\/]/,
                priority: 30,
              },
              {
                name: 'element',
                test: /[\\/]node_modules[\\/](?:element-plus|@element-plus)[\\/]/,
                priority: 20,
              },
              {
                name: 'dnd',
                test: /[\\/]node_modules[\\/](?:vue3-dnd|react-dnd(?:[^\\/]*)|dnd-core)[\\/]/,
                priority: 10,
              },
            ],
          },
          chunkFileNames: 'static/js/[name]-[hash].js',
          entryFileNames: 'static/js/[name]-[hash].js',
          assetFileNames: 'static/[ext]/[name]-[hash].[ext]',
        },
      },
    },
  });
}
