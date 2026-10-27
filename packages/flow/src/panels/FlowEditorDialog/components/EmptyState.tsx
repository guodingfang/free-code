import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { MousePointerClick } from '@free-code/icons';
import { PanelEmpty } from '@free-code/ui';
import type { FlowMode } from '../../../types';
import { emptyCard } from '../styles';

/** 无可展示数据流时的空态卡片 */
export default defineComponent({
  name: 'FlowEmptyState',
  props: {
    mode: { type: String as PropType<FlowMode>, required: true },
  },
  setup(props) {
    return () => (
      <div class={emptyCard}>
        <PanelEmpty
          icon={MousePointerClick}
          title="暂无可展示的数据流"
          hint={
            props.mode === 'data-mapping'
              ? '当前页面还没有组件或数据源，先在编辑器里绑定数据后再查看字段映射'
              : '当前页面还没有组件、数据源或变量，先在编辑器里搭建页面再打开总览'
          }
        />
      </div>
    );
  },
});
