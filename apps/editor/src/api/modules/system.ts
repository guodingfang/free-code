import type { SystemSettings } from '@free-code/types';
import { requestClient } from '@/api/request';

export namespace SystemApi {
  /**
   * SysSettings 两个开关是 integer，读方向必须转布尔；theme 收口为 `light | dark`。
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

/** SysSettings → 域类型：两个开关转布尔，`theme` 收成联合类型（聚合接口也复用） */
export function toSystemSettings(settings: SystemApi.SysSettings): SystemSettings {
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
 * 取系统设置（只读）；null = 后端没给数据，按保持默认值处理。
 */
let settingsCache: SystemSettings | null = null;
let settingsRequest: Promise<SystemSettings | null> | null = null;

export async function getSettingsApi(force = false): Promise<SystemSettings | null> {
  if (force) {
    settingsCache = null;
    settingsRequest = null;
  }
  if (settingsCache) return settingsCache;
  if (settingsRequest) return settingsRequest;
  const request = (async () => {
    try {
      const settings = await requestClient.get<SystemApi.SysSettings | null>('/system');
      const resolved = settings ? toSystemSettings(settings) : null;
      // 只缓存成功拿到的值：`null` 表示这次没拿到（业务失败），下次调用应重试
      if (resolved) settingsCache = resolved;
      return resolved;
    } finally {
      // 在途标记只负责并发去重，结算后清空；缓存值由 settingsCache 接管
      settingsRequest = null;
    }
  })();
  settingsRequest = request;
  return request;
}

/**
 * 用 bootstrap 聚合结果播种，启动时不再单独请求；null 表示降级，不写缓存。
 */
export function primeSettings(settings: SystemSettings | null) {
  if (settings) settingsCache = settings;
}
