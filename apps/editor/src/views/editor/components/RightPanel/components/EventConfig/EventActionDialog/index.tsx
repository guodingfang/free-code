import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { Button, Dialog } from '@free-code/ui';
import type { Action } from '@free-code/types';
import ActionTypeFields from './components/ActionTypeFields';
import { useActionDraft } from './composables/useActionDraft';

/**
 * 事件动作编辑弹框：单个动作的 type/apiId/args(message 的 type/content / 重置变量的 path) 编辑。
 * - modelValue 控制显隐；action 仅用于打开时初始化本地草稿，取消不落库
 * - 表单由 FormList（schema 驱动，随 type 动态变化）+ Dialog 封装
 * - 「调用接口」可额外配一组请求参数：**只覆盖本次事件调用**（同名参数优先），
 *   留空则完全使用页面接口弹窗「入参」Tab 里的接口级请求参数
 * - 「重置变量」用变量树多选：变量本身 = 重置整个变量，对象属性 = 只重置该属性，可一次选多项
 * - 保存重建 params 并通过 saved 事件回传父组件（由父组件写回 config.events）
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
