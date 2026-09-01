import { defineNitroConfig } from 'nitropack/config';

// 独立 nitro（非 Nuxt）约定：handler 在顶层 `api/`（→ /api/*）与 `routes/`（→ /*），
// 工具函数在 `utils/`（nitro 自动导入）。详见 CLAUDE.md「Nitro mock server」。
export default defineNitroConfig({
  compatibilityDate: '2026-08-31',
  // 生产构建产物目录（npm scripts 的 clean 一并清理）
  output: {
    dir: '.output',
  },
});
