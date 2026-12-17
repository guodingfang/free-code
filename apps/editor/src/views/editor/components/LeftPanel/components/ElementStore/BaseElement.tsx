import { defineComponent } from 'vue';
import { ElScrollbar } from 'element-plus';
import components from '@/config/components';
import DragElementItem from './DragElementItem';
import { CollapsibleSection } from '../../../RightPanel/components/common';

/** 组件方块两列排布：左栏展开后扣掉图标栏约 250px，两列刚好放得下 */
const contentGridClass = 'grid grid-cols-2 gap-2 px-3 py-1';
const ownerKey = 'elementStore';

export default defineComponent({
  setup() {
    return () => (
      <ElScrollbar class="h-full">
        {components.map((component) => (
          <CollapsibleSection key={component.type} title={component.title} ownerKey={ownerKey} padded={false}>
            <div class={contentGridClass}>
              {component.data.map((item) => (
                <DragElementItem {...item} />
              ))}
            </div>
          </CollapsibleSection>
        ))}
      </ElScrollbar>
    );
  },
});
