import { componentCatalog, componentRegistry, configRegistry } from '@free-code/components';
import type { ComponentConfig } from '@free-code/components';
import { componentIconMap } from '@free-code/icons';

/**
 * 手册数据全部从 `@free-code/components` 读取（catalog / registry / configRegistry）；
 * 新增组件进了注册表就自动出现。
 */
export interface HandbookComponent {
  type: string;
  title: string;
  groupKey: string;
  groupTitle: string;
  icon: string;
  schema: ComponentConfig;
}

export interface HandbookGroup {
  key: string;
  title: string;
  components: HandbookComponent[];
}

interface CatalogMeta {
  title: string;
  groupKey: string;
  groupTitle: string;
}

const catalogMeta = new Map<string, CatalogMeta>();
componentCatalog.forEach((group) => {
  group.items.forEach((item) => {
    if (!catalogMeta.has(item.type)) {
      catalogMeta.set(item.type, { title: item.name, groupKey: group.key, groupTitle: group.title });
    }
  });
});

/** 清单外、但已注册的组件（Tabs 的子项 Tab、组合组件 Composite） */
const EXTRA_TITLES: Record<string, string> = {
  Tab: '选项卡',
  Composite: '组合组件',
};

function toComponent(type: string, meta: CatalogMeta): HandbookComponent {
  return {
    type,
    title: meta.title,
    groupKey: meta.groupKey,
    groupTitle: meta.groupTitle,
    icon: componentIconMap[type] || 'lucide:box',
    schema: configRegistry[type] || {},
  };
}

/** 只收录「有 Schema 且有运行时组件」的类型：清单里未实现的条目（Modal / IFrame）自动跳过 */
const registeredTypes = Object.keys(configRegistry).filter((type) => Boolean(componentRegistry[type]));
const registeredSet = new Set(registeredTypes);

export const handbookGroups: HandbookGroup[] = [];

componentCatalog.forEach((group) => {
  const components = group.items
    .filter((item) => registeredSet.has(item.type))
    .map((item) => toComponent(item.type, catalogMeta.get(item.type)!));
  if (components.length) {
    handbookGroups.push({ key: group.key, title: group.title, components });
  }
});

const groupedTypes = new Set(handbookGroups.flatMap((group) => group.components.map((item) => item.type)));
const extraComponents = registeredTypes
  .filter((type) => !groupedTypes.has(type))
  .map((type) =>
    toComponent(type, { title: EXTRA_TITLES[type] || type, groupKey: 'internal', groupTitle: '内部组件' }),
  );

if (extraComponents.length) {
  handbookGroups.push({ key: 'internal', title: '内部组件', components: extraComponents });
}

export const handbookComponents: HandbookComponent[] = handbookGroups.flatMap((group) => group.components);

export const componentByType = new Map<string, HandbookComponent>(
  handbookComponents.map((component) => [component.type, component]),
);

export const firstComponentType = handbookComponents[0]?.type || '';

export function findComponent(type?: string): HandbookComponent | undefined {
  return type ? componentByType.get(type) : undefined;
}
