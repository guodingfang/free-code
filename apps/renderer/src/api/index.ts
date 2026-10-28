/**
 * 域名接口汇总出口：调用点统一从 `@/api` 导入。
 * request.ts / normalize.ts 是实现细节，不在此出口。
 */
export * from './modules/auth';
export * from './modules/module';
export * from './modules/page';
export * from './modules/styleSet';
