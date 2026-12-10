import { defineComponent, PropType, ref } from 'vue';
import type { Action } from '@free-code/types';
import { Button } from '@free-code/ui';
import EventActionDialog from '@/views/editor/components/RightPanel/components/EventConfig/EventActionDialog';

/** 动作类型的中文名：列表里只显示名字，点开才进编辑器 */
const ACTION_LABEL: Record<string, string> = {
  callApi: '调用接口',
  refresh: '刷新数据',
  message: '提示消息',
  resetVariable: '重置变量',
  setVariable: '设置变量',
};

/**
 * 单个动作的「编辑」入口 + 弹框。
 *
 * 直接复用组件事件的动作编辑器：操作列的动作与组件事件能力一致，
 * 两处共用一套表单，用户不必学第二套规则。
 */
export default defineComponent({
  name: 'ActionEditorButton',
  props: {
    action: { type: Object as PropType<Action | null>, default: null },
  },
  emits: ['saved'],
  setup(props, { emit }) {
    const visible = ref(false);

    return () => (
      <>
        <Button size="small" plain onClick={() => (visible.value = true)}>
          {props.action ? `编辑：${ACTION_LABEL[props.action.type] || props.action.type}` : '添加动作'}
        </Button>
        <EventActionDialog
          modelValue={visible.value}
          action={props.action}
          onUpdate:modelValue={(value: boolean) => (visible.value = value)}
          onSaved={(payload: Action) => {
            emit('saved', payload);
            visible.value = false;
          }}
        />
      </>
    );
  },
});
