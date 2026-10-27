import { defineAsyncComponent } from 'vue';

/** monaco 静态依赖（dev 下单文件 17MB+）首屏用不到，第一次真正渲染编辑器时才下载 */
export const LazyCodeEditor = defineAsyncComponent(() =>
  import('@free-code/ui/src/CodeEditor').then((module) => module.CodeEditor),
);
