import { computed, defineAsyncComponent, defineComponent, ref, watch, type PropType } from 'vue';
import {
  ElButton,
  ElForm,
  ElFormItem,
  ElInput,
  ElMessage,
  ElOption,
  ElSelect,
  ElSwitch,
  ElTooltip,
} from 'element-plus';
import { css } from '@emotion/css';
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
  type EditableRow,
  type Phase,
  type RuleField,
  validateRow,
} from './ruleMeta';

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
];
const WHEN_CUSTOM = '__custom__';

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

/**
 * InterceptorRuleFormDialog —— 单条拦截器规则录入/编辑表单弹窗。
 *
 * phase 决定可选 op 集合与默认 op；row 为空 = 新增（默认 op），否则预填编辑。
 * 确定时经 validateRow 校验必填后 emit submit(扁平 EditableRow)，序列化交给上层 save 统一做。
 * readonly：纯查看单条规则完整字段（操作/字段全锁）。
 */
export default defineComponent({
  name: 'InterceptorRuleFormDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    phase: { type: String as PropType<Phase>, required: true },
    row: { type: Object as PropType<EditableRow | null>, default: null },
    title: { type: String, default: '' },
    readonly: { type: Boolean, default: false },
  },
  emits: ['update:modelValue', 'submit'],
  setup(props, { emit }) {
    const draft = ref<EditableRow>(emptyRow(props.phase));

    watch(
      () => props.modelValue,
      (visible) => {
        if (!visible) return;
        // 每次打开用入参重建草稿（row 为 null → 空新增；非 null → 拷贝编辑，避免改到宿主行）
        draft.value = props.row ? { ...props.row } : emptyRow(props.phase);
      },
    );

    const meta = () => OP_META[draft.value.op] || OP_META[props.phase === 'before' ? 'setHeader' : 'pick'];

    const set = (field: RuleField, value: string) => {
      (draft.value as any)[field] = value;
    };
    /** 切换操作：清空内容字段，保留启用/条件（防止上一 op 的残留值误带） */
    const onOpChange = (op: string) => {
      draft.value = { ...emptyRow(props.phase), op, enabled: draft.value.enabled, when: draft.value.when };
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

    const fieldInput = (field: RuleField) => {
      const op = draft.value.op;
      // value / message 字段可能较长（JSON / 表达式），用 CodeEditor（懒加载 monaco）
      if (field === 'value' || field === 'message') {
        return (
          <div
            style={{
              width: '100%',
              height: '120px',
              border: '1px solid var(--el-border-color-lighter)',
              borderRadius: '4px',
              overflow: 'hidden',
            }}
          >
            <LazyCodeEditor
              modelValue={draft.value[field]}
              language="json"
              height="120px"
              expandable
              readOnly={props.readonly}
              onUpdate:modelValue={(value: string) => set(field, value)}
            />
          </div>
        );
      }
      return (
        <ElInput
          class={monoCss}
          modelValue={draft.value[field]}
          placeholder={fieldPlaceholder(op, field)}
          disabled={props.readonly}
          onUpdate:modelValue={(value: string) => set(field, value)}
        />
      );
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

    return () => {
      const opMeta = meta();
      const ops = props.phase === 'before' ? BEFORE_OPS : AFTER_OPS;
      return (
        <Dialog
          modelValue={props.modelValue}
          title={props.title || (props.row ? '编辑规则' : '新增规则')}
          width="520px"
          appendToBody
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

                {opMeta.fields
                  .filter((field) => field !== 'when')
                  .map((field) => (
                    <ElFormItem
                      key={field}
                      label={fieldLabel(draft.value.op, field)}
                      required={isFieldRequired(draft.value.op, field)}
                      class={formItemCss}
                    >
                      {fieldInput(field)}
                      <div class={fieldHintCss} style={{ marginTop: '2px' }}>
                        {field === 'value' ? '支持 JSON 字面量 / {{ }} 表达式 / 普通字符串' : ''}
                      </div>
                    </ElFormItem>
                  ))}

                {opMeta.fields.includes('when') ? (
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
                          class={monoCss}
                          modelValue={draft.value.when}
                          placeholder="如 {{env === 'dev' && vars.debug}}"
                          disabled={props.readonly}
                          onUpdate:modelValue={(value: string) => set('when', value)}
                        />
                      )}
                    </div>
                    <div class={fieldHintCss} style={{ marginTop: '2px' }}>
                      留空恒真；条件支持 {'{{ }}'} 安全表达式，运行期按 env / 变量判定
                    </div>
                  </ElFormItem>
                ) : null}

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
              <div>
                <ElButton onClick={close}>取消</ElButton>
                {props.readonly ? (
                  <ElButton type="primary" onClick={close}>
                    关闭
                  </ElButton>
                ) : (
                  <ElButton type="primary" onClick={submit}>
                    确定
                  </ElButton>
                )}
              </div>
            ),
          }}
        </Dialog>
      );
    };
  },
});
