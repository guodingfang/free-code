import type { ComponentCategory, ComponentStatus } from '@free-code/types';

/** 组件状态：后端 integer 0 停用 / 1 启用 / 2 下线 / 3 废弃 */
export const COMPONENT_STATUS_LABEL: Record<ComponentStatus, string> = {
  0: '停用',
  1: '启用',
  2: '下线',
  3: '废弃',
};

export const COMPONENT_STATUS_TAG: Record<ComponentStatus, 'success' | 'info' | 'warning' | 'danger'> = {
  0: 'info',
  1: 'success',
  2: 'warning',
  3: 'danger',
};

export const COMPONENT_CATEGORY_LABEL: Record<ComponentCategory, string> = {
  system: '系统组件',
  composite: '组合组件',
  business: '业务组件',
};

export const COMPONENT_CATEGORY_TAG: Record<ComponentCategory, 'success' | 'primary' | 'warning'> = {
  system: 'success',
  composite: 'primary',
  business: 'warning',
};
