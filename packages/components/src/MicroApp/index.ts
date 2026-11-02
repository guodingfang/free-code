/**
 * 微服务组件：IFrame 与乾坤子应用。
 * 不要从 packages/components/src/index.ts（根桶）导出本文件：qiankun 体积大，
 * 一旦进桶入口，editor / renderer 的首屏就会把它整包拽进来。运行时走 componentRegistry 的异步 loader。
 */
export { IFrame, IFrameConfig } from './IFrame';
export { QiankunApp, QiankunAppConfig } from './QiankunApp';
