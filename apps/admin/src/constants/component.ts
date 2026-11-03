import type { ComponentStatus, ComponentVisibility } from '@free-code/types';

/** 组件状态枚举：组件列表与模块详情共用同一份标签 / 配色 */
export const COMPONENT_STATUS_LABEL: Record<ComponentStatus, string> = {
  enabled: '启用',
  disabled: '停用',
};

export const COMPONENT_STATUS_TAG: Record<ComponentStatus, 'success' | 'info'> = {
  enabled: 'success',
  disabled: 'info',
};

/** 组件可见性枚举 */
export const COMPONENT_VISIBILITY_LABEL: Record<ComponentVisibility, string> = {
  public: '公开',
  private: '私有',
};

export const COMPONENT_VISIBILITY_TAG: Record<ComponentVisibility, 'primary' | 'info'> = {
  public: 'primary',
  private: 'info',
};
