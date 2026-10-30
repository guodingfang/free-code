import { defineComponent } from 'vue';
import { ElCard, ElForm, ElFormItem, ElInput, ElSelect, ElOption, ElRow, ElCol } from 'element-plus';
import { css } from '@emotion/css';
import { Button } from '@free-code/ui';

const buttonGroupCss = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
});

export default defineComponent({
  setup() {
    return () => (
      <div class={css({ padding: '20px' })}>
        <h2>Form 表单组件示例</h2>
        <ElRow gutter={16}>
          <ElCol span={12}>
            <ElCard header="基础表单">
              <ElForm labelWidth="80px">
                <ElFormItem label="用户名">
                  <ElInput modelValue="admin" />
                </ElFormItem>
                <ElFormItem label="密码">
                  <ElInput type="password" modelValue="123456" />
                </ElFormItem>
                <ElFormItem label="角色">
                  <ElSelect modelValue="admin">
                    <ElOption label="管理员" value="admin" />
                    <ElOption label="编辑者" value="editor" />
                    <ElOption label="访客" value="guest" />
                  </ElSelect>
                </ElFormItem>
                <ElFormItem>
                  <div class={buttonGroupCss}>
                    <Button type="primary">提交</Button>
                    <Button class={css({ marginLeft: '10px' })}>重置</Button>
                  </div>
                </ElFormItem>
              </ElForm>
            </ElCard>
          </ElCol>
        </ElRow>
      </div>
    );
  },
});
