export { Page, PageConfig } from './Page';
export * from './Container';
export * from './Scene';
export * from './FormItems';
export * from './Functional';
export * from './LayoutComp';
export * from './BasicComp';
export * from './Charts';
export { Composite, CompositeConfig } from './Composite';
export { default as FreeRender } from './FreeRender/FreeRender';
export { resolveConfig, collectApiIds, collectDictTypes, collectDictTypesFromProps } from './FreeRender/resolveConfig';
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
// C 层：组件级懒加载注册表（供 RendererRoot 注入/覆盖，或按需引用内置全量注册表）
export { componentRegistry, configRegistry, createRegistryResolver } from './FreeRender/registry';
export type { ComponentLoader, ComponentConfig } from './FreeRender/registry';
