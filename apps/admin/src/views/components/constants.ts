import type { ComponentConfigSource } from '@free-code/types';

export { COMPONENT_STATUS_LABEL as STATUS_LABEL } from '@/constants/component';
export { COMPONENT_STATUS_TAG as STATUS_TAG } from '@/constants/component';
export { COMPONENT_VISIBILITY_LABEL as VISIBILITY_LABEL } from '@/constants/component';
export { COMPONENT_VISIBILITY_TAG as VISIBILITY_TAG } from '@/constants/component';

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
