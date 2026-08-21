import { computed, defineComponent, ref } from 'vue';
import { ElButton, ElTag } from 'element-plus';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import { usePageStore } from '@free-code/store';
import type { ApiDefinition } from '@free-code/types';
import ApiDialog from './ApiDialog';
import { PrimaryButton } from '@free-code/ui/src/Button';

export default defineComponent({
  setup() {
    const pageStore = usePageStore();
    const dialogVisible = ref(false);
    const editingApi = ref<ApiDefinition | null>(null); // 正在编辑的数据源，null 表示新增

    const apis = computed(() => pageStore.apis || {});

    const startCreate = () => {
      editingApi.value = null;
      dialogVisible.value = true;
    };

    const startEdit = (api: ApiDefinition) => {
      editingApi.value = api;
      dialogVisible.value = true;
    };

    const remove = (id: string) => {
      pageStore.removeApi(id);
    };

    return () => {
      const list = Object.values(apis.value);
      return (
        <div class={css(cs.flex, cs.fd_c, cs.pa_x3, cs.pt_x0, cs.gap_x3)}>
          <div class={css(cs.flex, cs.wid_100)}>
            <PrimaryButton class={css(cs.wid_100)} size="small" type="primary" onClick={startCreate}>
              新增数据源
            </PrimaryButton>
          </div>

          {list.length === 0 ? (
            <div class={css(cs.fs_12, cs.co_Grey2)}>暂无数据源，点击上方按钮新增</div>
          ) : (
            list.map((api) => (
              <div key={api.id} class={css(cs.flex, cs.ai_c, cs.jc_sb, cs.gap_x2)}>
                <div class={css(cs.flex, cs.ai_c, cs.gap_x2)}>
                  <span class={css(cs.fs_14)}>{api.name}</span>
                  <ElTag size="small" type="info">
                    {api.sourceType}
                  </ElTag>
                </div>
                <div class={css(cs.flex, cs.ai_c, cs.gap_x0)}>
                  <ElButton size="small" onClick={() => startEdit(api)}>
                    编辑
                  </ElButton>
                  <ElButton size="small" type="danger" onClick={() => remove(api.id)}>
                    删除
                  </ElButton>
                </div>
              </div>
            ))
          )}

          <ApiDialog v-model={dialogVisible.value} data={editingApi.value} />
        </div>
      );
    };
  },
});
