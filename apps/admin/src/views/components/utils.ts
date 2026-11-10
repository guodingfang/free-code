import { componentCatalog, configRegistry } from '@free-code/components/core';
import { componentIconMap } from '@free-code/icons';
import { NO_CHILD_COMPONENT_TYPE } from '@free-code/types';
import type { ComponentImportItem, ComponentVO } from '@free-code/types';

/** 资产的兜底图标，与编辑器里组合 / 业务组件入口保持一致 */
const ASSET_FALLBACK_ICONS: Record<string, string> = { composite: 'lucide:component', business: 'lucide:box' };

/**
 * 列表图标：库里的 icon 优先，空值回落编辑器默认图标（兼容存量无 icon 数据）。
 */
export function resolveComponentIcon(component: Pick<ComponentVO, 'code' | 'type' | 'icon'>): string {
  if (component.icon) return component.icon;
  return componentIconMap[component.code] ?? ASSET_FALLBACK_ICONS[component.type] ?? 'lucide:box';
}

/** 不在系统组件清单里但仍可作为子组件的类型：Composite 是编辑器「存为组件」产物的运行时拖入类型 */
export const EXTRA_CHILD_TYPE_LABELS: Record<string, string> = { Composite: '组合组件' };

/**
 * childTypes 是扁平 string[]；null / 空 = 不限制，仅含哨兵 = 禁止任何子组件。
 */
export const childTypesSummary = (childTypes: string[] | null): string => {
  if (!childTypes || childTypes.length === 0) return '不限制';
  if (childTypes.includes(NO_CHILD_COMPONENT_TYPE)) return '禁止子组件';
  const shown = childTypes.slice(0, 3).join('、');
  return childTypes.length > 3 ? `${shown} 等 ${childTypes.length} 个` : shown;
};

/**
 * 系统组件以 `@free-code/components` 为唯一真值；未注册或 disabled 的目录项跳过。
 */
export function buildSystemComponentImportItems(): ComponentImportItem[] {
  const items: ComponentImportItem[] = [];
  let sort = 10;
  for (const group of componentCatalog) {
    for (const item of group.items) {
      const schema = configRegistry[item.type];
      if (item.disabled || !schema) continue;
      items.push({ code: item.type, name: item.name, type: 'system', groupName: group.key, sort, schema });
      sort += 10;
    }
  }
  return items;
}
