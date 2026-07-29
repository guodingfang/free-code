import { defineComponent, ref } from 'vue';
import { ElScrollbar, ElCollapse, ElCollapseItem, ElRow, ElCol } from 'element-plus';
import components from '@/config/components';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import DragElementItem from './DragElementItem';

export default defineComponent({
  setup() {
    const activeNames = ref(components.map((component) => component.type));
    return () => {
      return (
        <ElScrollbar class={css(cs.hei_100, cs.pl_x2, cs.pr_x2)}>
          <ElCollapse v-model={activeNames.value}>
            {components.map((component) => (
              <ElCollapseItem
                class={css({
                  '.el-collapse-item__content': cs.pb_x4,
                })}
                title={component.title}
                name={component.type}
              >
                <ElRow>
                  {component.data.map((item) => (
                    <ElCol class={css(cs.h_x12, cs.flex, cs.center)} span={12}>
                      <DragElementItem {...item} />
                    </ElCol>
                  ))}
                </ElRow>
              </ElCollapseItem>
            ))}
          </ElCollapse>
        </ElScrollbar>
      );
    };
  },
});
