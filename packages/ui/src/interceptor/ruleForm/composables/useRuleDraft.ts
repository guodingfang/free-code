import { computed, ref, watch, type ComputedRef, type Ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import {
  OP_META,
  emptyRow,
  parseStorageExpr,
  storageExpr,
  validateRow,
  valueSources,
  type EditableRow,
  type OpMeta,
  type Phase,
  type RuleField,
  type StorageRef,
  type ValueSource,
} from '../../ruleMeta';
import { buildStaticCandidates, groupCandidates, type ContextCandidate } from '../../contextCandidates';
import { freshStorage } from '../constants';

/** 草稿被整体替换的原因：打开弹窗（全量重算） / 切换操作类型（只重算值相关） */
export type RuleDraftResetReason = 'open' | 'opChange';

export interface RuleDraftOptions {
  modelValue: () => boolean;
  phase: () => Phase;
  row: () => EditableRow | null;
  contextCandidates: () => ContextCandidate[];
}

export type RuleDraftEmit = {
  (event: 'update:modelValue', value: boolean): void;
  (event: 'submit', row: EditableRow): void;
  (event: 'delete'): void;
};

export interface RuleDraftApi {
  draft: Ref<EditableRow>;
  valueSource: Ref<ValueSource>;
  storageRef: Ref<StorageRef>;
  valueEditorRef: Ref<{ insertAtCursor: (text: string) => void } | undefined>;
  allowedSources: ComputedRef<ValueSource[]>;
  showValueSource: ComputedRef<boolean>;
  valueLanguage: ComputedRef<string>;
  candidateGroups: ComputedRef<Array<[string, ContextCandidate[]]>>;
  meta: () => OpMeta;
  set: (field: RuleField, value: string) => void;
  onOpChange: (op: string) => void;
  syncStorageValue: () => void;
  onValueSourceChange: (next: ValueSource) => void;
  insertToValue: (text: string) => void;
  close: () => void;
  submit: () => void;
  removeRule: () => void;
  /** 草稿整体替换后通知其他表单分区（分环境取值等）重算各自的表单态 */
  registerReset: (hook: (reason: RuleDraftResetReason) => void) => void;
}

/**
 * 规则草稿的状态与提交逻辑：三种值来源落盘都是同一份文本，打开时按内容反推（parseStorageExpr / {{ }}）。
 */
export function useRuleDraft(options: RuleDraftOptions, emit: RuleDraftEmit): RuleDraftApi {
  const draft = ref<EditableRow>(emptyRow(options.phase()));
  const valueSource = ref<ValueSource>('const');
  const storageRef = ref<StorageRef>(freshStorage());
  const valueEditorRef = ref<{ insertAtCursor: (text: string) => void }>();
  const resetHooks: Array<(reason: RuleDraftResetReason) => void> = [];

  const notifyReset = (reason: RuleDraftResetReason) => resetHooks.forEach((hook) => hook(reason));

  watch(options.modelValue, (visible) => {
    if (!visible) return;
    // 每次打开用入参重建草稿（row 为 null → 空新增；非 null → 拷贝编辑，避免改到宿主行）。
    // valueByEnv 是嵌套对象，要单独再拷一层，否则取消后改动仍留在宿主行上。
    const sourceRow = options.row();
    draft.value = sourceRow
      ? { ...sourceRow, valueByEnv: { ...(sourceRow.valueByEnv ?? {}) } }
      : emptyRow(options.phase());
    notifyReset('open');
    // 类型由内容反推：存储读取 → storage，含 {{ }} → expr，其余 → const；解析失败时原文保留。
    const parsedStorage = parseStorageExpr(draft.value.value);
    if (parsedStorage) {
      valueSource.value = 'storage';
      storageRef.value = parsedStorage;
    } else {
      valueSource.value = draft.value.value.includes('{{') ? 'expr' : 'const';
      storageRef.value = freshStorage();
    }
  });

  const meta = (): OpMeta => OP_META[draft.value.op] || OP_META[options.phase() === 'before' ? 'setHeader' : 'pick'];

  const set = (field: RuleField, value: string) => {
    (draft.value as any)[field] = value;
  };
  /** 切换操作：清空内容字段与值类型，保留启用/条件（防止上一 op 的残留值误带） */
  const onOpChange = (op: string) => {
    draft.value = { ...emptyRow(options.phase()), op, enabled: draft.value.enabled, when: draft.value.when };
    valueSource.value = 'const';
    storageRef.value = freshStorage();
    notifyReset('opChange');
  };

  /** 存储模式下 value 由 storageRef 派生：key 为空即清空，且只在存储模式才允许改写 */
  const syncStorageValue = () => {
    if (valueSource.value !== 'storage') return;
    draft.value.value = storageRef.value.key.trim() ? storageExpr(storageRef.value) : '';
  };
  const onValueSourceChange = (next: ValueSource) => {
    valueSource.value = next;
    if (next === 'storage') syncStorageValue();
    // 切回常量 / 表达式时保留原文：{{ ... }} 落到表达式是自然的，落到常量则按字面量字符串处理
  };

  const close = () => emit('update:modelValue', false);
  const submit = () => {
    const error = validateRow(draft.value);
    if (error) {
      ElMessage.warning(error);
      return;
    }
    emit('submit', { ...draft.value });
    close();
  };
  /** 删除当前规则：二次确认（不可撤销，删除后仍需在上层「确定」才落盘） */
  const removeRule = () => {
    ElMessageBox.confirm('删除后该规则会立即从列表移除，保存整层配置后生效。确定删除吗？', '删除规则', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
      confirmButtonClass: 'el-button--danger',
    })
      .then(() => {
        emit('delete');
        close();
      })
      .catch(() => {
        /* 取消：什么都不做 */
      });
  };

  const allowedSources = computed(() => valueSources(draft.value.op));
  const showValueSource = computed(() => allowedSources.value.length > 1);
  /** 值的编辑器语言：刻意不用 json —— 普通字符串会满屏红波浪线，宁可放弃 JSON 校验也不要假报错 */
  const valueLanguage = computed(() => (valueSource.value === 'expr' ? 'javascript' : 'plaintext'));

  const insertToValue = (text: string) => {
    const codeEditor = valueEditorRef.value;
    if (codeEditor) {
      codeEditor.insertAtCursor(text);
      return;
    }
    // monaco 是懒加载的，弹窗刚打开时 ref 可能还没就位 —— 退化为追加，别让点击静默失效
    draft.value.value = `${draft.value.value}${text}`;
  };

  /** 「插入变量」候选：静态候选 + 宿主传入的页面候选，分组合并 */
  const candidateGroups = computed(() =>
    groupCandidates([...options.contextCandidates(), ...buildStaticCandidates(options.phase(), draft.value.op)]),
  );

  return {
    draft,
    valueSource,
    storageRef,
    valueEditorRef,
    allowedSources,
    showValueSource,
    valueLanguage,
    candidateGroups,
    meta,
    set,
    onOpChange,
    syncStorageValue,
    onValueSourceChange,
    insertToValue,
    close,
    submit,
    removeRule,
    registerReset: (hook) => resetHooks.push(hook),
  };
}
