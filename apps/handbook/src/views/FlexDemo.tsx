import { defineComponent } from 'vue';
import { ElCard, ElRow, ElCol } from 'element-plus';
import { css } from '@emotion/css';

const box = css({ padding: '20px', backgroundColor: '#7d33ff', color: '#fff', textAlign: 'center', borderRadius: '4px' });

export default defineComponent({
  setup() {
    return () => (
      <div class={css({ padding: '20px' })}>
        <h2>Flex 容器示例</h2>
        <ElRow gutter={16}>
          <ElCol span={6}>
            <ElCard header="Flex - row">
              <div class={css({ display: 'flex', gap: '10px' })}>
                <div class={box}>A</div>
                <div class={box}>B</div>
                <div class={box}>C</div>
              </div>
            </ElCard>
          </ElCol>
          <ElCol span={6}>
            <ElCard header="Flex - column">
              <div class={css({ display: 'flex', flexDirection: 'column', gap: '10px' })}>
                <div class={box}>A</div>
                <div class={box}>B</div>
              </div>
            </ElCard>
          </ElCol>
          <ElCol span={6}>
            <ElCard header="Flex - center">
              <div class={css({ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100px', backgroundColor: '#f0f0f0' })}>
                <div class={box}>居中</div>
              </div>
            </ElCard>
          </ElCol>
          <ElCol span={6}>
            <ElCard header="Flex - between">
              <div class={css({ display: 'flex', justifyContent: 'space-between' })}>
                <div class={box}>Left</div>
                <div class={box}>Center</div>
                <div class={box}>Right</div>
              </div>
            </ElCard>
          </ElCol>
        </ElRow>
      </div>
    );
  },
});
