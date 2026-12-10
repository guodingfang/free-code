import { defineComponent, type PropType } from 'vue';
import { ElDropdown, ElDropdownItem, ElDropdownMenu, ElFormItem, ElInput, ElOption, ElSelect } from 'element-plus';
import { Button } from '../../../General/Button';
import { fieldLabel, fieldPlaceholder, isFieldRequired, type RuleField, type StorageRef } from '../../ruleMeta';
import { STORAGE_MODE_LABEL, STORAGE_MODE_OPTIONS, VALUE_SOURCE_PLACEHOLDER } from '../constants';
import { LazyCodeEditor } from '../codeEditor';
import type { ContextCandidate } from '../../contextCandidates';
import type { RuleDraftApi } from '../composables/useRuleDraft';
import {
  editorBoxCss,
  fieldHintCss,
  formItemCss,
  generatedCss,
  insertBarCss,
  monoCss,
  storageKindCss,
  storageModeCss,
  storageRowCss,
} from '../styles';

/** 单个规则字段行：value 按值类型分发控件，message 走代码编辑器，其余走文本框 */
export default defineComponent({
  name: 'RuleFieldRow',
  props: {
    field: { type: String as PropType<RuleField>, required: true },
    draft: { type: Object as PropType<RuleDraftApi>, required: true },
    readonly: { type: Boolean, default: false },
  },
  setup(props) {
    /** value / message 走 CodeEditor（monaco 懒加载）；value 挂 ref 才能「插入变量」 */
    const codeEditorInput = (field: 'value' | 'message', language: string) => (
      <div class={editorBoxCss}>
        <LazyCodeEditor
          ref={field === 'value' ? props.draft.valueEditorRef : undefined}
          modelValue={props.draft.draft.value[field]}
          language={language}
          height="120px"
          expandable
          readOnly={props.readonly}
          onUpdate:modelValue={(text: string) => props.draft.set(field, text)}
        />
      </div>
    );

    /** 存储模式控件：session/local + key（+ 是否按 JSON 解析），值文本由三者派生 */
    const storageInput = () => (
      <div style={{ width: '100%' }}>
        <div class={storageRowCss}>
          <ElSelect
            class={storageKindCss}
            modelValue={props.draft.storageRef.value.kind}
            disabled={props.readonly}
            onChange={(kind: string) => {
              props.draft.storageRef.value.kind = kind as StorageRef['kind'];
              props.draft.syncStorageValue();
            }}
          >
            <ElOption value="sessionStorage" label="sessionStorage" />
            <ElOption value="localStorage" label="localStorage" />
          </ElSelect>
          <ElInput
            class={monoCss}
            modelValue={props.draft.storageRef.value.key}
            placeholder={VALUE_SOURCE_PLACEHOLDER.storage}
            disabled={props.readonly}
            onUpdate:modelValue={(key: string) => {
              props.draft.storageRef.value.key = key;
              props.draft.syncStorageValue();
            }}
          />
          <ElSelect
            class={storageModeCss}
            modelValue={props.draft.storageRef.value.mode}
            disabled={props.readonly}
            onChange={(mode: string) => {
              props.draft.storageRef.value.mode = mode as StorageRef['mode'];
              props.draft.syncStorageValue();
            }}
          >
            {STORAGE_MODE_OPTIONS.map((mode) => (
              <ElOption key={mode} value={mode} label={STORAGE_MODE_LABEL[mode]} />
            ))}
          </ElSelect>
        </div>
        {props.draft.draft.value.value ? (
          <div class={generatedCss}>实际写入：{props.draft.draft.value.value}</div>
        ) : null}
      </div>
    );

    /** 「插入变量」下拉：只在表达式类型下出现，点开才展开候选 */
    const insertDropdown = () => {
      const groups = props.draft.candidateGroups.value;
      if (!groups.length) return null;
      return (
        <ElDropdown trigger="click" onCommand={(command: string) => props.draft.insertToValue(command)}>
          {{
            default: () => (
              <Button text size="small" type="primary">
                插入变量 ▾
              </Button>
            ),
            dropdown: () => (
              <ElDropdownMenu>
                {groups.flatMap(([group, items]: [string, ContextCandidate[]]) => [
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

    /** 值控件按类型分发：存储是专属控件，常量 / 表达式共用编辑器（仅语言与插入栏不同） */
    const valueInput = () => {
      if (props.draft.valueSource.value === 'storage') return storageInput();
      return (
        <div style={{ width: '100%' }}>
          {codeEditorInput('value', props.draft.valueLanguage.value)}
          {props.readonly || props.draft.valueSource.value !== 'expr' ? null : (
            <div class={insertBarCss}>{insertDropdown()}</div>
          )}
        </div>
      );
    };

    const plainInput = (field: RuleField) => (
      <ElInput
        class={monoCss}
        modelValue={props.draft.draft.value[field]}
        placeholder={fieldPlaceholder(props.draft.draft.value.op, field)}
        disabled={props.readonly}
        onUpdate:modelValue={(value: string) => props.draft.set(field, value)}
      />
    );

    return () => (
      <ElFormItem
        label={fieldLabel(props.draft.draft.value.op, props.field)}
        required={isFieldRequired(props.draft.draft.value.op, props.field)}
        class={formItemCss}
      >
        {props.field === 'value'
          ? valueInput()
          : props.field === 'message'
            ? codeEditorInput('message', 'plaintext')
            : plainInput(props.field)}
      </ElFormItem>
    );
  },
});
