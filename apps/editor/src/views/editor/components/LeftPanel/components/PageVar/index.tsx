import { computed, defineComponent, ref } from 'vue';
import { ElButton, ElTag } from 'element-plus';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import { usePageStore } from '@free-code/store';
import type { PageVariable } from '@free-code/types';
import VariableDialog from './VariableDialog';
import { PrimaryButton } from '@free-code/ui/src/Button';

export default defineComponent({
  setup() {
    const pageStore = usePageStore();
    const dialogVisible = ref(false);
    const editingVariable = ref<PageVariable | null>(null); // 正在编辑的变量，null 表示新增

    const variables = computed(() => pageStore.variables || []);

    const startCreate = () => {
      editingVariable.value = null;
      dialogVisible.value = true;
    };

    const startEdit = (v: PageVariable) => {
      editingVariable.value = v;
      dialogVisible.value = true;
    };

    const remove = (name: string) => {
      pageStore.removeVariable(name);
    };

    return () => (
      <div class={css(cs.flex, cs.fd_c, cs.pa_x3, cs.pt_x0, cs.gap_x3)}>
        <div class={css(cs.flex, cs.wid_100)}>
          <PrimaryButton class={css(cs.wid_100)} size="small" type="primary" onClick={startCreate}>
            新增变量
          </PrimaryButton>
        </div>

        {variables.value.length === 0 ? (
          <div class={css(cs.fs_12, cs.co_Grey2)}>
            暂无页面变量，点击上方按钮新增。变量可在事件参数中用 {'{{ vars.xxx }}'} 引用。
          </div>
        ) : (
          variables.value.map((v) => (
            <div key={v.name} class={css(cs.flex, cs.fd_c, cs.gap_x2)}>
              <div class={css(cs.flex, cs.ai_c, cs.jc_sb, cs.gap_x2)}>
                <div class={css(cs.flex, cs.ai_c, cs.gap_x2)}>
                  <span class={css(cs.fs_14)}>{v.name}</span>
                  <ElTag size="small" type="info">
                    {v.type}
                  </ElTag>
                </div>
                <div class={css(cs.flex, cs.ai_c)}>
                  <ElButton size="small" onClick={() => startEdit(v)}>
                    编辑
                  </ElButton>
                  <ElButton size="small" type="danger" onClick={() => remove(v.name)}>
                    删除
                  </ElButton>
                </div>
              </div>
              {v.remark ? <div class={css(cs.fs_12, cs.co_Grey2)}>{v.remark}</div> : null}
            </div>
          ))
        )}

        <VariableDialog v-model={dialogVisible.value} data={editingVariable.value} />
      </div>
    );
  },
});
