import type { SystemSettings } from '@free-code/types';
import { requestClient } from '@/api/request';

export const DEFAULT_SETTINGS: SystemSettings = {
  siteName: '智能组件库平台',
  logo: '',
  footer: '© 2026 Free Code. All rights reserved.',
  enableRegister: false,
  enableReview: false,
  theme: 'light',
  language: 'zh-CN',
  icp: '',
};

export namespace SystemApi {
  /**
   * 后端 SysSettings：两个开关是 integer 1/0，域类型是布尔，读写都要转
   * （读不转 → ElSwitch 挂载时自己 emit；写不转 → Jackson 绑 Integer 报错）。
   * `theme` 裸 string，收口时归一成 `'light' | 'dark'`。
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

  /**
   * POST /system 的 body 就是 SysSettings 实体本身（快照里没有 SysSettingsDTO），
   * 两个开关写方向送 integer；调用方只送改动字段，故其余字段为可选。
   */
  export type SaveDTO = Partial<Omit<SysSettings, 'enableRegister' | 'enableReview'>> & {
    enableRegister?: number;
    enableReview?: number;
  };
}

function toBooleanFlag(value: unknown): boolean {
  return value === 1 || value === '1' || value === true;
}

function toIntegerFlag(value: unknown): number {
  return value === true || value === 1 || value === '1' ? 1 : 0;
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

export async function getSettingsApi(): Promise<SystemSettings> {
  return toSystemSettings(await requestClient.get<SystemApi.SysSettings>('/system'));
}

export async function saveSettingsApi(partial: Partial<SystemSettings>): Promise<SystemSettings> {
  const { enableRegister, enableReview, ...rest } = partial;
  const body: SystemApi.SaveDTO = {
    ...rest,
    ...(enableRegister === undefined ? {} : { enableRegister: toIntegerFlag(enableRegister) }),
    ...(enableReview === undefined ? {} : { enableReview: toIntegerFlag(enableReview) }),
  };
  return toSystemSettings(await requestClient.post<SystemApi.SysSettings>('/system', body));
}
