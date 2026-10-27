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
 * 规则草稿的状态与提交逻辑。
 *
 * **值由「值类型」决定控件**（见 ruleMeta 的 ValueSource）：
 *   常量 → 纯文本框；表达式 → CodeEditor + 「插入变量」下拉；存储 → session/local + key。
 * 三者落盘都是同一份文本，所以类型是纯表单态，打开时按内容反推（parseStorageExpr / {{ }}）。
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
    // 类型由内容反推：能解析成存储读取 → 存储；含 {{ }} → 表达式；其余 → 常量。
    // 解析不出存储形状时值文本原样保留，不会丢内容（只是显示成表达式 / 常量）。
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

  /**
   * 存储模式下 value 是 storageRef 的派生文本：key 一空就清掉，别让上一种类型的残留值混进来。
   * 带类型守卫是因为它也挂在 ElCheckbox 的更新上 —— 只在存储模式才允许改写 value。
   */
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
  /**
   * 值的编辑器语言。**刻意不用 json**：常量侧的主用例是普通字符串（`abc` 在 json 语言下
   * 会满屏红波浪线），表达式侧 `{{ a === b }}` 在 javascript 下是合法块语句。
   * 宁可不要 JSON 校验，也不要假报错。
   */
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
