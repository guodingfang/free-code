import { defineComponent, ref } from 'vue';
import { ElScrollbar, ElCollapse, ElCollapseItem } from 'element-plus';
import components from '@/config/components';
import DragElementItem from './DragElementItem';

/** 组件方块两列排布：左栏展开后扣掉图标栏约 250px，两列刚好放得下 */
const contentGridClass = 'grid grid-cols-2 gap-2 px-3 py-1';

export default defineComponent({
  setup() {
    const activeNames = ref(components.map((component) => component.type));
    return () => {
      return (
        <ElScrollbar class="h-full">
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
