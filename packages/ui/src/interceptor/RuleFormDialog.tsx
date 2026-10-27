import { computed, defineAsyncComponent, defineComponent, ref, watch, type PropType } from 'vue';
import {
  ElButton,
  ElCheckbox,
  ElDropdown,
  ElDropdownItem,
  ElDropdownMenu,
  ElForm,
  ElFormItem,
  ElIcon,
  ElInput,
  ElMessage,
  ElMessageBox,
  ElOption,
  ElRadioButton,
  ElRadioGroup,
  ElSelect,
  ElSwitch,
} from 'element-plus';
import { ArrowDown, ArrowRight } from '@element-plus/icons-vue';
import { css, cx } from '@emotion/css';
import { evaluateCondition } from '@free-code/utils/expression';
import { ENV_KEYS, ENV_SHORT_LABELS, type EnvKey } from '@free-code/types';
import { Dialog } from '../Dialog';

// 懒加载 CodeEditor（monaco 静态依赖，不在 barrel 中导出）
const LazyCodeEditor = defineAsyncComponent(() => import('../CodeEditor/CodeEditor'));
import {
  AFTER_OPS,
  BEFORE_OPS,
  OP_META,
  emptyRow,
  envOverrideKeys,
  fieldLabel,
  fieldPlaceholder,
  hasValueField,
  isFieldRequired,
  parseStorageExpr,
  storageExpr,
  valueSources,
  type EditableRow,
  type Phase,
  type RuleField,
  type StorageRef,
  type ValueSource,
  validateRow,
} from './ruleMeta';
import { buildStaticCandidates, groupCandidates, type ContextCandidate } from './contextCandidates';

/** 「生效条件」预设：value 为 when 字段落盘值（空 = 恒真） */
interface WhenPreset {
  value: string;
  label: string;
}
const WHEN_PRESETS: WhenPreset[] = [
  { value: '', label: '始终生效（默认）' },
  { value: "{{env === 'dev'}}", label: '仅开发环境 (env=dev)' },
  { value: "{{env === 'stg'}}", label: '仅测试环境 (env=stg)' },
  { value: "{{env === 'pre'}}", label: '仅预发布环境 (env=pre)' },
  { value: "{{env === 'prd'}}", label: '仅生产环境 (env=prd)' },
  { value: "{{env !== 'prd'}}", label: '非生产环境 (env≠prd)' },
  { value: "{{sessionStorage.getItem('token')}}", label: '登录态存在时（sessionStorage.token）' },
  { value: "{{localStorage.getItem('token')}}", label: '登录态存在时（localStorage.token）' },
];
const WHEN_CUSTOM = '__custom__';

const VALUE_SOURCE_LABEL: Record<ValueSource, string> = { const: '常量', expr: '表达式', storage: '存储' };
const VALUE_SOURCE_TIP: Record<ValueSource, string> = {
  const: 'JSON 字面量或普通字符串，原样发出',
  expr: '运行期求值；整串为 {{ }} 时可返回任意类型',
  storage: '只读读取浏览器存储；key 不存在时为空',
};
const VALUE_SOURCE_PLACEHOLDER: Record<ValueSource, string> = {
  const: 'JSON 字面量或普通字符串',
  expr: '如 {{ vars.userId }}',
  storage: '存储的 key',
};

