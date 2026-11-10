import { componentCatalog } from '@free-code/components/core';
import { componentIconMap } from './iconMap';

const getIcon = (type: string) => componentIconMap[type] ?? '';

export interface SysComItem {
  type: string;
  title: string;
  data: Array<{
    icon: string;
    name: string;
    type: string;
    disabled?: boolean;
  }>;
}

/**
 * 左侧组件库数据：清单在 `@free-code/components`，这里只补图标。
 */
const components: SysComItem[] = componentCatalog.map((group) => ({
  type: group.key,
  title: group.title,
  data: group.items.map((item) => ({
    icon: getIcon(item.type),
    name: item.name,
    type: item.type,
    ...(item.disabled ? { disabled: true } : {}),
  })),
}));

export default components;
