/**
 * 轻量入口：只导出渲染引擎 / 注册表 / 事件 / Effects，不导出任何运行时组件实现。
 * renderer、编辑器画布与工具链从 `@free-code/components/core` 取；组件实现仍走 componentRegistry 异步 loader。
 */

export { default as FreeRender } from './FreeRender/FreeRender';
export { resolveConfig, collectApiIds, collectDictTypes, collectDictTypesFromProps } from './FreeRender/resolveConfig';
export { extractRows } from './FreeRender/structure';
export { applyTransforms } from './FreeRender/transform';

export { buildEventHandlers, runActions } from './events/dispatcher';
export type { EventContext } from './events/dispatcher';

export { vEffect, effectRegistry, effectPresets, playEffectOnce } from './Effects';
export type {
  EffectContext,
  EffectDirectiveValue,
  EffectInstance,
  EffectPreset,
  EffectTrigger,
  ResolvedEffectConfig,
} from './Effects';

export {
  componentRegistry,
  configRegistry,
  createRegistryResolver,
  resolveComponent,
  resolveComponentConfig,
} from './FreeRender/registry';
export type { ComponentLoader, ComponentConfig } from './FreeRender/registry';

export { componentCatalog } from './catalog';
export type { ComponentCatalogGroup, ComponentCatalogItem } from './catalog';

export { default as PageConfig } from './Page/Schema';
