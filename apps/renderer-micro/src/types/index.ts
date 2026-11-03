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
  onGlobalStateChange?: (callback: (state: Record<string, any>, previous: Record<string, any>) => void) => void;
}