const formItemCss = css({ marginBottom: '16px' });
const inputCss = css({ width: '100%' });
const monoCss = css({ fontFamily: "'JetBrains Mono', Consolas, Menlo, monospace", fontSize: '12px' });
const stackCss = css({ width: '100%', display: 'flex', flexDirection: 'column', gap: '6px' });
/** 操作说明：轻底色条，比裸灰字更容易扫到，也和下方字段拉开层次 */
const opHintCss = css({
  marginTop: '6px',
  padding: '6px 10px',
  borderRadius: '6px',
  background: 'var(--background-color-subtle)',
  border: '1px solid var(--border-color-light)',
  fontSize: '12px',
  lineHeight: 1.6,
  color: 'var(--foreground-color-secondary)',
});
const fieldHintCss = css({ fontSize: '12px', lineHeight: 1.6, color: 'var(--foreground-color-secondary)' });
const sourceTipCss = css({ fontSize: '12px', lineHeight: 1.6, color: 'var(--foreground-color-secondary)' });
/** 生效条件解析失败时的输入框描边（红） */
const whenInputErrorCss = css({
  '& .el-input__wrapper': { boxShadow: '0 0 0 1px var(--el-color-danger) inset' },
});
const errorHintCss = css({ fontSize: '12px', color: 'var(--el-color-danger)', lineHeight: 1.6, marginTop: '4px' });
const editorBoxCss = css({
  width: '100%',
  height: '120px',
  border: '1px solid var(--border-color)',
  borderRadius: '8px',
  overflow: 'hidden',
});
const insertBarCss = css({ marginTop: '4px' });
const storageRowCss = css({ display: 'flex', alignItems: 'center', gap: '6px', width: '100%' });
const storageKindCss = css({ width: '136px', flexShrink: 0 });
const footerCss = css({ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' });
const footerActionsCss = css({ display: 'flex', alignItems: 'center', gap: '8px' });
const generatedCss = css({
  fontFamily: "'JetBrains Mono', Consolas, Menlo, monospace",
  fontSize: '12px',
  color: 'var(--el-text-color-placeholder)',
  lineHeight: 1.6,
  marginTop: '4px',
});
/** 分环境取值：头部一行（状态说明 + 展开开关），展开后每个环境一行 */
const envPanelCss = css({
  width: '100%',
  display: 'flex',
  flexDirection: 'column',
  gap: '8px',
  padding: '10px 12px',
  borderRadius: '8px',
  background: 'var(--background-color-subtle)',
  border: '1px solid var(--border-color-light)',
});
const envHeadCss = css({ display: 'flex', alignItems: 'center', gap: '10px' });
const envHeadHintCss = css({
  flex: '1 1 auto',
  minWidth: 0,
  fontSize: '12px',
  lineHeight: 1.6,
  color: 'var(--foreground-color-secondary)',
});
const envToggleCss = css({
  flexShrink: 0,
  display: 'inline-flex',
  alignItems: 'center',
  gap: '2px',
  padding: '0 2px',
  border: 'none',
  background: 'transparent',
  fontSize: '12px',
  lineHeight: '18px',
  color: 'var(--primary-color)',
  cursor: 'pointer',
  borderRadius: '4px',
  '&:hover': { textDecoration: 'underline' },
  '&:focus-visible': { outline: '2px solid var(--border-color-focus)', outlineOffset: '2px' },
});
const envRowsCss = css({ display: 'flex', flexDirection: 'column', gap: '6px' });
const envRowCss = css({ display: 'flex', alignItems: 'center', gap: '8px', width: '100%' });
const envInputCss = css({ flex: '1 1 auto', minWidth: 0 });
const envTagCss = css({
  width: '48px',
  flexShrink: 0,
  textAlign: 'center',
  fontSize: '12px',
  lineHeight: '22px',
  borderRadius: '4px',
  color: 'var(--foreground-color-secondary)',
  background: 'var(--background-color)',
  border: '1px solid var(--border-color-light)',
});
const envTagActiveCss = css({
  color: 'var(--primary-color)',
  borderColor: 'var(--primary-color)',
  background: 'color-mix(in srgb, var(--primary-color) 10%, transparent)',
});
/** 单环境「重置」：清掉覆盖值，回落到默认值 */
const envResetCss = css({
  flexShrink: 0,
  padding: '0 2px',
  border: 'none',
  background: 'transparent',
  fontSize: '11px',
  lineHeight: '18px',
  color: 'var(--foreground-color-secondary)',
  cursor: 'pointer',
  borderRadius: '4px',
  '&:hover': { color: 'var(--primary-color)' },
  '&:focus-visible': { outline: '2px solid var(--border-color-focus)', outlineOffset: '2px' },
});
const envFootnoteCss = css({ fontSize: '11px', lineHeight: 1.6, color: 'var(--foreground-color-secondary)' });
const envSourceCss = css({ width: '76px', flexShrink: 0 });
const envStorageCss = css({
  flex: '1 1 auto',
  minWidth: 0,
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
});
const envStorageKindCss = css({ width: '118px', flexShrink: 0 });

/** 单个环境的值来源（表单态，与主 value 的 valueSource / storageRef 同构） */
interface EnvDraftEntry {
  source: ValueSource;
  storage: StorageRef;
}

const freshStorage = (): StorageRef => ({ kind: 'sessionStorage', key: '', asJson: false });

/**
 * 按已落盘文本反推每个环境的值来源（与主 value 的判定完全一致）：
 * 存储表达式 → storage；含 {{ }} → expr；其余 → const。
 * 反推不出存储形状时文本原样保留，只是显示成 expr / const，不会丢内容。
 */
function buildEnvDraft(row: EditableRow): Record<EnvKey, EnvDraftEntry> {
  const result = {} as Record<EnvKey, EnvDraftEntry>;
  ENV_KEYS.forEach((env) => {
    const text = row.valueByEnv[env];
    const parsed = text ? parseStorageExpr(text) : null;
    result[env] = parsed
      ? { source: 'storage', storage: parsed }
      : { source: text && text.includes('{{') ? 'expr' : 'const', storage: freshStorage() };
  });
  return result;
}

/**
 * InterceptorRuleFormDialog —— 单条拦截器规则录入/编辑表单弹窗。
 *
 * phase 决定可选 op 集合与默认 op；row 为空 = 新增（默认 op），否则预填编辑。
 * 确定时经 validateRow 校验必填后 emit submit(扁平 EditableRow)，序列化交给上层 save 统一做。
 * readonly：纯查看单条规则完整字段（操作/字段全锁）。
 *
 * **值由「值类型」决定控件**（见 ruleMeta 的 ValueSource）：
 *   常量 → 纯文本框；表达式 → CodeEditor + 「插入变量」下拉；存储 → session/local + key。
 * 三者落盘都是同一份文本，所以类型是纯表单态，打开时按内容反推（parseStorageExpr / {{ }}）。
 * 生效条件（when）不走这套：条件本质是布尔判定，用预设下拉 + 自定义输入框。
 *
 * 「插入变量」的页面级候选（变量 / 数据源）由宿主经 contextCandidates prop 传入，
 * 拿不到时只显示静态候选（env / data / raw / row / index）。
 */
export default defineComponent({
  name: 'InterceptorRuleFormDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    phase: { type: String as PropType<Phase>, required: true },
    row: { type: Object as PropType<EditableRow | null>, default: null },
    title: { type: String, default: '' },
    readonly: { type: Boolean, default: false },
    /** 页面级候选（vars / apis），由宿主构造；缺省只用静态候选 */
    contextCandidates: { type: Array as PropType<ContextCandidate[]>, default: () => [] },
  },
  emits: ['update:modelValue', 'submit', 'delete'],
  setup(props, { emit }) {
    const draft = ref<EditableRow>(emptyRow(props.phase));
    const valueSource = ref<ValueSource>('const');
    const storageRef = ref<StorageRef>({ kind: 'sessionStorage', key: '', asJson: false });
    const valueEditorRef = ref<{ insertAtCursor: (text: string) => void }>();
    /** 「分环境值」面板：已有覆盖时自动展开，否则默认收起（不占版面） */
    const envExpanded = ref(false);
    /** 每个环境的「值来源」表单态（常量 / 表达式 / 存储），随打开时按文本反推 */
    const envDraft = ref<Record<EnvKey, EnvDraftEntry>>(buildEnvDraft(draft.value));

    watch(
      () => props.modelValue,
      (visible) => {
        if (!visible) return;
        // 每次打开用入参重建草稿（row 为 null → 空新增；非 null → 拷贝编辑，避免改到宿主行）。
        // valueByEnv 是嵌套对象，要单独再拷一层，否则取消后改动仍留在宿主行上。
        draft.value = props.row
          ? { ...props.row, valueByEnv: { ...(props.row.valueByEnv ?? {}) } }
          : emptyRow(props.phase);
        envExpanded.value = envOverrideKeys(draft.value.valueByEnv).length > 0;
        envDraft.value = buildEnvDraft(draft.value);
        // 类型由内容反推：能解析成存储读取 → 存储；含 {{ }} → 表达式；其余 → 常量。
        // 解析不出存储形状时值文本原样保留，不会丢内容（只是显示成表达式 / 常量）。
        const parsedStorage = parseStorageExpr(draft.value.value);
        if (parsedStorage) {
          valueSource.value = 'storage';
          storageRef.value = parsedStorage;
        } else {
          valueSource.value = draft.value.value.includes('{{') ? 'expr' : 'const';
          storageRef.value = { kind: 'sessionStorage', key: '', asJson: false };
        }
      },
    );

    const meta = () => OP_META[draft.value.op] || OP_META[props.phase === 'before' ? 'setHeader' : 'pick'];

    const set = (field: RuleField, value: string) => {
      (draft.value as any)[field] = value;
    };
    /** 切换操作：清空内容字段与值类型，保留启用/条件（防止上一 op 的残留值误带） */
    const onOpChange = (op: string) => {
      draft.value = { ...emptyRow(props.phase), op, enabled: draft.value.enabled, when: draft.value.when };
      valueSource.value = 'const';
      storageRef.value = { kind: 'sessionStorage', key: '', asJson: false };
      envDraft.value = buildEnvDraft(draft.value);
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
      groupCandidates([...props.contextCandidates, ...buildStaticCandidates(props.phase, draft.value.op)]),
    );

    /** 「插入变量」下拉：只在表达式类型下出现，点开才展开候选 */
    const insertDropdown = () => {
      const groups = candidateGroups.value;
      if (!groups.length) return null;
      return (
        <ElDropdown trigger="click" onCommand={(command: string) => insertToValue(command)}>
          {{
            default: () => (
              <ElButton text size="small" type="primary">
                插入变量 ▾
              </ElButton>
            ),
            dropdown: () => (
              <ElDropdownMenu>
                {groups.flatMap(([group, items]) => [
                  <ElDropdownItem key={`group:${group}`} disabled>
                    {group}
                  </ElDropdownItem>,
                  ...items.map((candidate) => (
                    <ElDropdownItem key={candidate.expr} command={candidate.expr}>
                      <span class={monoCss}>{candidate.expr}</span>
                      <span class={fieldHintCss} style={{ marginLeft: '8px' }}>
                        {candidate.label}
                      </span>
                    </ElDropdownItem>
                  )),
                ])}
              </ElDropdownMenu>
            ),
          }}
        </ElDropdown>
      );
    };

    /** value / message 走 CodeEditor（monaco 懒加载）；value 挂 ref 才能「插入变量」 */
    const codeEditorInput = (field: 'value' | 'message', language: string) => (
      <div class={editorBoxCss}>
        <LazyCodeEditor
          ref={field === 'value' ? valueEditorRef : undefined}
          modelValue={draft.value[field]}
          language={language}
          height="120px"
          expandable
          readOnly={props.readonly}
          onUpdate:modelValue={(text: string) => set(field, text)}
        />
      </div>
    );

    /** 存储模式控件：session/local + key（+ 是否按 JSON 解析），值文本由三者派生 */
    const storageInput = () => (
      <div style={{ width: '100%' }}>
        <div class={storageRowCss}>
          <ElSelect
            class={storageKindCss}
            modelValue={storageRef.value.kind}
            disabled={props.readonly}
            onChange={(kind: string) => {
              storageRef.value.kind = kind as StorageRef['kind'];
              syncStorageValue();
            }}
          >
            <ElOption value="sessionStorage" label="sessionStorage" />
            <ElOption value="localStorage" label="localStorage" />
          </ElSelect>
          <ElInput
            class={monoCss}
            modelValue={storageRef.value.key}
            placeholder={VALUE_SOURCE_PLACEHOLDER.storage}
            disabled={props.readonly}
            onUpdate:modelValue={(key: string) => {
              storageRef.value.key = key;
              syncStorageValue();
            }}
          />
          <ElCheckbox
            modelValue={storageRef.value.asJson}
            disabled={props.readonly}
            onUpdate:modelValue={(asJson: string | number | boolean) => {
              storageRef.value.asJson = Boolean(asJson);
              syncStorageValue();
            }}
          >
            按 JSON 解析
          </ElCheckbox>
        </div>
        {draft.value.value ? <div class={generatedCss}>实际写入：{draft.value.value}</div> : null}
      </div>
    );

    /** 值控件按类型分发：存储是专属控件，常量 / 表达式共用编辑器（仅语言与插入栏不同） */
    const valueInput = () => {
      if (valueSource.value === 'storage') return storageInput();
      return (
        <div style={{ width: '100%' }}>
          {codeEditorInput('value', valueLanguage.value)}
          {props.readonly || valueSource.value !== 'expr' ? null : <div class={insertBarCss}>{insertDropdown()}</div>}
        </div>
      );
    };

    const plainInput = (field: RuleField) => (
      <ElInput
        class={monoCss}
        modelValue={draft.value[field]}
        placeholder={fieldPlaceholder(draft.value.op, field)}
        disabled={props.readonly}
        onUpdate:modelValue={(value: string) => set(field, value)}
      />
    );

    const renderField = (field: RuleField) => (
      <ElFormItem
        key={field}
        label={fieldLabel(draft.value.op, field)}
        required={isFieldRequired(draft.value.op, field)}
        class={formItemCss}
      >
        {field === 'value'
          ? valueInput()
          : field === 'message'
            ? codeEditorInput('message', 'plaintext')
            : plainInput(field)}
      </ElFormItem>
    );

    /** 「值类型」分段按钮 + 类型说明（说明换行放在下方，避免和按钮挤在一行） */
    const renderValueSource = () => (
      <ElFormItem key="__valueSource__" label="值类型" class={formItemCss}>
        <div class={stackCss}>
          <ElRadioGroup
            modelValue={valueSource.value}
            disabled={props.readonly}
            onUpdate:modelValue={(value: string | number | boolean | undefined) =>
              onValueSourceChange(value as ValueSource)
            }
          >
            {allowedSources.value.map((source) => (
              <ElRadioButton key={source} value={source}>
                {VALUE_SOURCE_LABEL[source]}
              </ElRadioButton>
            ))}
          </ElRadioGroup>
          <span class={sourceTipCss}>{VALUE_SOURCE_TIP[valueSource.value]}</span>
        </div>
      </ElFormItem>
    );

    /** 表单字段行；「值类型」插在 value 之前（fields 顺序决定位置，如 setColumn 在 path/field 之后） */
    const fieldRows = () => {
      const rows: any[] = [];
      meta()
        .fields.filter((field) => field !== 'when')
        .forEach((field) => {
          if (field === 'value' && showValueSource.value) rows.push(renderValueSource());
          rows.push(renderField(field));
        });
      return rows;
    };

    // —— 分环境取值（valueByEnv）——
    // 普通规则覆盖 value，fail 覆盖 message；都没配置的环境回落到主值。
    // 每个环境独立选「值来源」：常量 / 表达式 / 存储 —— 所以 dev 可以是常量、
    // prd 从 localStorage 拿，都落在同一份文本里（存储串仍是 {{ }} 表达式，运行时照常求值）。
    const showEnvValues = computed(() => hasValueField(draft.value.op) || draft.value.op === 'fail');
    const envKeys = computed(() => envOverrideKeys(draft.value.valueByEnv));
    const toggleEnvExpanded = () => (envExpanded.value = !envExpanded.value);

    /** 写入 / 清除某环境的覆盖值（空文本 = 继承默认值，不落键） */
    const setEnvValue = (env: EnvKey, text: string) => {
      if (text) draft.value.valueByEnv[env] = text;
      else delete draft.value.valueByEnv[env];
    };
    /** 存储控件 → 值文本；key 为空即视为「不覆盖」 */
    const syncEnvStorage = (env: EnvKey) => {
      const { storage } = envDraft.value[env];
      setEnvValue(env, storage.key.trim() ? storageExpr(storage) : '');
    };
    /** 切换某环境的值来源；切到存储时按存储控件重建文本（与主值同一套语义） */
    const setEnvSource = (env: EnvKey, next: ValueSource) => {
      envDraft.value[env].source = next;
      if (next === 'storage') syncEnvStorage(env);
    };
    const patchEnvStorage = (env: EnvKey, patch: Partial<StorageRef>) => {
      envDraft.value[env].storage = { ...envDraft.value[env].storage, ...patch };
      syncEnvStorage(env);
    };
    const resetEnvValue = (env: EnvKey) => {
      envDraft.value[env] = { source: 'const', storage: freshStorage() };
      setEnvValue(env, '');
    };

    const renderEnvRow = (env: EnvKey) => {
      const entry = envDraft.value[env];
      // op 不允许存储（如 setTimeout）时按表达式展示，避免下拉出现选项外的值
      const source: ValueSource = allowedSources.value.includes(entry.source) ? entry.source : 'expr';
      const overridden = draft.value.valueByEnv[env] !== undefined;
      return (
        <div class={envRowCss} key={env}>
          <span class={cx(envTagCss, overridden ? envTagActiveCss : '')}>{ENV_SHORT_LABELS[env]}</span>
          <ElSelect
            class={envSourceCss}
            modelValue={source}
            disabled={props.readonly}
            onChange={(value: string) => setEnvSource(env, value as ValueSource)}
          >
            {allowedSources.value.map((item) => (
              <ElOption key={item} value={item} label={VALUE_SOURCE_LABEL[item]} />
            ))}
          </ElSelect>
          {source === 'storage' ? (
            <div class={envStorageCss}>
              <ElSelect
                class={envStorageKindCss}
                modelValue={entry.storage.kind}
                disabled={props.readonly}
                onChange={(kind: string) => patchEnvStorage(env, { kind: kind as StorageRef['kind'] })}
              >
                <ElOption value="sessionStorage" label="sessionStorage" />
                <ElOption value="localStorage" label="localStorage" />
              </ElSelect>
              <ElInput
                class={cx(monoCss, envInputCss)}
                modelValue={entry.storage.key}
                placeholder="存储的 key"
                disabled={props.readonly}
                onUpdate:modelValue={(key: string) => patchEnvStorage(env, { key })}
              />
              <ElCheckbox
                modelValue={entry.storage.asJson}
                disabled={props.readonly}
                onUpdate:modelValue={(asJson: string | number | boolean) =>
                  patchEnvStorage(env, { asJson: Boolean(asJson) })
                }
              >
                JSON
              </ElCheckbox>
            </div>
          ) : (
            <ElInput
              class={cx(monoCss, envInputCss)}
              modelValue={draft.value.valueByEnv[env] ?? ''}
              placeholder={source === 'expr' ? '如 {{ vars.token }}' : '继承默认值'}
              disabled={props.readonly}
              clearable
              onUpdate:modelValue={(text: string) => setEnvValue(env, text)}
            />
          )}
          <button
            type="button"
            class={envResetCss}
            style={{ visibility: overridden && !props.readonly ? 'visible' : 'hidden' }}
            title="清除该环境的值，回落到默认值"
            onClick={() => resetEnvValue(env)}
          >
            重置
          </button>
        </div>
      );
    };

    const renderEnvValues = () => (
      <ElFormItem
        key="__valueByEnv__"
        label={draft.value.op === 'fail' ? '分环境文案' : '分环境值'}
        class={formItemCss}
      >
        <div class={envPanelCss}>
          <div class={envHeadCss}>
            <span class={envHeadHintCss}>
              {envKeys.value.length
                ? `已单独配置 ${envKeys.value.map((env) => ENV_SHORT_LABELS[env]).join('/')}，其余环境继承默认值`
                : '全部环境均使用上方默认值'}
            </span>
            <button type="button" class={envToggleCss} aria-expanded={envExpanded.value} onClick={toggleEnvExpanded}>
              {envExpanded.value ? '收起' : '按环境配置'}
              <ElIcon size={12}>{envExpanded.value ? <ArrowDown /> : <ArrowRight />}</ElIcon>
            </button>
          </div>
          {envExpanded.value ? (
            <div class={envRowsCss}>
              {ENV_KEYS.map((env) => renderEnvRow(env))}
              <div class={envFootnoteCss}>
                留空 = 继承默认值；支持常量 / JSON / {'{{ }}'} 表达式。显式空串写 ""，显式 null 写 null。
              </div>
            </div>
          ) : null}
        </div>
      </ElFormItem>
    );

    // —— 生效条件（when）预设下拉 + 自定义表达式 ——
    // 用独立标志追踪用户是否主动选了「自定义表达式」（选中后 getter 不再回弹到预设）
    const whenCustom = ref(false);
    // 每次弹窗打开时根据 when 值重算初始状态
    watch(
      () => props.modelValue,
      (visible) => {
        if (!visible) return;
        const whenExpr = draft.value.when;
        whenCustom.value = !!whenExpr && !WHEN_PRESETS.some((preset) => preset.value === whenExpr);
      },
      { immediate: true },
    );
    const whenPreset = computed({
      get: () => {
        if (whenCustom.value) return WHEN_CUSTOM;
        const whenExpr = draft.value.when;
        if (!whenExpr) return '';
        const hit = WHEN_PRESETS.find((preset) => preset.value === whenExpr);
        return hit ? hit.value : WHEN_CUSTOM;
      },
      set: (value: string) => {
        if (value === WHEN_CUSTOM) {
          whenCustom.value = true;
          return; // 切到自定义时不改 when，保留原值供编辑
        }
        whenCustom.value = false;
        set('when', value);
      },
    });
    const showCustomWhen = computed(() => whenCustom.value);

    /**
     * 条件合法性：非空且解析失败时预警。
     * 运行时对解析失败是「按恒真放行」（见 @free-code/store passWhen），
     * 所以写错条件不会报错、只会让规则对所有情况生效 —— 必须在编辑期暴露出来。
     * 用空 context 试算：标识符取到 undefined 不影响「能否解析」。
     */
    const whenError = computed(() => {
      const whenExpr = draft.value.when;
      if (!whenExpr.trim()) return '';
      try {
        evaluateCondition(whenExpr, {});
        return '';
      } catch (error: any) {
        return `表达式解析失败：${error?.message ?? error}。运行期将按「恒真」放行，规则会对所有情况生效。`;
      }
    });

    const renderWhen = () => (
      <ElFormItem label="生效条件" class={formItemCss}>
        <div class={stackCss}>
          <ElSelect
            modelValue={whenPreset.value}
            class={inputCss}
            disabled={props.readonly}
            onChange={(value: string) => (whenPreset.value = value)}
          >
            {WHEN_PRESETS.map((preset) => (
              <ElOption key={preset.value || '__always__'} value={preset.value} label={preset.label} />
            ))}
            <ElOption key={WHEN_CUSTOM} value={WHEN_CUSTOM} label="自定义表达式…" />
          </ElSelect>
          {showCustomWhen.value && (
            <ElInput
              class={cx(monoCss, whenError.value ? whenInputErrorCss : '')}
              modelValue={draft.value.when}
              placeholder="如 {{env === 'dev' && vars.debug}}"
              disabled={props.readonly}
              onUpdate:modelValue={(value: string) => set('when', value)}
            />
          )}
          {whenError.value ? <div class={errorHintCss}>{whenError.value}</div> : null}
          <div class={fieldHintCss}>留空恒真；支持 {'{{ }}'} 或裸表达式，运行期按 env / 变量 / 存储判定</div>
        </div>
      </ElFormItem>
    );

    return () => {
      const opMeta = meta();
      const ops = props.phase === 'before' ? BEFORE_OPS : AFTER_OPS;
      return (
        <Dialog
          modelValue={props.modelValue}
          title={props.title || (props.row ? '编辑规则' : '新增规则')}
          width="720px"
          appendToBody
          autoHeight
          contentHeight="62vh"
          onUpdate:modelValue={(visible: boolean) => emit('update:modelValue', visible)}
        >
          {{
            default: () => (
              <ElForm labelWidth="96px">
                <ElFormItem label="操作类型" required class={formItemCss}>
                  <ElSelect
                    modelValue={draft.value.op}
                    class={inputCss}
                    disabled={props.readonly}
                    onChange={(value: string) => onOpChange(value)}
                  >
                    {ops.map((op) => (
                      <ElOption key={op} value={op} label={OP_META[op].label} />
                    ))}
                  </ElSelect>
                  {opMeta.hint ? <div class={opHintCss}>{opMeta.hint}</div> : null}
                </ElFormItem>

                {fieldRows()}

                {showEnvValues.value ? renderEnvValues() : null}

                {opMeta.fields.includes('when') ? renderWhen() : null}

                <ElFormItem label="启用" class={formItemCss}>
                  <ElSwitch
                    modelValue={draft.value.enabled}
                    disabled={props.readonly}
                    onChange={(value: string | number | boolean) => (draft.value.enabled = Boolean(value))}
                  />
                  <span class={fieldHintCss} style={{ marginLeft: '8px' }}>
                    关闭则该规则停用（不进生效链）
                  </span>
                </ElFormItem>
              </ElForm>
            ),
            footer: () => (
              <div class={footerCss}>
                <div>
                  {!props.readonly && props.row ? (
                    <ElButton type="danger" text onClick={removeRule}>
                      删除规则
                    </ElButton>
                  ) : null}
                </div>
                <div class={footerActionsCss}>
                  {props.readonly ? (
                    <ElButton type="primary" onClick={close}>
                      关闭
                    </ElButton>
                  ) : (
                    <>
                      <ElButton onClick={close}>取消</ElButton>
                      <ElButton type="primary" onClick={submit}>
                        确定
                      </ElButton>
                    </>
                  )}
                </div>
              </div>
            ),
          }}
        </Dialog>
      );
    };
  },
});
