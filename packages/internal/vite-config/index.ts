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
          // 用 Rolldown 原生 codeSplitting 替代 manualChunks。
          // 关键点：includeDependenciesRecursively 默认 true 会把组内模块的依赖（如 element-plus
          // 依赖的 vue reactivity、lodash）递归吞进同一 chunk，导致入口因需要这些共享依赖而被迫
          // 首屏加载 element 等大 chunk。设为 false 后共享依赖回到独立 chunk，大 chunk 只在真正
          // 用到时按需加载（与 apps/editor 的配置保持一致）。
          codeSplitting: {
            includeDependenciesRecursively: false,
            groups: [
              {
                name: (id: string) => {
                  if (!id.includes('node_modules')) return null;
                  // 精确匹配 pnpm 展开路径，杜绝 element-plus/@vueuse/vue3-dnd 因 peer 后缀 vue@x.x.x 被误并进 vue chunk
                  if (
                    id.includes('/node_modules/vue/') ||
                    id.includes('/node_modules/pinia/') ||
                    id.includes('/node_modules/vue-router/')
                  )
                    return 'vue';
                  if (id.includes('element-plus') || id.includes('@element-plus')) return 'element';
                  if (id.includes('monaco-editor')) return 'monaco_editor';
                  if (id.includes('vue3-dnd')) return 'dnd';
                  return null;
                },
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
