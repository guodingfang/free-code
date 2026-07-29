import { defineComponent } from 'vue';
import { ElCard, ElEmpty, ElRow, ElCol, ElButton } from 'element-plus';
import { Plus } from '@element-plus/icons-vue';
import { css } from '@emotion/css';

export default defineComponent({
  setup() {
    return () => (
      <div class={css({ padding: '20px' })}>
        <div class={css({ marginBottom: '16px' })}>
          <ElButton type="primary">
            <Plus />
            新建模板
          </ElButton>
        </div>
        <ElRow gutter={16}>
          {[
            { name: '空白页面', desc: '从零开始搭建' },
            { name: '搜索列表', desc: '带搜索功能的表格页面' },
            { name: '表单页面', desc: '标准表单提交页面' },
            { name: '仪表盘', desc: '数据可视化面板' },
          ].map((item) => (
            <ElCol span={6}>
              <ElCard header={item.name} class={css({ marginBottom: '16px', cursor: 'pointer' })}>
                <p class={css({ color: '#999' })}>{item.desc}</p>
              </ElCard>
            </ElCol>
          ))}
        </ElRow>
      </div>
    );
  },
});
