import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import vueJsx from '@vitejs/plugin-vue-jsx';
import path from 'path';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    host: '0.0.0.0',
    cors: true,
    port: 9541,
    // 端口被占直接报错：顺延会顶掉相邻应用固定分配的端口（见 @internal/vite-config）
    strictPort: true,
  },
  plugins: [vue(), vueJsx({})],
});
