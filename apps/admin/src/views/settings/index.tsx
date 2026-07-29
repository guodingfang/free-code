import { defineComponent } from 'vue';
import { ElCard, ElForm, ElFormItem, ElButton, ElSwitch } from 'element-plus';
import { css } from '@emotion/css';

export default defineComponent({
  setup() {
    return () => (
      <div class={css({ padding: '20px', maxWidth: '600px' })}>
        <ElCard header="系统设置">
          <ElForm labelWidth="100px">
            <ElFormItem label="站点描述">
              <div class={css({ color: '#999', lineHeight: '32px' })}>一个强大的低代码页面搭建平台</div>
            </ElFormItem>
            <ElFormItem label="开启注册">
              <ElSwitch modelValue={true} />
            </ElFormItem>
            <ElFormItem label="页面审核">
              <ElSwitch modelValue={false} />
            </ElFormItem>
            <ElFormItem>
              <ElButton type="primary">保存设置</ElButton>
            </ElFormItem>
          </ElForm>
        </ElCard>
      </div>
    );
  },
});
