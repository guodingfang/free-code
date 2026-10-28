/**
 * 域名接口汇总出口。
 *
 * 调用点统一 `import { getModuleList } from '@/api'`，不必再关心接口被放在哪个文件里
 * （重命名/拆分模块时只改这里）。16 个域名的导出名互不重复，所以 `export *` 是安全的。
 *
 * `request.ts`（客户端与信封约定）与 `normalize.ts`（边界适配工具）**不在**本出口里 —— 它们是
 * 接口层自己的实现细节，调用点不该直接依赖。
 */
export * from './modules/auth';
export * from './modules/ai';
export * from './modules/component';
export * from './modules/componentConfig';
export * from './modules/dashboard';
export * from './modules/dataSource';
export * from './modules/dict';
export * from './modules/log';
export * from './modules/menu';
export * from './modules/module';
export * from './modules/page';
export * from './modules/role';
export * from './modules/styleSet';
export * from './modules/system';
export * from './modules/template';
export * from './modules/user';
export * from './modules/variable';
