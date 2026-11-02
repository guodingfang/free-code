/**
 * 渲染器宿主运行时：页面 / 模块 / 样式集的取数与组装，独立站点与乾坤子应用共用。
 *
 * 只通过子入口 `@free-code/renderer/runtime` 暴露；桶入口仍只有 RendererRoot。
 * 合进桶里会让 handbook 等只做静态渲染的引用方平白创建请求客户端。
 */
export { rendererRequestClient } from './request';
export * from './api';
export { loadPageRuntime } from './pageRuntime';
export type { LoadPageRuntimeOptions, PageRuntime } from './pageRuntime';
