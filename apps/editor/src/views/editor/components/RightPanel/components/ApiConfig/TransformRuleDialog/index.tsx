import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { Button, Dialog } from '@free-code/ui';
import { FormList } from '@free-code/ui/Form';
import type { ApiTransform } from '@free-code/types';
import MappingList from './components/MappingList';
import PresetPicker from './components/PresetPicker';
import { useTransformForm } from './composables/useTransformForm';

/**
 * 转换规则弹框：type + 参数编辑，支持预设填充；保存通过 saved 回传父组件写回 transforms。
 */
export default defineComponent({
  name: 'TransformRuleDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    rule: { type: Object as PropType<ApiTransform | null>, default: null },
  },
  emits: ['update:modelValue', 'saved'],
  setup(props, { emit }) {
    const api = useTransformForm({
      visible: () => props.modelValue,
      rule: () => props.rule,
      onClose: () => emit('update:modelValue', false),
      onSaved: (rule) => emit('saved', rule),
    });

    return () => (
      <Dialog
        modelValue={props.modelValue}
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
        title={api.title.value}
        width="480px"
        align-center
        v-slots={{
          footer: () => (
            <div class="flex justify-end gap-2">
              <Button onClick={api.handleClose}>取消</Button>
              <Button type="primary" onClick={api.handleSave}>
                保存
              </Button>
            </div>
          ),
        }}
      >
        <FormList
          ref={api.formRef}
          modelValue={api.form}
          schema={api.schema.value}
          v-slots={{
            __preset: () => <PresetPicker preset={api.preset.value} onChange={api.applyPreset} />,
            mapping: () => <MappingList api={api} />,
          }}
        />
      </Dialog>
    );
  },
});
