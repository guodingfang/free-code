import { createViteConfig } from '@internal/vite-config';
import { defineConfig, loadEnv, mergeConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import svgLoader from 'vite-svg-loader';
import Icons from 'unplugin-icons/vite';

/** 网关默认地址；用 VITE_PROXY_TARGET 覆盖（见 .env） */
const DEFAULT_PROXY_TARGET = 'http://192.168.9.147:8080';

/**
 * admin 管理端：统一走 createViteConfig。
 * tailwindcss() 只作用于 admin（CSS-first 配置见 src/style/tailwind.css）；
 * svgLoader() / Icons() 服务 pure-admin 布局；/api 代理到网关。
 * 编辑 / 预览用跨源绝对地址（editor 9538 / renderer 9540，见 VITE_EDITOR_URL / VITE_RENDERER_URL），无需单源化代理。
 */
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, __dirname, '');

  return mergeConfig(
    createViteConfig({
      dirname: __dirname,
      port: 9539,
      // admin 的样式独立于 editor / renderer：不注入 `@free-code/ui` 的全局 SCSS。
      // `@free-code/ui` 组件用的语义 token 由 ui 的 themeState 在运行时内联到 <html>
      // （见 src/main.ts 的 useTheme() 调用），两端共用同一份 tokenCatalog。
      scssAdditionalData: false,
      server: {
        proxy: {
          '/api': {
            // 正式后端（Spring Cloud 网关）
            target: env.VITE_PROXY_TARGET || DEFAULT_PROXY_TARGET,
            changeOrigin: true,
          },
        },
      },
      plugins: [tailwindcss(), svgLoader(), Icons({ compiler: 'vue3', scale: 1 })],
    }),
    {
      /**
       * monaco-editor 只在拦截器规则弹窗里按需加载（`@free-code/ui/src/CodeEditor` 深导入），
       * 启动扫描未必能提前发现它。一旦被当成「运行中新增的依赖」，dev server 会在打开弹窗时
       * 中途重跑预构建 —— monaco 体积大，这次重跑被打断（进程退出 / 休眠）就会留下
       * `node_modules/.vite/deps_temp_*`，之后 monaco 的依赖请求永远 504，规则弹窗里的值编辑器
       * 变成一块点不动的空白。写进 include 让它在启动时就预构建，与 editor 的做法保持一致。
       */
      optimizeDeps: { include: ['monaco-editor'] },
    },
  );
});
