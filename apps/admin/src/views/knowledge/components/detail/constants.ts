import type { ITableColumn } from '@free-code/plugins/vxe-grid';
import type { PropDescriptor } from '@/api';
import CodeIcon from '~icons/lucide/code';
import Info from '~icons/lucide/info';
import Layers from '~icons/lucide/layers';
import LinkIcon from '~icons/lucide/link';
import ListIcon from '~icons/lucide/list';
import Palette from '~icons/lucide/palette';
import Zap from '~icons/lucide/zap';

export type ComponentSectionKey = 'overview' | 'props' | 'events' | 'slots' | 'binding' | 'style' | 'examples';

export interface ComponentSectionDef {
  key: ComponentSectionKey;
  label: string;
  icon: any;
  description: string;
}

export const SECTION_META: ComponentSectionDef[] = [
  { key: 'overview', label: '概览', icon: Info, description: '组件定位、来源与语义描述。' },
  {
    key: 'props',
    label: '属性契约',
    icon: ListIcon,
    description: '右侧属性面板可配置的字段；「接数据」表示可绑定数据源字段。',
  },
  { key: 'events', label: '事件契约', icon: Zap, description: '组件声明的事件及可挂载的动作。' },
  { key: 'slots', label: '插槽契约', icon: Layers, description: '具名插槽与可放入的子组件。' },
  { key: 'binding', label: '数据绑定', icon: LinkIcon, description: '数据源字段到组件属性的绑定规则。' },
  { key: 'style', label: '默认样式', icon: Palette, description: '组件初始化时写入的默认样式值。' },
  { key: 'examples', label: '示例', icon: CodeIcon, description: '契约示例，可直接参考配置方式。' },
];

export interface PropRow extends PropDescriptor {
  key: string;
  pathLabel: string;
}

export const propColumns: ITableColumn[] = [
  { field: 'pathLabel', title: '路径', minWidth: 170, align: 'left', slots: { default: 'pathLabel' } },
  { field: 'control', title: '控件', width: 110, slots: { default: 'control' } },
  { field: 'type', title: '类型', width: 72, slots: { default: 'type' } },
  { field: 'default', title: '默认值', minWidth: 110, align: 'left', slots: { default: 'defaultValue' } },
  { field: 'enum', title: '枚举', minWidth: 110, align: 'left', slots: { default: 'enum' } },
  { field: 'binding', title: '标记', width: 100, slots: { default: 'flags' } },
];

export function formatDefault(value: unknown): string {
  if (value === undefined) return '—';
  if (typeof value === 'string') return value;
  return JSON.stringify(value);
}

export function countOf(value: unknown): number {
  if (!value) return 0;
  if (Array.isArray(value)) return value.length;
  if (typeof value === 'object') return Object.keys(value as Record<string, unknown>).length;
  return 0;
}
