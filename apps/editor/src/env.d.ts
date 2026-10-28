/// <reference types="vite/client" />

/**
 * `@free-code/ai` 的源码里用 `import('x-markdown-vue/style')` 懒加载样式，子路径导出没有类型声明。
 * 编辑器直接编译 packages/ai 的源码，拿不到那个包自己的 env.d.ts，所以这里再声明一次。
 */
declare module 'x-markdown-vue/style';
