import { defineComponent } from 'vue';
import { ElCard, ElRow, ElCol, ElInput } from 'element-plus';
import { css } from '@emotion/css';

export default defineComponent({
  setup() {
    return () => (
      <div class={css({ padding: '20px' })}>
        <h2>Input 组件示例</h2>
        <ElRow gutter={16}>
          <ElCol span={8}>
            <ElCard header="基础输入">
              <ElInput placeholder="请输入内容" />
            </ElCard>
          </ElCol>
          <ElCol span={8}>
            <ElCard header="文本域">
              <ElInput type="textarea" placeholder="请输入多行内容" />
            </ElCard>
          </ElCol>
          <ElCol span={8}>
            <ElCard header="密码">
              <ElInput type="password" placeholder="请输入密码" showPassword />
            </ElCard>
          </ElCol>
        </ElRow>
      </div>
    );
  },
});
