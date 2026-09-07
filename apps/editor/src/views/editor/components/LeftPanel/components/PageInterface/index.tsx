import { computed, defineComponent, reactive, ref } from 'vue';
import { ElButton, ElCheckbox } from 'element-plus';
import type { CheckboxValueType } from 'element-plus';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import { usePageStore } from '@free-code/store';
import type { ApiDefinition } from '@free-code/types';
import ApiDialog from './ApiDialog';
import ImportDataSourceDialog from './ImportDataSourceDialog';
import { PrimaryButton } from '@free-code/ui';
import DataItemRender from '@/components/DataItemRender';
import { confirmDelete } from '@/utils/confirm';

const titleRow = css({ display: 'flex', alignItems: 'center', gap: '8px', height: '32px' });
const grow = css({ flex: '1' });
const label = css({ fontSize: '12px', color: '#909399' });
const opRow = css({ display: 'flex', alignItems: 'center' });

export default defineComponent({
  setup() {
    const pageStore = usePageStore();
    const dialogVisible = ref(false);
    const importVisible = ref(false);
    const editingApi = ref<ApiDefinition | null>(null); // 正在编辑的数据源，null 表示新增
    const readonlyApi = ref(false);

    const apis = computed(() => pageStore.apis || {});
    const list = computed(() => Object.values(apis.value));

    const startCreate = () => {
      editingApi.value = null;
      readonlyApi.value = false;
      dialogVisible.value = true;
    };

    const startEdit = (api: ApiDefinition) => {
      editingApi.value = api;
      readonlyApi.value = api.source?.mode === 'reference';
      dialogVisible.value = true;
    };

    // ===== 多选删除（与 EventConfig 同模式：删除按钮平时不显示，列表头部「多选」进入勾选态）=====
    const multiMode = ref(false);
    const checked = reactive<Record<number, boolean>>({});

    const clearChecked = () => {
      Object.keys(checked).forEach((k) => delete checked[Number(k)]);
    };
    const toggleMulti = () => {
      multiMode.value = !multiMode.value;
      if (!multiMode.value) clearChecked();
    };
    const cancelMulti = () => {
      multiMode.value = false;
      clearChecked();
    };
    const isChecked = (i: number) => !!checked[i];
    const toggleCheck = (i: number) => (checked[i] = !checked[i]);
    const selectedCount = () => Object.values(checked).filter(Boolean).length;
    const isAllChecked = () => list.value.length > 0 && list.value.every((_, i) => !!checked[i]);
    const toggleAll = (v: boolean) => {
      list.value.forEach((_, i) => (checked[i] = v));
    };
    /** 批量删除勾选数据源（带二次确认），删除后退出多选 */
    const removeSelected = async () => {
      const count = selectedCount();
      if (!count) return;
      const ok = await confirmDelete(`确定删除选中的 ${count} 个数据源吗？删除后不可恢复。`);
      if (!ok) return;
      list.value.filter((_, i) => checked[i]).forEach((api) => pageStore.removeApi(api.id));
      cancelMulti();
    };

    /** 数据源拖拽排序（重建 apis 对象保持插入顺序） */
    const handleReorder = (from: number, to: number) => {
      pageStore.reorderApi(from, to);
    };

    return () => (
      <div class={css(cs.flex, cs.fd_c, cs.pa_x3, cs.pt_x0, cs.gap_x2)}>
        <div class={titleRow}>
          <PrimaryButton size="small" type="primary" onClick={startCreate}>
            新增数据源
          </PrimaryButton>
          <PrimaryButton size="small" onClick={() => (importVisible.value = true)}>
            从模块导入
          </PrimaryButton>

          <div class={grow} />
          {list.value.length ? (
            multiMode.value ? (
              <>
                <ElCheckbox
                  modelValue={isAllChecked()}
                  indeterminate={selectedCount() > 0 && !isAllChecked()}
                  onUpdate:modelValue={(v: CheckboxValueType) => toggleAll(v === true)}
                >
                  全选
                </ElCheckbox>
                <span class={label}>已选 {selectedCount()}</span>
              </>
            ) : (
              <ElButton size="small" text type="primary" onClick={toggleMulti}>
                多选
              </ElButton>
            )
          ) : null}
        </div>

        {list.value.length === 0 ? (
          <div class={css(cs.fs_12, cs.co_Grey2)}>暂无数据源，点击上方按钮新增</div>
        ) : (
          list.value.map((api, i) => (
            <DataItemRender
              key={api.id}
              sortType="PAGE_API"
              index={i}
              draggable={!multiMode.value}
              onReorder={handleReorder}
              name={api.name}
              tag={api.sourceType}
              description={api.description}
              isReference={api.source?.mode === 'reference'}
              multiMode={multiMode.value}
              checked={isChecked(i)}
              onToggleCheck={() => toggleCheck(i)}
              onEdit={() => startEdit(api)}
            />
          ))
        )}

        {multiMode.value ? (
          <div class={opRow}>
            <ElButton size="small" type="danger" disabled={selectedCount() === 0} onClick={removeSelected}>
              删除选中
            </ElButton>
            <ElButton size="small" onClick={cancelMulti}>
              取消
            </ElButton>
          </div>
        ) : null}

        <ApiDialog
          v-model={dialogVisible.value}
          data={editingApi.value}
          readonly={readonlyApi.value}
          editableContract={readonlyApi.value}
        />
        <ImportDataSourceDialog v-model={importVisible.value} />
      </div>
    );
  },
});
