import type { ComponentConfigSource, ComponentStatus, ComponentVisibility } from '@free-code/types';

export const STATUS_LABEL: Record<string, string> = {
  draft: '草稿',
  published: '已发布',
  offline: '已下线',
  deprecated: '已废弃',
};

export const STATUS_TAG: Record<ComponentStatus, 'warning' | 'success' | 'info' | 'danger'> = {
  draft: 'warning',
  published: 'success',
  offline: 'info',
  deprecated: 'danger',
};

export const VISIBILITY_LABEL: Record<ComponentVisibility, string> = {
  platform: '平台内置',
  shared: '团队共享',
  module: '模块私有',
};

export const VISIBILITY_TAG: Record<ComponentVisibility, 'danger' | 'warning' | 'primary'> = {
  platform: 'danger',
  shared: 'warning',
  module: 'primary',
};

export const SOURCE_LABEL: Record<ComponentConfigSource, string> = { system: '系统组件', custom: '自定义' };

export const SOURCE_TAG: Record<ComponentConfigSource, 'success' | 'warning'> = {
  system: 'success',
  custom: 'warning',
};

export const GROUP_OPTIONS = [
  { label: '场景组件', value: 'Scene' },
  { label: '布局容器', value: 'Layouts' },
  { label: '表单组件', value: 'Form' },
  { label: '布局组件', value: 'LayoutComp' },
  { label: '图表组件', value: 'Charts' },
  { label: '功能组件', value: 'Functional' },
  { label: '基础组件', value: 'BasicComp' },
];
