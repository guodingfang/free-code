import { createViteConfig } from '@internal/vite-config';
import tailwindcss from '@tailwindcss/vite';
import svgLoader from 'vite-svg-loader';
import Icons from 'unplugin-icons/vite';

/**
 * admin 管理端：统一走 createViteConfig（内置 unplugin-element-plus 按需注入样式 + 全局 SCSS 注入）。
 * tailwindcss()：Tailwind v4（@tailwindcss/vite，版本对齐 pure-admin-thin v4 体系，latest 支持 Vite 8）。
 *   - CSS-first 配置：apps/admin/src/style/tailwind.css 里 @import "tailwindcss"（main.ts 导入）。
 *   - 只作用 admin，不影响 editor/renderer。
 * svgLoader()：支持 `import XxxIcon from '@/assets/svg/xxx.svg?component'`（pure-admin 布局使用）。
 * Icons()：unplugin-icons，支持 `~icons/ri/*`、`~icons/ep/*` 虚拟导入（pure-admin 布局使用）。
 * /api → 真实网关(192.168.9.147:8080)：数据接口。
 * 编辑/预览跳转用跨源绝对地址（editor 9538 / renderer 9540，见 utils/open.ts），
 * 数据由网关统一提供，无需单源化代理。
 */
export default createViteConfig({
  dirname: __dirname,
  port: 9539,
  // admin 的样式独立于 editor / renderer：不注入 `@free-code/ui` 的全局 SCSS。
  // `@free-code/ui` 组件用的语义 token 由 ui 的 themeState 在运行时内联到 <html>
  // （见 src/main.ts 的 useTheme() 调用），两端共用同一份 tokenCatalog。
  scssAdditionalData: false,
  // strictPort: 端口被占时直接报错，而不是静默顺延到 9540（避免误以为 9540 是 admin）
  server: {
    strictPort: true,
    proxy: {
      '/api': {
        // 正式后端（Spring Cloud 网关）
        target: 'http://192.168.9.147:8080',
        changeOrigin: true,
      },
    },
  },
  plugins: [tailwindcss(), svgLoader(), Icons({ compiler: 'vue3', scale: 1 })],
});
