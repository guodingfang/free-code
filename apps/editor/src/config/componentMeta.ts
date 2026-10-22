import components from './components';
import { componentIconMap } from './iconMap';

export interface ComponentMeta {
  /** 组件中文名（左侧组件库展示名） */
  name: string;
  /** 组件图标（lucide 名称，经 Iconify `lucide:` 前缀访问） */
  icon: string;
  /** 分组标识（Scene / Form / Charts ...） */
  category: string;
  /** 分组中文名（场景组件 / 表单组件 ...） */
  categoryTitle: string;
}

/**
 * 组件注册表（左侧组件库）反查表：type → 展示元信息。
 *
 * 右侧面板头部、标签文案都从这里取，避免各处再维护一份 type → 中文名 / 图标的映射。
 * 未登记的组件（如 Page、历史数据里的废弃 type）返回 null，由调用方兜底。
 */
const metaMap = new Map<string, ComponentMeta>();

components.forEach((group) => {
  group.data.forEach((item) => {
    metaMap.set(item.type, {
      name: item.name,
      icon: componentIconMap[item.type] || 'lucide:box',
      category: group.type,
      categoryTitle: group.title,
    });
  });
});

export const getComponentMeta = (type?: string): ComponentMeta | null => (type ? metaMap.get(type) || null : null);
