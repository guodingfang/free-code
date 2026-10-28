/**
 * AI 组件白名单与默认配置。
 *
 * 白名单来自左侧面板的组件清单（`config/components.ts`），但只保留真正能渲染的类型：
 * - 清单里 `disabled` 的条目（弹框、上传等未完成组件）不提供给模型；
 * - `configRegistry` 里没有默认配置的类型同样剔除（拖进画布也没法渲染）；
 * - AI 回填时若用到清单之外的组件，按校验错误处理，错误文案里给出可用类型。
 */
import { configRegistry } from '@free-code/components';
import type { ConfigType } from '@free-code/types';
import components from '@/config/components';

interface CatalogSourceItem {
  icon: string;
  name: string;
  type: string;
  disabled?: boolean;
}

export interface AiComponentCatalogItem {
  type: string;
  name: string;
}

const groups = components as Array<{ type: string; title: string; data: CatalogSourceItem[] }>;

function isRenderable(type: string): boolean {
  return Boolean(type) && Boolean(configRegistry[type]);
}

/** 供请求体 context.componentCatalog 使用：只给 type / name */
export const aiComponentCatalog: AiComponentCatalogItem[] = (() => {
  const seen = new Set<string>();
  const catalog: AiComponentCatalogItem[] = [];
  for (const group of groups) {
    for (const item of group.data) {
      if (item.disabled || !isRenderable(item.type) || seen.has(item.type)) continue;
      seen.add(item.type);
      catalog.push({ type: item.type, name: item.name });
    }
  }
  return catalog;
})();

const nameByType = new Map(aiComponentCatalog.map((item) => [item.type, item.name]));

/** 允许 AI 使用的组件类型（包含拖拽清单里的 Composite 等内部类型） */
export const aiAllowedComponentTypes: string[] = (() => {
  const allowed = new Set(aiComponentCatalog.map((item) => item.type));
  Object.keys(configRegistry).forEach((type) => allowed.add(type));
  return [...allowed];
})();

const allowedTypeSet = new Set(aiAllowedComponentTypes);

export function isAiComponentType(type: string): boolean {
  return allowedTypeSet.has(type);
}

export function getAiComponentName(type: string): string {
  return nameByType.get(type) || type;
}

/** 组件声明的具名插槽（过滤编辑器内部的虚拟放置区） */
export function getAiComponentSlots(type: string): string[] {
  const declared = (configRegistry[type]?.slots || []) as Array<{ name?: string; virtual?: boolean }>;
  return declared
    .filter(
      (slot) => slot && typeof slot.name === 'string' && slot.name && slot.name !== '__dropZone__' && !slot.virtual,
    )
    .map((slot) => slot.name as string);
}

function createDefaultApiRef(): ConfigType['api'] {
  return { apiId: null, sourceField: '' };
}

/**
 * 用注册表里的 Schema 默认值补齐一个完整的 config。
 * `configRegistry[type].config` 各组件写法不完全一致（有的缺 events / api），
 * 这里统一收敛成 ConfigType 的六个字段。
 */
export function createAiComponentConfig(type: string): ConfigType {
  const defaults = (configRegistry[type]?.config || {}) as Partial<ConfigType>;
  return {
    props: (defaults.props as Record<string, unknown>) || {},
    style: defaults.style || {},
    scopeCss: defaults.scopeCss || '',
    scopeStyle: defaults.scopeStyle || {},
    events: defaults.events || [],
    api: { ...createDefaultApiRef(), ...(defaults.api || {}) },
    source: defaults.source ?? '',
  };
}

/**
 * 传给模型的 schema 结构说明。
 *
 * 只写模型会写错的地方：本仓库是「轻量树 + 扁平表」，不是文档示例里的 `children: string[]`。
 */
export const AI_SCHEMA_CONTRACT = [
  '本系统页面结构由两部分组成，必须同时返回：',
  '1. elements：元素树数组，只描述层级。节点形如 { id, type, name, elements: 子节点[], slots?: [{ name, elements }] }。',
  '2. elementsMap：扁平对象，key 为元素 id，value 为元素自身数据 { id, type, name, parentId?, config }。',
  'config 必须包含：props（组件属性）、style（行内样式）、scopeCss（字符串）、scopeStyle（对象）、events（数组）、api（{ apiId, sourceField }）、source（数据源解析结果，通常为空字符串）。',
  'elements 树中的 id 必须都能在 elementsMap 中找到；elementsMap 中不应出现树里不存在的元素。',
  '具备具名插槽的组件（如 CardPro 的 header / footer），插槽内容放在节点的 slots 数组中，而不是 elementsMap 条目里。',
  '不要输出 pageId / pageName 之外的页面级配置（variables / dicts / config / events / styleSetIds 会被忽略）。',
  '页面接口放在顶层 apis 对象里，key 为接口 id。',
].join('\n');
