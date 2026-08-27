import { computed, defineComponent, reactive, ref } from 'vue';
import { ElButton, ElCheckbox, ElTag, ElTooltip } from 'element-plus';
import type { CheckboxValueType } from 'element-plus';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import { usePageStore } from '@free-code/store';
import type { ApiDefinition } from '@free-code/types';
import ApiDialog from './ApiDialog';
import { PrimaryButton } from '@free-code/ui';
import { SortableRow, DragHandle } from '@/components/SortableRow';
import { confirmDelete } from '@/utils/confirm';

const titleRow = css({ display: 'flex', alignItems: 'center', gap: '8px', height: '32px' });
const grow = css({ flex: '1' });
const label = css({ fontSize: '12px', color: '#909399' });
const row = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  padding: '8px',
  border: '1px solid var(--border-color)',
  borderRadius: '4px',
});
/** 多选模式下的行：整行可点，hover 反馈 */
const checkRow = css({
  cursor: 'pointer',
  transition: 'background 0.15s',
  '&:hover': { background: 'rgba(0, 0, 0, 0.04)' },
});
const content = css({ flex: '1', minWidth: '0', display: 'flex', alignItems: 'center', gap: '6px' });
/** 名称单行省略，hover tooltip 显示全文 */
const nameText = css({
  display: 'inline-block',
  width: '100%',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  fontSize: '14px',
});
const opRow = css({ display: 'flex', alignItems: 'center' });

export default defineComponent({
  setup() {
    const pageStore = usePageStore();
    const dialogVisible = ref(false);
    const editingApi = ref<ApiDefinition | null>(null); // 正在编辑的数据源，null 表示新增

    const apis = computed(() => pageStore.apis || {});
    const list = computed(() => Object.values(apis.value));

    const startCreate = () => {
      editingApi.value = null;
      dialogVisible.value = true;
    };

    const startEdit = (api: ApiDefinition) => {
      editingApi.value = api;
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
          <PrimaryButton class={grow} size="small" type="primary" onClick={startCreate}>
            新增数据源
          </PrimaryButton>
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
            <SortableRow key={api.id} type="PAGE_API" index={i} draggable={!multiMode.value} onReorder={handleReorder}>
              {({ drag }: { drag: (el: any) => void }) => (
                <div
                  class={multiMode.value ? `${row} ${checkRow}` : row}
                  onClick={multiMode.value ? () => toggleCheck(i) : undefined}
                >
                  {!multiMode.value ? <DragHandle drag={drag} /> : null}
                  {multiMode.value ? (
                    // pointer-events:none 让点击穿透到行（行 onClick 负责勾选），避免 checkbox 自带事件与行事件双触发
                    <ElCheckbox modelValue={isChecked(i)} style={{ pointerEvents: 'none' }} />
                  ) : null}
                  <div class={content}>
                    <ElTooltip
                      content={api.name}
                      effect="dark"
                      placement="top"
                      show-after={300}
                      style={{ flex: '1', minWidth: '0' }}
                    >
                      <span class={nameText}>{api.name}</span>
                    </ElTooltip>
                    <ElTag size="small" type="info">
                      {api.sourceType}
                    </ElTag>
                  </div>
                  {!multiMode.value ? (
                    <ElButton size="small" onClick={() => startEdit(api)}>
                      编辑
                    </ElButton>
                  ) : null}
                </div>
              )}
            </SortableRow>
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

        <ApiDialog v-model={dialogVisible.value} data={editingApi.value} />
      </div>
    );
  },
});
