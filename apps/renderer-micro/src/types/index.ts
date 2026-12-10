import type { ModuleItem, PageSchema, PreviewEnv, StyleSet } from '@free-code/types';

export interface MicroProps {
  page?: PageSchema | null;
  pageId?: string;
  env?: PreviewEnv;
  module?: ModuleItem | null;
  styleSets?: StyleSet[];
  styleSetIds?: string[];
  mode?: 'light' | 'dark';
  baseTokens?: Record<string, string>;
  apiBaseURL?: string;
  accessToken?: string;
  accessTokenProvider?: () => string;
  routerBase?: string;
  effectsEnabled?: boolean;
  apiVersion?: number;
  container?: HTMLElement;
  setGlobalState?: (state: Record<string, any>) => void;
  /**
   * 订阅父应用全局状态；第二个参数 `fireImmediately` 为 true 时立即回调一次当前值。
   * 父应用的主题（`state.theme`）走这条通道，见 `composables/microTheme`。
   */
  onGlobalStateChange?: (
    callback: (state: Record<string, any>, previous: Record<string, any>) => void,
    fireImmediately?: boolean,
  ) => void;
  /** 退订本应用注册的全部全局状态回调；卸载 / 重挂之前必须调，否则会叠多层 */
  offGlobalStateChange?: () => void;
}
