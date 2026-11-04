import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      // axios 是各 package 的依赖，根目录解析不到；统一指到同一个物理文件，
      // 让测试里的 vi.mock('axios') 和源码 import 'axios' 命中同一个模块
      axios: fileURLToPath(new URL('./packages/utils/node_modules/axios/index.js', import.meta.url)),
      // 同理：测试与 @free-code/store 必须命中同一个 pinia 实例，activePinia 才互通
      pinia: fileURLToPath(new URL('./packages/store/node_modules/pinia/dist/pinia.js', import.meta.url)),
    },
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    clearMocks: true,
    restoreMocks: true,
  },
});
