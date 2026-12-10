import { isPreviewEnv, type PreviewEnv } from '@free-code/types';

/**
 * 子应用当前环境**只由父应用 `props.env` 决定**。
 *
 * 不走 URL 查询串：乾坤的父应用在注册表里写死了 `props.env`，那才是部署事实；
 * 地址栏参数谁都能改，且父应用切换环境时不会同步改写 URL，两处各说一份必然对不上。
 *
 * 缺省 / 非法值一律按 `dev` —— 开发环境是唯一不需要发布就能预览的，猜错的代价最小。
 */
export const MICRO_DEFAULT_ENV: PreviewEnv = 'dev';

export function resolveMicroEnv(value: unknown): PreviewEnv {
  return isPreviewEnv(value) ? value : MICRO_DEFAULT_ENV;
}
