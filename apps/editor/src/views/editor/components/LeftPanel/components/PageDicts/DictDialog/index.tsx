import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElInput } from 'element-plus';
import { Button, Dialog } from '@free-code/ui';
import type { PageDictRef } from '@free-code/types';
import ItemRowsEditor from './components/ItemRowsEditor';
import { useDictDraft } from './composables/useDictDraft';
import { basicGridClass, fieldClass, fieldLabelClass, footerActionsClass, requiredClass } from './styles';

/**
 * 页面字典新增/编辑弹框。
 * - data 为 null 时「新增」，否则「编辑」；reference 模式只读
 * - draft：AI 草稿，新增模式下预填
 * - 基础信息与「字典条目」一起编辑，条目直接存进页面 JSON（本地 / 快照字典），
 *   保存后立即写入 dictStore，画布与预览无需刷新即可使用
 */
export default defineComponent({
  name: 'DictDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    data: { type: Object as PropType<PageDictRef | null>, default: null },
    readonly: { type: Boolean, default: false },
    /** AI 草稿：仅 data 为 null（新增）时生效 */
    draft: { type: Object as PropType<PageDictRef | null>, default: null },
  },
  emits: ['update:modelValue', 'saved'],
  setup(props, { emit }) {
    const api = useDictDraft({
      visible: () => props.modelValue,
      data: () => props.data,
      draft: () => props.draft,
      readonly: () => props.readonly,
      onClose: () => emit('update:modelValue', false),
      onSaved: () => emit('saved'),
    });

    return () => (
      <Dialog
        modelValue={props.modelValue}
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
        title={api.title.value}
        width="720px"
        contentPadding="12px 0 8px 0"
        autoHeight
        contentHeight="62vh"
        align-center
        v-slots={{
          default: () => (
            <div>
              <div class={basicGridClass}>
                <label class={fieldClass} title={api.editingType.value ? '字典编码创建后不可修改' : undefined}>
                  <span class={fieldLabelClass}>
                    字典编码 <span class={requiredClass}>*</span>
                  </span>
                  <ElInput
                    v-model={api.form.dictType}
                    placeholder="唯一编码，如 energy_type"
                    maxlength={50}
                    disabled={props.readonly || !!api.editingType.value}
                  />
                </label>
                <label class={fieldClass}>
                  <span class={fieldLabelClass}>
                    字典名称 <span class={requiredClass}>*</span>
                  </span>
                  <ElInput
                    v-model={api.form.dictTypeName}
                    placeholder="如 能源类型"
                    maxlength={50}
                    disabled={props.readonly}
                  />
                </label>
                <label class={fieldClass} style={{ gridColumn: '1 / -1' }}>
                  <span class={fieldLabelClass}>备注</span>
                  <ElInput
                    v-model={api.form.description}
                    placeholder="字典说明（可选）"
                    maxlength={200}
                    disabled={props.readonly}
                  />
                </label>
              </div>
              <ItemRowsEditor api={api} readonly={props.readonly} />
            </div>
          ),
          footer: () => (
            <div class={footerActionsClass}>
              {props.readonly ? (
                <Button type="primary" onClick={api.close}>
                  关闭
                </Button>
              ) : (
                <>
                  <Button onClick={api.close}>取消</Button>
                  <Button type="primary" onClick={api.save}>
                    保存
                  </Button>
                </>
              )}
            </div>
          ),
        }}
      ></Dialog>
    );
  },
});
