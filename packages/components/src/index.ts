export { Page, PageConfig } from './Page';
export * from './Container';
// Scene（vxe-table）/ Charts（echarts）不在桶入口静态再导出：
// 一旦 `export *`，任何 `import { ... } from '@free-code/components'` 的模块（含 renderer 的
// RendererRoot、editor 的画布）都会在首屏把 vxe-table + echarts 整包拽进来（dev 下约 12MB）。
// 运行时组件统一走 componentRegistry 的异步 loader，Schema 走 configRegistry（纯数据）。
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
