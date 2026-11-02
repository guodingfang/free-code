import type { ModuleItem, PageSchema, StyleSet } from '@free-code/types';

/** 父应用通过乾坤 props 注入的运行时配置；全部为内存对象，不落库、不进 URL。 */
export interface MicroProps {
  /** 完整页面数据：优先使用；不传时按 pageId 自取 */
  page?: PageSchema | null;
  pageId?: string;
  /** 页面归属模块（L1 拦截器 / envs）；不传时按页面 moduleId 自取 */
  module?: ModuleItem | null;
  styleSets?: StyleSet[];
  /** 覆盖页面级样式集 id；不传则用 page.styleSetIds / 模块样式集 */
  styleSetIds?: string[];
  /** 父应用当前主题；themeMode 为 inherit 时使用 */
  mode?: 'light' | 'dark';
  baseTokens?: Record<string, string>;
  apiBaseURL?: string;
  /** 父应用登录态：只放内存，不写 localStorage */
  accessToken?: string;
  effectsEnabled?: boolean;
  apiVersion?: number;
  /** 乾坤注入 */
  container?: HTMLElement;
  setGlobalState?: (state: Record<string, any>) => void;
  onGlobalStateChange?: (callback: (state: Record<string, any>, previous: Record<string, any>) => void) => void;
}
