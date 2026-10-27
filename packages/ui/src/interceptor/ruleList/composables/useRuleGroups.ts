import { computed, ref, watch, type ComputedRef, type Ref } from 'vue';
import type { RequestInterceptors } from '@free-code/types';
import { normalizeInterceptors, rowFromRule, type EditableRow, type Phase } from '../../ruleMeta';

export interface RuleGroupsOptions {
  modelValue: () => RequestInterceptors | null;
  only: () => 'before' | 'after' | 'all';
}

export type RuleGroupsEmit = (event: 'update:modelValue', value: RequestInterceptors | null) => void;

export interface RuleGroupsApi {
  beforeRows: Ref<EditableRow[]>;
  afterRows: Ref<EditableRow[]>;
  total: ComputedRef<number>;
  rowsOf: (phase: Phase) => EditableRow[];
  showPhase: (phase: Phase) => boolean;
  setEnabled: (phase: Phase, index: number, value: boolean) => void;
  move: (phase: Phase, index: number, direction: -1 | 1) => void;
  removeRow: (phase: Phase, index: number) => void;
  formVisible: Ref<boolean>;
  formPhase: Ref<Phase>;
  formIndex: Ref<number>;
  formTitle: ComputedRef<string>;
  formRow: ComputedRef<EditableRow | null>;
  openForm: (phase: Phase, index: number) => void;
  onFormSubmit: (row: EditableRow) => void;
  closeForm: () => void;
  deleteFormRow: () => void;
}

/**
 * 某一层拦截器的规则分组状态：前置 / 后置行、启停排序删除、单条规则弹窗。
 * 任何改动立即经 normalizeInterceptors 序列化后 emit，宿主无需再套一层「确定」。
 */
export function useRuleGroups(
  options: RuleGroupsOptions,
  readonly: () => boolean,
  emit: RuleGroupsEmit,
): RuleGroupsApi {
  const beforeRows = ref<EditableRow[]>([]);
  const afterRows = ref<EditableRow[]>([]);

  const syncFromValue = (value: RequestInterceptors | null) => {
    beforeRows.value = (value?.before || []).map((rule) => rowFromRule('before', rule));
    afterRows.value = (value?.after || []).map((rule) => rowFromRule('after', rule));
  };
  watch(options.modelValue, syncFromValue, { immediate: true });

  const rowsOf = (phase: Phase): EditableRow[] => (phase === 'before' ? beforeRows.value : afterRows.value);
  const showPhase = (phase: Phase) => options.only() === 'all' || options.only() === phase;
  const commit = () =>
    emit('update:modelValue', normalizeInterceptors(beforeRows.value, afterRows.value, options.only()));

  const total = computed(
    () => (showPhase('before') ? beforeRows.value.length : 0) + (showPhase('after') ? afterRows.value.length : 0),
  );

  const setEnabled = (phase: Phase, index: number, value: boolean) => {
    rowsOf(phase)[index].enabled = value;
    commit();
  };
  const move = (phase: Phase, index: number, direction: -1 | 1) => {
    const rows = rowsOf(phase);
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= rows.length) return;
    const [row] = rows.splice(index, 1);
    rows.splice(targetIndex, 0, row);
    commit();
  };
  const removeRow = (phase: Phase, index: number) => {
    rowsOf(phase).splice(index, 1);
    commit();
  };

  // —— 单条规则表单弹窗（新增 index=-1；编辑 index=i；readonly 时同样可点开查看）——
  const formVisible = ref(false);
  const formPhase = ref<Phase>('before');
  const formIndex = ref(-1);
  const formTitle = computed(() => (readonly() ? '查看规则' : formIndex.value < 0 ? '新增规则' : '编辑规则'));
  const formRow = computed<EditableRow | null>(() =>
    formIndex.value < 0 ? null : (rowsOf(formPhase.value)[formIndex.value] ?? null),
  );
  const openForm = (phase: Phase, index: number) => {
    formPhase.value = phase;
    formIndex.value = index;
    formVisible.value = true;
  };
  const onFormSubmit = (row: EditableRow) => {
    const rows = rowsOf(formPhase.value);
    if (formIndex.value < 0) rows.push(row);
    else rows[formIndex.value] = row;
    commit();
  };

  const closeForm = () => {
    formVisible.value = false;
  };
  const deleteFormRow = () => {
    if (formIndex.value >= 0) removeRow(formPhase.value, formIndex.value);
  };

  return {
    beforeRows,
    afterRows,
    total,
    rowsOf,
    showPhase,
    setEnabled,
    move,
    removeRow,
    formVisible,
    formPhase,
    formIndex,
    formTitle,
    formRow,
    openForm,
    onFormSubmit,
    closeForm,
    deleteFormRow,
  };
}
