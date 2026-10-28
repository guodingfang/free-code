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
   * 注入到每个 SCSS 编译单元顶部的全局样式。
   *
   * 默认注入 `@free-code/ui` 的样式：editor / renderer 的 Element Plus 主题兜底依赖它。
   * admin 走 pure-admin 自己的一套样式与 Element Plus 主题，传 `false` 关闭注入，
   * 否则每个 admin 的 `.scss` 都会被塞进设计时端的样式（含 `html.dark` 的 EP 变量与
   * `body { background: var(--background-color) }`），两套主题会互相打架。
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
       * 端口被占时直接报错，不静默顺延到下一个端口。
       *
       * 四个应用是固定端口（editor 9538 / admin 9539 / renderer 9540 / playground 9541），
       * admin、renderer 又按这些端口互相跳转。顺延会正好顶掉下一个应用：残留一个 editor
       * dev server 时，新起的 editor 悄悄跑到 9539，admin 再启动就报
       * "Port 9539 is already in use"，看起来像 admin 坏了。宁可在这里失败，报出真正的冲突端口。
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
          // 只把三方库按「必须打平的几套」分块：vue 家族 / element-plus / dnd。
          // 两个关键点（曾经踩过）：
          // 1. `includeDependenciesRecursively` 保持默认 true。设成 false 时组内模块的依赖会落到
          //    别的 chunk 里，反过来形成 chunk 循环 import；生产构建下模块初始化顺序被打乱，
          //    BaseComponent 顶层调用 defineComponent 时 `isFunction` 还没赋值，直接白屏
          //    （TypeError: isFunction is not a function）。
          // 2. 不给 monaco 建组：递归会把 vite 的 `\0vite/preload-helper.js` 吞进 monaco 组，
          //    而入口静态 import 这个 helper → monaco 被迫首屏加载。交给自动分块即可，
          //    monaco 只在打开 CodeEditor 时按需下载。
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
