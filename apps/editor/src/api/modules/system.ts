import type { SystemSettings } from '@free-code/types';
import { requestClient } from '@/api/request';

export namespace SystemApi {
  /**
   * 后端 SysSettings（快照 #/components/schemas/SysSettings）。
   *
   * 两个开关是 **integer**（1 开 / 0 关），域类型是布尔（编辑器里也按布尔用）。读方向必须转：
   * 不转的话拿到的是 `1 / 0`，而 `theme` 等字段会被当成真值判断（与
   * `apps/admin/src/api/modules/system.ts` 的读方向保持一致 —— 否则同一个布尔量在两个 app 里类型不同）。
   *
   * `theme` 在快照里是裸 `string`（没有 enum），收口时按域类型的 `'light' | 'dark'` 归一。
   */
  export interface SysSettings {
    id?: number;
    siteName: string;
    logo: string;
    footer: string;
    enableRegister: number;
    enableReview: number;
    theme: string;
    language: string;
    icp: string;
    updatedAt: string;
  }
}

function toBooleanFlag(value: unknown): boolean {
  return value === 1 || value === '1' || value === true;
}

/** SysSettings → 域类型：两个开关转布尔，`theme` 收成联合类型 */
function toSystemSettings(settings: SystemApi.SysSettings): SystemSettings {
  return {
    id: settings.id,
    siteName: settings.siteName,
    logo: settings.logo,
    footer: settings.footer,
    enableRegister: toBooleanFlag(settings.enableRegister),
    enableReview: toBooleanFlag(settings.enableReview),
    theme: settings.theme === 'dark' ? 'dark' : 'light',
    language: settings.language,
    icp: settings.icp,
    updatedAt: settings.updatedAt,
  };
}

/**
 * 获取系统设置（只读，从 admin 端获取）。
 *
 * 编辑器侧只读不写（设置页在 admin），所以这里没有写方向。
 * `null` = 后端没给数据，调用方按「保持默认值」处理 —— 与今天 `if (!response.data) return response`
 * 之后视图那边 `code === 0` 不成立、什么都不覆盖，落点一致。
 */
export async function getSettingsApi(): Promise<SystemSettings | null> {
  const settings = await requestClient.get<SystemApi.SysSettings | null>('/system');
  return settings ? toSystemSettings(settings) : null;
}
