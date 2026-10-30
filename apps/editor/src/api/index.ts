/**
 * 域名接口汇总出口：调用点统一 `import { getModulesApi } from '@/api'`，不必关心文件位置。
 * `request.ts`（客户端与信封约定）与 `normalize.ts`（边界适配工具）不在本出口里 —— 它们是接口层的实现细节。
 */
export * from './modules/auth';
export * from './modules/ai';
export * from './modules/component';
export * from './modules/dataSource';
export * from './modules/dict';
export * from './modules/page';
export * from './modules/styleSet';
export * from './modules/system';
export * from './modules/variable';
