import { defineAsyncComponent } from 'vue';

/** monaco 连同编辑器只在公式字段出现时加载，构建后与 editor 共用同一个异步 chunk */
export const LazyCodeEditor = defineAsyncComponent(() =>
  import('@free-code/ui/src/CodeEditor').then((module) => module.CodeEditor),
);
