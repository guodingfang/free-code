import { defineComponent, ref } from 'vue';
import { ElScrollbar, ElCollapse, ElCollapseItem } from 'element-plus';
import components from '@/config/components';
import { css } from '@emotion/css';
import DragElementItem from './DragElementItem';

/** 组件方块两列排布：左栏展开后扣掉图标栏约 250px，两列刚好放得下 */
const contentGridClass = css({
  display: 'grid',
  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  gap: '8px',
  padding: '4px 12px 4px',
});

export default defineComponent({
  setup() {
    const activeNames = ref(components.map((component) => component.type));
    return () => {
      return (
        <ElScrollbar class={css({ height: '100%' })}>
          <ElCollapse v-model={activeNames.value}>
            {components.map((component) => (
              <ElCollapseItem title={component.title} name={component.type}>
                <div class={contentGridClass}>
                  {component.data.map((item) => (
                    <DragElementItem {...item} />
                  ))}
                </div>
              </ElCollapseItem>
            ))}
          </ElCollapse>
        </ElScrollbar>
      );
    };
  },
});
