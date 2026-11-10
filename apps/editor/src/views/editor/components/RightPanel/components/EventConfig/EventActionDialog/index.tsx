import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { Button, Dialog } from '@free-code/ui';
import type { Action } from '@free-code/types';
import ActionTypeFields from './components/ActionTypeFields';
import { useActionDraft } from './composables/useActionDraft';

/**
 * 事件动作弹框：只覆盖本次调用的参数；重置变量可选变量或属性；保存写回 config.events。
 */
export default defineComponent({
  name: 'EventActionDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    eventName: { type: String, default: '' },
    action: { type: Object as PropType<Action | null>, default: null },
  },
  emits: ['update:modelValue', 'saved'],
  setup(props, { emit }) {
    const api = useActionDraft({
      modelValue: () => props.modelValue,
      action: () => props.action,
      onSaved: (payload) => emit('saved', payload),
      onClose: () => emit('update:modelValue', false),
    });

    return () => (
      <Dialog
        modelValue={props.modelValue}
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
        title={props.eventName ? `编辑动作 · ${props.eventName}` : '编辑动作'}
        width="640px"
        align-center
        v-slots={{
          default: () => <ActionTypeFields api={api} />,
          footer: () => (
            <div class="flex justify-end gap-2">
              <Button onClick={() => emit('update:modelValue', false)}>取消</Button>
              <Button type="primary" onClick={api.handleSave}>
                保存
              </Button>
            </div>
          ),
        }}
      />
    );
  },
});
