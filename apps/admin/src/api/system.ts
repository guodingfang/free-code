import type { ApiResponse, SystemSettings } from '@free-code/types';
import { get, put } from './request';

export const DEFAULT_SETTINGS: SystemSettings = {
  siteName: '智能组件库平台',
  enableRegister: false,
  enableReview: false,
};

export async function getSettings(): Promise<ApiResponse<SystemSettings>> {
  return get<SystemSettings>('/system');
}

export async function saveSettings(partial: Partial<SystemSettings>): Promise<ApiResponse<SystemSettings>> {
  return put<SystemSettings>('/system', partial);
}
