import { reactive, ref } from 'vue';

/**
 * 扁平索引多选（列表工具栏「多选」→ 逐行勾选 → 批量删除）。
 * 勾选状态按行索引记录，与列表内容解耦；退出多选或取消时整体清空。
 */
export function useMultiSelect<Row>(getRows: () => Row[]) {
  const multiMode = ref(false);
  const checked = reactive<Record<number, boolean>>({});

  const clearChecked = () => {
    Object.keys(checked).forEach((key) => delete checked[Number(key)]);
  };
  const toggleMulti = () => {
    multiMode.value = !multiMode.value;
    if (!multiMode.value) clearChecked();
  };
  const cancelMulti = () => {
    multiMode.value = false;
    clearChecked();
  };
  const isChecked = (index: number) => !!checked[index];
  const toggleCheck = (index: number) => (checked[index] = !checked[index]);
  const selectedCount = () => Object.values(checked).filter(Boolean).length;
  const isAllChecked = () => {
    const rows = getRows();
    return rows.length > 0 && rows.every((_, index) => !!checked[index]);
  };
  const toggleAll = (value: boolean) => {
    getRows().forEach((_, index) => (checked[index] = value));
  };
  /** 勾选行索引（升序） */
  const checkedIndexes = () =>
    Object.keys(checked)
      .filter((key) => checked[Number(key)])
      .map(Number)
      .sort((firstIndex, secondIndex) => firstIndex - secondIndex);

  return {
    multiMode,
    checked,
    clearChecked,
    toggleMulti,
    cancelMulti,
    isChecked,
    toggleCheck,
    selectedCount,
    isAllChecked,
    toggleAll,
    checkedIndexes,
  };
}

/**
 * 带作用域的多选（一个容器内含多组列表，如事件卡片内每个事件各有一组动作）。
 * 作用域 key 通常是事件名。
 */
export function createMultiSelect<Scope extends string = string>() {
  /** 作用域 → 是否处于多选模式 */
  const multiMode = reactive<Record<string, boolean>>({});
  /** 作用域 → 行索引 → 是否勾选 */
  const checked = reactive<Record<string, Record<number, boolean>>>({});

  const toggleMulti = (scope: Scope) => {
    multiMode[scope] = !multiMode[scope];
    if (multiMode[scope]) checked[scope] = {};
    else delete checked[scope];
  };
  const cancelMulti = (scope: Scope) => {
    delete multiMode[scope];
    delete checked[scope];
  };
  const isChecked = (scope: Scope, index: number) => !!checked[scope]?.[index];
  const toggleCheck = (scope: Scope, index: number) => {
    if (!checked[scope]) checked[scope] = {};
    checked[scope][index] = !checked[scope][index];
  };
  const selectedCount = (scope: Scope) => Object.values(checked[scope] || {}).filter(Boolean).length;
  const isAllChecked = (scope: Scope, rows: unknown[]) =>
    rows.length > 0 && rows.every((_, index) => !!checked[scope]?.[index]);
  const toggleAll = (scope: Scope, rows: unknown[], value: boolean) => {
    if (!checked[scope]) checked[scope] = {};
    rows.forEach((_, index) => (checked[scope][index] = value));
  };
  /** 作用域内勾选行索引（升序） */
  const checkedIndexes = (scope: Scope) =>
    Object.keys(checked[scope] || {})
      .filter((key) => checked[scope][Number(key)])
      .map(Number)
      .sort((firstIndex, secondIndex) => firstIndex - secondIndex);

  return {
    multiMode,
    checked,
    toggleMulti,
    cancelMulti,
    isChecked,
    toggleCheck,
    selectedCount,
    isAllChecked,
    toggleAll,
    checkedIndexes,
  };
}
