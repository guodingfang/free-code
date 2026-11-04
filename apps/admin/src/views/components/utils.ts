import { componentCatalog, configRegistry } from '@free-code/components';
import { componentIconMap } from '@free-code/icons';
import { NO_CHILD_COMPONENT_TYPE } from '@free-code/types';
import type { ComponentImportItem, ComponentVO } from '@free-code/types';

/** 资产的兜底图标，与编辑器里组合 / 业务组件入口保持一致 */
const ASSET_FALLBACK_ICONS: Record<string, string> = { composite: 'lucide:component', business: 'lucide:box' };

/**
 * 列表 / 弹窗展示用图标：优先取库里的 `icon`，空值时回落到编辑器组件库的默认图标。
 * 后端还没返回 `icon` 的存量数据也能正常显示。
 */
export function resolveComponentIcon(component: Pick<ComponentVO, 'code' | 'type' | 'icon'>): string {
  if (component.icon) return component.icon;
  return componentIconMap[component.code] ?? ASSET_FALLBACK_ICONS[component.type] ?? 'lucide:box';
}

/** 不在系统组件清单里但仍可作为子组件的类型：Composite 是编辑器「存为组件」产物的运行时拖入类型 */
export const EXTRA_CHILD_TYPE_LABELS: Record<string, string> = { Composite: '组合组件' };

/**
 * `childTypes` 后端是**扁平**的 string[]（允许拖入的子组件类型），不是按插槽分组的对象。
 * null / 空数组 = 不限制；只含哨兵 `NO_CHILD_COMPONENT_TYPE` = 禁止任何子组件。
 */
export const childTypesSummary = (childTypes: string[] | null): string => {
  if (!childTypes || childTypes.length === 0) return '不限制';
  if (childTypes.includes(NO_CHILD_COMPONENT_TYPE)) return '禁止子组件';
  const shown = childTypes.slice(0, 3).join('、');
  return childTypes.length > 3 ? `${shown} 等 ${childTypes.length} 个` : shown;
};

/**
 * 系统组件以 `@free-code/components` 为唯一真值：catalog 给名称 / 分组，configRegistry 给整份 Schema。
 * 未注册或标记 disabled 的目录项（如尚未实现的 Modal）没有可用的描述符，跳过。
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
