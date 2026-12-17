/**
 * 轻量入口：只导出渲染引擎 / 注册表 / 事件 / Effects，不导出任何运行时组件实现。
 * renderer、编辑器画布与工具链从 `@free-code/components/core` 取；组件实现仍走 componentRegistry 异步 loader。
 */

export { default as FreeRender } from './FreeRender/FreeRender';
export { resolveConfig, collectApiIds, collectDictTypes, collectDictTypesFromProps } from './FreeRender/resolveConfig';
export {
  vLoadingPlaceholder,
  resolveElementLoadingPlaceholder,
  collectBoundApiIds,
  collectBoundDictTypes,
  isElementDataLoading,
  isFormFieldComponentType,
  FORM_FIELD_COMPONENT_TYPES,
} from './FreeRender/loadingPlaceholder';
export type {
  LoadingPlaceholderDirectiveValue,
  LoadingPlaceholderStores,
  ResolvedElementLoadingPlaceholder,
} from './FreeRender/loadingPlaceholder';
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
  preloadComponentTypes,
} from './FreeRender/registry';
export type { ComponentLoader, ComponentConfig } from './FreeRender/registry';

export { componentCatalog } from './catalog';
export type { ComponentCatalogGroup, ComponentCatalogItem } from './catalog';

export { default as PageConfig } from './Page/Schema';

// 表格列能力的纯函数：编辑器列面板与 TablePro 共用同一份「类型 → 落库字段」映射，
// 两边各写一份必然分叉（编辑器存的 type 与运行期认的值对不上）
export {
  COLUMN_KIND_OPTIONS,
  readColumnKind,
  writeColumnKind,
  isActionColumn,
  isEnumColumn,
  isTagColumn,
  readActionButtons,
  readEnumOptions,
  readSelectionVar,
  pickSelectedIds,
  hasSelectionColumn,
  isGroupColumn,
  walkColumns,
  collectLeafColumns,
  columnAtPath,
} from './Scene/TablePro/tableActions';
export type { ColumnKindOption, ColumnRenderKind, EnumOption } from './Scene/TablePro/tableActions';

// 多级表头的列树增删改（编辑器列面板用；按索引路径操作，与 actionSlotName 同一口径）
export {
  appendChildColumn,
  columnLabel,
  hasColumnAt,
  insertColumnAt,
  removeColumnAt,
  reorderColumnAt,
  updateColumnAt,
} from './Scene/TablePro/columnTree';
export type { ColumnPath } from './Scene/TablePro/columnTree';

// 列按路径取值（动态表的嵌套字段，如 chargeMap['01_xxx'][0]）
export { formatValuePath, isValuePath, parseValuePath, readPathValue } from './Scene/TablePro/pathValue';
export type { ValuePath } from './Scene/TablePro/pathValue';
