import type { ModuleStatus, RequestInterceptors } from '@free-code/types';

export interface EnvForm {
  apiPrefix: string;
  baseUrl: string;
  timeout: number | undefined;
  headerRows: { key: string; value: string }[];
}

/** 基本信息表单草稿 */
export interface BasicForm {
  name: string;
  status: ModuleStatus;
  description: string;
  leader: string;
  icon: string;
}

export type SectionKey =
  'basic' | 'pages' | 'env' | 'interceptors' | 'dicts' | 'stylesets' | 'datasources' | 'variables' | 'components';

export interface SectionDef {
  key: SectionKey;
  label: string;
  icon: any;
  description: string;
  count?: number;
}

/** 保存类分区的请求拦截器草稿 */
export type InterceptorDraft = RequestInterceptors | null;
