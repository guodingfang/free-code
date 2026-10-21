import { computed, defineAsyncComponent, defineComponent, ref, watch, type PropType } from 'vue';
import {
  ElButton,
  ElCheckbox,
  ElDropdown,
  ElDropdownItem,
  ElDropdownMenu,
  ElForm,
  ElFormItem,
  ElInput,
  ElMessage,
  ElOption,
  ElRadioButton,
  ElRadioGroup,
  ElSelect,
  ElSwitch,
} from 'element-plus';
import { css, cx } from '@emotion/css';
import { evaluateCondition } from '@free-code/utils/expression';
import { Dialog } from '../Dialog';

// 懒加载 CodeEditor（monaco 静态依赖，不在 barrel 中导出）
const LazyCodeEditor = defineAsyncComponent(() => import('../CodeEditor/CodeEditor'));
import {
  AFTER_OPS,
  BEFORE_OPS,
  OP_META,
  emptyRow,
  fieldLabel,
  fieldPlaceholder,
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

const formItemCss = css({ marginBottom: '14px' });
const inputCss = css({ width: '100%' });
const monoCss = css({ fontFamily: "'JetBrains Mono', Consolas, Menlo, monospace", fontSize: '12px' });
const hintCss = css({
  fontSize: '12px',
  color: 'var(--el-text-color-secondary)',
  lineHeight: 1.6,
  margin: '2px 0 12px',
});
const fieldHintCss = css({ fontSize: '12px', color: 'var(--el-text-color-placeholder)' });
const sourceTipCss = css({ fontSize: '12px', color: 'var(--el-text-color-placeholder)', marginLeft: '10px' });
/** 生效条件解析失败时的输入框描边（红） */
const whenInputErrorCss = css({
  '& .el-input__wrapper': { boxShadow: '0 0 0 1px var(--el-color-danger) inset' },
});
const errorHintCss = css({ fontSize: '12px', color: 'var(--el-color-danger)', lineHeight: 1.6, marginTop: '4px' });
const editorBoxCss = css({
  width: '100%',
  height: '120px',
  border: '1px solid var(--el-border-color-lighter)',
  borderRadius: '4px',
  overflow: 'hidden',
});
const insertBarCss = css({ marginTop: '4px' });
const storageRowCss = css({ display: 'flex', alignItems: 'center', gap: '6px', width: '100%' });
const storageKindCss = css({ width: '136px', flexShrink: 0 });
const generatedCss = css({
  fontFamily: "'JetBrains Mono', Consolas, Menlo, monospace",
  fontSize: '12px',
  color: 'var(--el-text-color-placeholder)',
  lineHeight: 1.6,
  marginTop: '4px',
});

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
  emits: ['update:modelValue', 'submit'],
  setup(props, { emit }) {
    const draft = ref<EditableRow>(emptyRow(props.phase));
    const valueSource = ref<ValueSource>('const');
    const storageRef = ref<StorageRef>({ kind: 'sessionStorage', key: '', asJson: false });
    const valueEditorRef = ref<{ insertAtCursor: (text: string) => void }>();

    watch(
      () => props.modelValue,
      (visible) => {
        if (!visible) return;
        // 每次打开用入参重建草稿（row 为 null → 空新增；非 null → 拷贝编辑，避免改到宿主行）
        draft.value = props.row ? { ...props.row } : emptyRow(props.phase);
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

    /** 「值类型」分段按钮（独立一行，紧跟其所属的「值」字段之前） */
    const renderValueSource = () => (
      <ElFormItem key="__valueSource__" label="值类型" class={formItemCss}>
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
        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '8px' }}>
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
        </div>
        <div class={fieldHintCss} style={{ marginTop: '2px' }}>
          留空恒真；支持 {'{{ }}'} 或裸表达式，运行期按 env / 变量 / 存储判定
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
          width="520px"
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
                  {opMeta.hint ? <div class={hintCss}>{opMeta.hint}</div> : null}
                </ElFormItem>

                {fieldRows()}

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
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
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
            ),
          }}
        </Dialog>
      );
    };
  },
});
