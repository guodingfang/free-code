import { createViteConfig } from '@internal/vite-config';
import monacoEditorPlugin from 'vite-plugin-monaco-editor';
import path from 'path';

export default createViteConfig({
  dirname: __dirname,
  port: 9538,
  server: {
    proxy: {
      '/api': {
        target: 'http://192.168.9.44:9538',
        changeOrigin: true,
        rewrite: (p: string) => p.replace(/^\/api/, ''),
      },
    },
  },
  plugins: [monacoEditorPlugin({})],
});
