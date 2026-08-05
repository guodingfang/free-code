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
      name: 'FreeCodeComponents',
      formats: ['es', 'cjs'],
      fileName: (format) => `index.${format === 'es' ? 'mjs' : 'js'}`,
    },
    rollupOptions: {
      external: [
        'vue',
        'pinia',
        'element-plus',
        '@element-plus/icons-vue',
        '@emotion/css',
        'lodash-es',
        '@free-code/types',
        '@free-code/utils',
        '@free-code/store',
        'vxe-table',
        'vxe-pc-ui',
      ],
      output: {
        globals: {
          vue: 'Vue',
          pinia: 'Pinia',
          'element-plus': 'ElementPlus',
          '@emotion/css': 'emotionCss',
          'lodash-es': '_',
        },
      },
    },
  },
});
