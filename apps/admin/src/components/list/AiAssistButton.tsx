import { defineComponent } from 'vue';
import { ElTooltip } from 'element-plus';
import { RenderIcon } from '@free-code/icons';
import { Button } from '@free-code/ui';

/** 列表页的 AI 生成入口：统一 sparkles 图标与 tooltip，点击时把按钮自身交给浮层做锚点 */
export default defineComponent({
  name: 'AdminAiAssistButton',
  props: {
    label: { type: String, required: true },
  },
  emits: ['open'],
  setup(props, { emit }) {
    return () => (
      <ElTooltip content={props.label} placement="top">
        <Button onClick={(event: MouseEvent) => emit('open', event.currentTarget as HTMLElement)}>
          <RenderIcon icon="lucide:sparkles" size={13} />
        </Button>
      </ElTooltip>
    );
  },
});
