import { computed, defineComponent, reactive, ref } from 'vue';
import { ElButton, ElCheckbox, ElTag, ElTooltip } from 'element-plus';
import type { CheckboxValueType } from 'element-plus';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import { usePageStore } from '@free-code/store';
import type { PageVariable } from '@free-code/types';
import VariableDialog from './VariableDialog';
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
const content = css({ flex: '1', minWidth: '0', display: 'flex', flexDirection: 'column', gap: '4px' });
const nameLine = css({ display: 'flex', alignItems: 'center', gap: '6px', minWidth: '0' });
/** 名称单行省略，hover tooltip 显示全文 */
const nameText = css({
  display: 'inline-block',
  width: '100%',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  fontSize: '14px',
});
/** 备注单行省略，hover tooltip 显示全文 */
const remarkText = css({
  display: 'inline-block',
  width: '100%',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  fontSize: '12px',
  color: '#909399',
});
const opRow = css({ display: 'flex', alignItems: 'center' });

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
    const isAllChecked = () => variables.value.length > 0 && variables.value.every((_, i) => !!checked[i]);
    const toggleAll = (v: boolean) => {
      variables.value.forEach((_, i) => (checked[i] = v));
    };
    /** 批量删除勾选变量（带二次确认），删除后退出多选 */
    const removeSelected = async () => {
      const count = selectedCount();
      if (!count) return;
      const ok = await confirmDelete(`确定删除选中的 ${count} 个变量吗？删除后不可恢复。`);
      if (!ok) return;
      variables.value.filter((_, i) => checked[i]).forEach((v) => pageStore.removeVariable(v.name));
      cancelMulti();
    };

    /** 变量拖拽排序 */
    const handleReorder = (from: number, to: number) => {
      pageStore.reorderVariable(from, to);
    };

    return () => (
      <div class={css(cs.flex, cs.fd_c, cs.pa_x3, cs.pt_x0, cs.gap_x2)}>
        <div class={titleRow}>
          <PrimaryButton class={grow} size="small" type="primary" onClick={startCreate}>
            新增变量
          </PrimaryButton>
          {variables.value.length ? (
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

        {variables.value.length === 0 ? (
          <div class={css(cs.fs_12, cs.co_Grey2)}>
            暂无页面变量，点击上方按钮新增。变量可在事件参数中用 {'{{ vars.xxx }}'} 引用。
          </div>
        ) : (
          variables.value.map((v, i) => (
            <SortableRow key={v.name} type="PAGE_VAR" index={i} draggable={!multiMode.value} onReorder={handleReorder}>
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
                    <div class={nameLine}>
                      <ElTooltip
                        content={v.name}
                        effect="dark"
                        placement="top"
                        show-after={300}
                        style={{ flex: '1', minWidth: '0' }}
                      >
                        <span class={nameText}>{v.name}</span>
                      </ElTooltip>
                      <ElTag size="small" type="info">
                        {v.type}
                      </ElTag>
                    </div>
                    {v.remark ? (
                      <ElTooltip content={v.remark} effect="dark" placement="top" show-after={300}>
                        <div class={remarkText}>{v.remark}</div>
                      </ElTooltip>
                    ) : null}
                  </div>
                  {!multiMode.value ? (
                    <ElButton size="small" onClick={() => startEdit(v)}>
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

        <VariableDialog v-model={dialogVisible.value} data={editingVariable.value} />
      </div>
    );
  },
});
