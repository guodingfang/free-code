export { Page, PageConfig } from './Page';
export * from './Container';
// Scene（vxe-table）/ Charts（echarts）不进桶入口：`export *` 会让所有 importer（含 renderer 首屏）
// 把 vxe + echarts 整包拽进来（dev 下约 12MB）。运行时组件走 componentRegistry 异步 loader，Schema 走 configRegistry。
export * from './FormItems';
export * from './Functional';
export * from './LayoutComp';
export * from './BasicComp';
export { Composite, CompositeConfig } from './Composite';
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
// C 层：组件级懒加载注册表（供 RendererRoot 注入/覆盖，或按需引用内置全量注册表）
export {
  componentRegistry,
  configRegistry,
  createRegistryResolver,
  resolveComponent,
  resolveComponentConfig,
} from './FreeRender/registry';
export type { ComponentLoader, ComponentConfig } from './FreeRender/registry';
// 组件清单（标题 / 分组）：编辑器组件库与组件手册共用，纯数据
export { componentCatalog } from './catalog';
export type { ComponentCatalogGroup, ComponentCatalogItem } from './catalog';
