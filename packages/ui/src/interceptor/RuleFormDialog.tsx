import { defineComponent, type PropType } from 'vue';
import { ElButton, ElForm, ElFormItem, ElOption, ElSelect, ElSwitch } from 'element-plus';
import type { EditableRow, Phase } from './ruleMeta';
import { AFTER_OPS, BEFORE_OPS, OP_META } from './ruleMeta';
import type { ContextCandidate } from './contextCandidates';
import { Dialog } from '../Dialog';
import { useRuleDraft } from './ruleForm/composables/useRuleDraft';
import { useEnvValues } from './ruleForm/composables/useEnvValues';
import { useWhenCondition } from './ruleForm/composables/useWhenCondition';
import RuleFieldRow from './ruleForm/components/RuleFieldRow';
import ValueSourceEditor from './ruleForm/components/ValueSourceEditor';
import EnvValueEditor from './ruleForm/components/EnvValueEditor';
import WhenEditor from './ruleForm/components/WhenEditor';
import { fieldHintCss, footerActionsCss, footerCss, formItemCss, inputCss, opHintCss } from './ruleForm/styles';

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
    const draft = useRuleDraft(
      {
        modelValue: () => props.modelValue,
        phase: () => props.phase,
        row: () => props.row,
        contextCandidates: () => props.contextCandidates,
      },
      emit,
    );
    const envValues = useEnvValues(draft);
    const whenCondition = useWhenCondition({
      visible: () => props.modelValue,
      draft: draft.draft,
      set: draft.set,
    });

    /** 表单字段行；「值类型」插在 value 之前（fields 顺序决定位置，如 setColumn 在 path/field 之后） */
    const fieldRows = () => {
      const rows: any[] = [];
      draft
        .meta()
        .fields.filter((field) => field !== 'when')
        .forEach((field) => {
          if (field === 'value' && draft.showValueSource.value) {
            rows.push(<ValueSourceEditor key="__valueSource__" draft={draft} readonly={props.readonly} />);
          }
          rows.push(<RuleFieldRow key={field} field={field} draft={draft} readonly={props.readonly} />);
        });
      return rows;
    };

    return () => {
      const opMeta = draft.meta();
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
                    modelValue={draft.draft.value.op}
                    class={inputCss}
                    disabled={props.readonly}
                    onChange={(value: string) => draft.onOpChange(value)}
                  >
                    {ops.map((op) => (
                      <ElOption key={op} value={op} label={OP_META[op].label} />
                    ))}
                  </ElSelect>
                  {opMeta.hint ? <div class={opHintCss}>{opMeta.hint}</div> : null}
                </ElFormItem>

                {fieldRows()}

                {envValues.showEnvValues.value ? (
                  <EnvValueEditor draft={draft} env={envValues} readonly={props.readonly} />
                ) : null}

                {opMeta.fields.includes('when') ? (
                  <WhenEditor draft={draft} when={whenCondition} readonly={props.readonly} />
                ) : null}

                <ElFormItem label="启用" class={formItemCss}>
                  <ElSwitch
                    modelValue={draft.draft.value.enabled}
                    disabled={props.readonly}
                    onChange={(value: string | number | boolean) => (draft.draft.value.enabled = Boolean(value))}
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
                    <ElButton type="danger" text onClick={draft.removeRule}>
                      删除规则
                    </ElButton>
                  ) : null}
                </div>
                <div class={footerActionsCss}>
                  {props.readonly ? (
                    <ElButton type="primary" onClick={draft.close}>
                      关闭
                    </ElButton>
                  ) : (
                    <>
                      <ElButton onClick={draft.close}>取消</ElButton>
                      <ElButton type="primary" onClick={draft.submit}>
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
