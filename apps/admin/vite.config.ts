import { createViteConfig } from '@internal/vite-config';
import { defineConfig, loadEnv, mergeConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import svgLoader from 'vite-svg-loader';
import Icons from 'unplugin-icons/vite';

/** 网关默认地址；用 VITE_PROXY_TARGET 覆盖（见 .env） */
const DEFAULT_PROXY_TARGET = 'http://192.168.9.147:8080';

/**
 * admin 管理端：createViteConfig + tailwind / svg / Icons；/api 代理到网关，编辑 / 预览走跨源绝对地址。
 */
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, __dirname, '');

  return mergeConfig(
    createViteConfig({
      dirname: __dirname,
      port: 9539,
      // admin 样式独立：不注入 ui 的全局 SCSS；token 由 themeState 在运行时内联到 <html>。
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
       * monaco 只在拦截器弹窗 / 公式编辑按需加载；写进 include 避免 dev 中途预构建留下 deps_temp 导致 504。
       * md-editor-v3 同理：文档正文编辑器打开时才首次加载，提前预构建避免页面 reload。
       *
       * tailwindcss 必须排除：它的 JS 入口会 require @tailwindcss/oxide 的原生 .node，
       * 一旦被预构建，Rolldown 会把二进制当文本读 →「stream did not contain valid UTF-8」。
       */
      optimizeDeps: {
        include: ['monaco-editor', 'md-editor-v3'],
        exclude: ['tailwindcss'],
      },
    },
  );
});
