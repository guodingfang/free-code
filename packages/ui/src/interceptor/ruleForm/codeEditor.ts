import { defineAsyncComponent } from 'vue';

/** 懒加载 CodeEditor（monaco 静态依赖，不在 barrel 中导出）；工厂必须留在模块顶层 */
export const LazyCodeEditor = defineAsyncComponent(() => import('../../CodeEditor/CodeEditor'));
