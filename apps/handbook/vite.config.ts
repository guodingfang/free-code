import { createViteConfig } from '@internal/vite-config';
import tailwindcss from '@tailwindcss/vite';

export default createViteConfig({
  dirname: __dirname,
  port: 9541,
  // Tailwind v4：CSS-first 配置见 src/style/tailwind.css（只引 theme/utilities，不引 preflight）
  plugins: [tailwindcss()],
});
