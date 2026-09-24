import type { ApiResponse, SystemSettings } from '@free-code/types';
import { get } from './request';

/**
 * 获取系统设置（只读，从 admin 端获取）。
 * 后端把 `enableRegister` / `enableReview` 给成 integer（1/0），这里转成布尔，
 * 与 `apps/admin/src/api/system.ts` 的读方向保持一致 —— 否则同一个布尔量在两个 app 里类型不同。
 */
export async function getSettings(): Promise<ApiResponse<SystemSettings>> {
  const response = await get<SystemSettings>('/system');
  if (!response.data) return response;
  const raw: { enableRegister?: unknown; enableReview?: unknown } = response.data;
  const isOn = (value: unknown) => value === 1 || value === '1' || value === true;
  return {
    ...response,
    data: {
      ...response.data,
      enableRegister: isOn(raw.enableRegister),
      enableReview: isOn(raw.enableReview),
    },
  };
}
