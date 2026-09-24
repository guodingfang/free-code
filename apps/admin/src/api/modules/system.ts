import type { ApiResponse, SystemSettings } from '@free-code/types';
import { get, post } from './request';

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

export async function getSettings(): Promise<ApiResponse<SystemSettings>> {
  return get<SystemSettings>('/system');
}

export async function saveSettings(partial: Partial<SystemSettings>): Promise<ApiResponse<SystemSettings>> {
  return post<SystemSettings>('/system', partial);
}
