import { defineComponent, ref } from 'vue';
import { ElCard, ElTabs, ElTabPane, ElRow, ElCol } from 'element-plus';
import { css } from '@emotion/css';

export default defineComponent({
  setup() {
    const activeName = ref('first');
    return () => (
      <div class={css({ padding: '20px' })}>
        <h2>Tabs 组件示例</h2>
        <ElRow gutter={16}>
          <ElCol span={12}>
            <ElCard header="基础标签页">
              <ElTabs v-model={activeName.value}>
                <ElTabPane label="Tab 1" name="first">内容 1</ElTabPane>
                <ElTabPane label="Tab 2" name="second">内容 2</ElTabPane>
                <ElTabPane label="Tab 3" name="third">内容 3</ElTabPane>
              </ElTabs>
            </ElCard>
          </ElCol>
          <ElCol span={12}>
            <ElCard header="卡片式标签页">
              <ElTabs type="card" v-model={activeName.value}>
                <ElTabPane label="卡片1" name="first">卡片内容 1</ElTabPane>
                <ElTabPane label="卡片2" name="second">卡片内容 2</ElTabPane>
                <ElTabPane label="卡片3" name="third">卡片内容 3</ElTabPane>
              </ElTabs>
            </ElCard>
          </ElCol>
        </ElRow>
      </div>
    );
  },
});
