import Blocks from '~icons/lucide/blocks';
import FileJson from '~icons/lucide/file-json';
import Settings2 from '~icons/lucide/settings-2';
import { componentIconMap } from '@free-code/icons';
import type { ComponentStatus } from '@free-code/types';
import { STATUS_LABEL } from '../../constants';

export const STATUS_OPTIONS = [1, 0, 2, 3].map((status) => ({
  label: STATUS_LABEL[status as ComponentStatus],
  value: status as ComponentStatus,
}));

export type SectionKey = 'basic' | 'childTypes' | 'descriptor';

/** 弹框内可编辑的组件元数据 */
export interface ComponentFormState {
  code: string;
  name: string;
  groupName: string;
  icon: string;
  description: string;
  status: ComponentStatus;
  sort: number | undefined;
  version: string;
  childTypes: string[];
}

/** 子组件候选按大类型分区：系统组件 / 业务组件 / 组合组件，限制项单独一组 */
export type ChildTypeCategory = 'system' | 'business' | 'composite' | 'restriction' | 'extra';

export interface ChildTypeGroup {
  key: string;
  title: string;
  category: ChildTypeCategory;
  items: { type: string; name: string }[];
}

export const CHILD_TYPE_CATEGORIES: { key: ChildTypeCategory; title: string; hint: string }[] = [
  { key: 'system', title: '系统组件', hint: '内置组件库' },
  { key: 'business', title: '业务组件', hint: '前端业务包注册' },
  { key: 'composite', title: '组合组件', hint: '编辑器存为组件' },
  { key: 'restriction', title: '特殊限制', hint: '' },
  { key: 'extra', title: '其他', hint: '历史数据' },
];

/** 编辑器组件库的图标作为默认值与本地候选；联网时选择器会追加完整 lucide 集合 */
export const COMPONENT_ICON_NAMES = Array.from(new Set(Object.values(componentIconMap)));

export const SECTION_META = [
  {
    key: 'basic',
    label: '基本信息',
    icon: Settings2,
    description: '编码创建后不可修改；分组与排序决定编辑器组件面板中的位置。',
  },
  {
    key: 'childTypes',
    label: '子组件类型',
    icon: Blocks,
    description: '勾选允许拖入该组件的子组件；一个都不选表示不限制，「禁止子组件」则一个都不允许。',
  },
  {
    key: 'descriptor',
    label: '组件描述符',
    icon: FileJson,
    description: '系统组件的 Schema 由 packages/components 同步，这里只读展示。',
  },
] as const;
