/**
 * 组件内部有序列表的注册表：实现在 `@free-code/types`。
 *
 * 放在 types 是因为 `@free-code/components`（渲染链）也要用它来应用展示覆盖，
 * 而 components 不允许依赖 ui。这里只做再导出，保持 ui 内 `./orderable` 的引用路径不变。
 */
export {
  applyListView,
  findOrderableList,
  gridSections,
  isListOrderable,
  listKeysOf,
  listRows,
  ORDERABLE_LISTS,
  orderableListsOf,
  reorderList,
  safeList,
} from '@free-code/types';
export type { OrderableListDef, OrderableRow, OrderableSection } from '@free-code/types';
