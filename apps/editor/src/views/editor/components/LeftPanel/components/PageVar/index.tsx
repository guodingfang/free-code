import { computed, defineComponent, reactive, ref } from 'vue';
import { ElButton, ElCheckbox } from 'element-plus';
import type { CheckboxValueType } from 'element-plus';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import { usePageStore } from '@free-code/store';
import type { PageVariable } from '@free-code/types';
import VariableDialog from './VariableDialog';
import ImportVariablesDialog from './ImportVariablesDialog';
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
    const editingVariable = ref<PageVariable | null>(null); // 正在编辑的变量，null 表示新增
    const readonlyVar = ref(false);
    const importVisible = ref(false);

    const variables = computed(() => pageStore.variables || []);

    const startCreate = () => {
      editingVariable.value = null;
      readonlyVar.value = false;
      dialogVisible.value = true;
    };

    const startEdit = (v: PageVariable) => {
      editingVariable.value = v;
      readonlyVar.value = v.source?.mode === 'reference';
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
          <PrimaryButton size="small" type="primary" onClick={startCreate}>
            新增变量
          </PrimaryButton>
          <PrimaryButton size="small" onClick={() => (importVisible.value = true)}>
            从模块导入
          </PrimaryButton>
          <div class={grow} />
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
            <DataItemRender
              key={v.name}
              sortType="PAGE_VAR"
              index={i}
              draggable={!multiMode.value}
              onReorder={handleReorder}
              name={v.name}
              tag={v.type}
              description={v.description}
              isReference={v.source?.mode === 'reference'}
              multiMode={multiMode.value}
              checked={isChecked(i)}
              onToggleCheck={() => toggleCheck(i)}
              onEdit={() => startEdit(v)}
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

        <VariableDialog v-model={dialogVisible.value} data={editingVariable.value} readonly={readonlyVar.value} />
        <ImportVariablesDialog v-model={importVisible.value} />
      </div>
    );
  },
});
