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
}

export function createViteConfig({ dirname, port, server, plugins = [] }: Options) {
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
    css: {
      preprocessorOptions: {
        scss: {
          additionalData: `@use "@free-code/ui/src/styles/index.scss" as *;`,
        },
      },
    },
    plugins: [
      vue(),
      ElementPlus({ useSource: true }),
      vueJsx({}),
      ...plugins,
    ],
    build: {
      rollupOptions: {
        output: {
          manualChunks(id: string) {
            if (id.includes('node_modules')) {
              if (id.includes('vue') || id.includes('pinia') || id.includes('vue-router')) return 'vue';
              if (id.includes('element-plus') || id.includes('@element-plus')) return 'element';
              if (id.includes('monaco-editor')) return 'monaco_editor';
              if (id.includes('vue3-dnd')) return 'dnd';
            }
          },
          chunkFileNames: 'static/js/[name]-[hash].js',
          entryFileNames: 'static/js/[name]-[hash].js',
          assetFileNames: 'static/[ext]/[name]-[hash].[ext]',
        },
      },
    },
  });
}
