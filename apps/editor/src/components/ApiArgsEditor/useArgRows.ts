import { computed, ref, watch } from 'vue';
import type { ComputedRef, Ref } from 'vue';
import { usePageStore } from '@free-code/store';
import type { ApiArgMode } from '@free-code/types';
import { useMultiSelect } from '@/composables/useMultiSelect';
import { confirmDelete } from '@/utils/confirm';
import { apiArgDefaultMode, collectFormFields, varExpr } from './helpers';
import type { ApiArgRow, BindingCandidate } from './helpers';

/** 参数行草稿与多选状态（编辑器壳与行组件共用） */
export interface ArgRowsApi {
  rows: Ref<ApiArgRow[]>;
  defaultMode: ComputedRef<ApiArgMode>;
  /** 非 GET 才需要让用户选择 query/body（GET 只有 query，body 无意义） */
  showMode: ComputedRef<boolean>;
  bindingCandidates: ComputedRef<BindingCandidate[]>;
  patchRow: (index: number, patch: Partial<ApiArgRow>) => void;
  addArg: () => void;
  setArgMode: (index: number, mode: ApiArgMode) => void;

  // —— 多选删除 ——
  multiMode: Ref<boolean>;
  isChecked: (index: number) => boolean;
  isAllChecked: () => boolean;
  selectedCount: () => number;
  toggleAll: (value: boolean) => void;
  toggleMulti: () => void;
  cancelMulti: () => void;
  toggleCheck: (index: number) => void;
  removeSelectedArgs: () => Promise<void>;
}

export interface ArgRowsOptions {
  modelValue: () => ApiArgRow[];
  method: () => string;
  onChange: (rows: ApiArgRow[]) => void;
}

/**
 * 接口动态参数行：受控镜像父级数组、缺省归置通道、绑定候选与批量删除。
 */
export function useArgRows(options: ArgRowsOptions): ArgRowsApi {
  const pageStore = usePageStore();
  const rows = ref<ApiArgRow[]>([]);
  // 受控：本地镜像父级数组，任何编辑都通过 emit 回传新数组（子组件不直接改 prop）
  watch(
    options.modelValue,
    (value) => {
      rows.value = (value || []).map((argRow) => ({ ...argRow }));
    },
    { immediate: true, deep: true },
  );

  const defaultMode = computed(() => apiArgDefaultMode(options.method()));
  const showMode = computed(() => defaultMode.value === 'body');

  const commit = (next: ApiArgRow[]) => {
    rows.value = next;
    options.onChange(next.map((argRow) => ({ ...argRow })));
  };

  const patchRow = (index: number, patch: Partial<ApiArgRow>) => {
    commit(rows.value.map((argRow, rowIndex) => (rowIndex === index ? { ...argRow, ...patch } : argRow)));
  };

  // 变量/表单字段/数据源 候选
  const bindingCandidates = computed<BindingCandidate[]>(() => {
    const list: BindingCandidate[] = [];
    const varNames = new Set<string>();
    (pageStore.variables || []).forEach((variable) => {
      varNames.add(variable.name);
      // 对象类型标注出来：这类变量可以「参数名留空」整包展开成多个请求参数
      const isObjectType = variable.type === 'object';
      list.push({
        label: isObjectType ? `${variable.name}（对象）` : variable.name,
        expr: varExpr(variable.name),
        group: '全局变量',
      });
    });
    collectFormFields(pageStore.elements, pageStore.elementsMap).forEach((name) => {
      if (varNames.has(name)) return;
      varNames.add(name);
      list.push({ label: name, expr: varExpr(name), group: '表单字段' });
    });
    Object.keys(pageStore.apis || {}).forEach((id) => {
      list.push({ label: id, expr: `{{ apis.${id}.data }}`, group: '数据源' });
    });
    return list;
  });

  // ===== 多选删除（与 TransformRuleDialog / PageVar 同模式）=====
  const multi = useMultiSelect(() => rows.value);

  const addArg = () => commit([...rows.value, { key: '', value: '', mode: defaultMode.value }]);
  const setArgMode = (rowIndex: number, mode: ApiArgMode) => patchRow(rowIndex, { mode });

  /** 批量删除勾选参数（带二次确认），删除后退出多选 */
  const removeSelectedArgs = async () => {
    const count = multi.selectedCount();
    if (!count) return;
    const ok = await confirmDelete(`确定删除选中的 ${count} 条请求参数吗？删除后不可恢复。`);
    if (!ok) return;
    commit(rows.value.filter((_, index) => !multi.isChecked(index)));
    multi.cancelMulti();
  };

  return {
    rows,
    defaultMode,
    showMode,
    bindingCandidates,
    patchRow,
    addArg,
    setArgMode,

    multiMode: multi.multiMode,
    isChecked: multi.isChecked,
    isAllChecked: multi.isAllChecked,
    selectedCount: multi.selectedCount,
    toggleAll: multi.toggleAll,
    toggleMulti: multi.toggleMulti,
    cancelMulti: multi.cancelMulti,
    toggleCheck: multi.toggleCheck,
    removeSelectedArgs,
  };
}
