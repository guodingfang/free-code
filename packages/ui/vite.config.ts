import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import vueJsx from '@vitejs/plugin-vue-jsx';
import { resolve } from 'path';

export default defineConfig({
  root: __dirname,
  plugins: [vue(), vueJsx({})],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    lib: {
      entry: resolve(__dirname, 'src/index.ts'),
      name: 'FreeCodeUi',
      formats: ['es', 'cjs'],
      fileName: (format) => `index.${format === 'es' ? 'mjs' : 'js'}`,
    },
    rollupOptions: {
      external: [
        'vue',
        'element-plus',
        '@element-plus/icons-vue',
        '@emotion/css',
        '@vueuse/core',
        'lodash-es',
        'monaco-editor',
        '@free-code/icons',
        '@free-code/types',
        '@free-code/utils',
        '@free-code/utils/style',
      ],
      output: {
        globals: {
          vue: 'Vue',
          'element-plus': 'ElementPlus',
          '@emotion/css': 'emotionCss',
          'lodash-es': '_',
        },
      },
    },
  },
});
