import type { ComponentCategory } from '@free-code/types';

export {
  COMPONENT_CATEGORY_LABEL as CATEGORY_LABEL,
  COMPONENT_CATEGORY_TAG as CATEGORY_TAG,
  COMPONENT_STATUS_LABEL as STATUS_LABEL,
  COMPONENT_STATUS_TAG as STATUS_TAG,
} from '@/constants/component';

export const CATEGORY_OPTIONS: { label: string; value: ComponentCategory }[] = [
  { label: '系统组件', value: 'system' },
  { label: '组合组件', value: 'composite' },
  { label: '业务组件', value: 'business' },
];

export const GROUP_OPTIONS = [
  { label: '场景组件', value: 'Scene' },
  { label: '布局容器', value: 'Layouts' },
  { label: '表单组件', value: 'Form' },
  { label: '布局组件', value: 'LayoutComp' },
  { label: '图表组件', value: 'Charts' },
  { label: '功能组件', value: 'Functional' },
  { label: '基础组件', value: 'BasicComp' },
  { label: '自定义', value: 'Custom' },
];
