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
                <div class={css(cs.px_x2, cs.flex, cs.fw_w, cs.rg_x4, cs.cg_x6)}>
                  {component.data.map((item) => (
                    <div class={css(cs.flex, cs.center)}>
                      <DragElementItem {...item} />
                    </div>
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
