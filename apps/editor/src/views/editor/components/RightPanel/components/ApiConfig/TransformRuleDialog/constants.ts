import type { ApiTransform } from '@free-code/types';

export const TYPES: { value: ApiTransform['type']; label: string }[] = [
  { value: 'rename', label: '重命名字段' },
  { value: 'setValue', label: '修改字段值' },
  { value: 'mapTo', label: '字段投影（保留指定字段）' },
  { value: 'toDict', label: '数组转键值字典' },
];

/** 内置预设：点击后自动切换到对应规则类型并预填参数；「不使用预设」为默认值，回退到打开时的初始表单 */
export const PRESETS: { value: string; label: string }[] = [
  { value: 'custom', label: '不使用预设' },
  { value: 'dropdown', label: '下拉选项 value/label' },
  { value: 'pickFields', label: '只保留指定字段' },
];
