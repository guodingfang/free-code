import { computed, defineComponent, reactive, ref } from 'vue';
import { ElCheckbox, ElScrollbar } from 'element-plus';
import type { CheckboxValueType } from 'element-plus';
import { css } from '@emotion/css';
import { usePageStore, useDictStore } from '@free-code/store';
import type { PageDictRef } from '@free-code/types';
import DataItemRender from '@/components/DataItemRender';
import DataPreviewDialog from '@/components/DataPreviewDialog';
import { Button, PanelEmpty, PanelToolbar } from '@free-code/ui';
import { confirmDelete } from '@/utils/confirm';
import DictDialog from './DictDialog';
import ImportDictsDialog from './ImportDictsDialog';
import { hintTextClass } from '../../../../styles/editorUi';

const grow = css({ flex: '1' });
const listClass = css({ display: 'flex', flexDirection: 'column', gap: '8px', padding: '10px 12px 16px' });
const opRow = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  padding: '8px 12px',
  borderTop: '1px solid var(--border-color-light)',
});

export default defineComponent({
  setup() {
    const pageStore = usePageStore();
    const dictStore = useDictStore();
    const dialogVisible = ref(false);
    const importVisible = ref(false);
    const editingDict = ref<PageDictRef | null>(null);
    const readonlyDict = ref(false);
    const previewVisible = ref(false);
    const previewValue = ref<any>(null);

    const dicts = computed(() => pageStore.dicts || []);

    const startCreate = () => {
      editingDict.value = null;
      readonlyDict.value = false;
      dialogVisible.value = true;
    };

    const startEdit = (dict: PageDictRef) => {
      editingDict.value = dict;
      readonlyDict.value = dict.source?.mode === 'reference';
      dialogVisible.value = true;
    };

    /** 点击字典名称：打开 JSON 预览（本地 / 快照字典自带条目，纯引用字典从运行时 store 补齐） */
    let previewToken = 0;
    const openPreview = async (dict: PageDictRef) => {
      const token = ++previewToken;
      previewValue.value = { ...dict };
      previewVisible.value = true;
      if (dict.items !== undefined) return;
      await dictStore.ensureLoaded(dict.dictType);
      // 等待期间已经切到别的字典就丢弃这次结果
      if (token !== previewToken) return;
      previewValue.value = { ...dict, items: dictStore.dicts[dict.dictType]?.items || [] };
    };

    const previewTitle = computed(() => {
      const dictTypeName = previewValue.value?.dictTypeName;
      return dictTypeName ? `字典 · ${dictTypeName}` : '字典数据';
    });

    // 多选删除
    const multiMode = ref(false);
    const checked = reactive<Record<number, boolean>>({});
    const clearChecked = () => Object.keys(checked).forEach((key) => delete checked[Number(key)]);
    const toggleMulti = () => {
      multiMode.value = !multiMode.value;
      if (!multiMode.value) clearChecked();
    };
    const cancelMulti = () => {
      multiMode.value = false;
      clearChecked();
    };
    const isChecked = (index: number) => !!checked[index];
    const toggleCheck = (index: number) => (checked[index] = !checked[index]);
    const selectedCount = () => Object.values(checked).filter(Boolean).length;
    const isAllChecked = () => dicts.value.length > 0 && dicts.value.every((_, index) => !!checked[index]);
    const toggleAll = (value: boolean) => dicts.value.forEach((_, index) => (checked[index] = value));
    const removeSelected = async () => {
      const count = selectedCount();
      if (!count) return;
      const ok = await confirmDelete(`确定删除选中的 ${count} 个字典吗？删除后不可恢复。`);
      if (!ok) return;
      dicts.value.filter((_, index) => checked[index]).forEach((dict) => pageStore.removeDict(dict.dictType));
      cancelMulti();
    };

    const handleReorder = (from: number, to: number) => pageStore.reorderDict(from, to);

    return () => (
      <div class={css({ display: 'flex', flexDirection: 'column', height: '100%' })}>
        <PanelToolbar>
          <Button type="primary" size="small" onClick={startCreate}>
            新增
          </Button>
          <Button size="small" onClick={() => (importVisible.value = true)}>
            从模块导入
          </Button>
          <div class={grow} />
          {dicts.value.length ? (
            multiMode.value ? (
              <>
                <ElCheckbox
                  modelValue={isAllChecked()}
                  indeterminate={selectedCount() > 0 && !isAllChecked()}
                  onUpdate:modelValue={(value: CheckboxValueType) => toggleAll(value === true)}
                >
                  全选
                </ElCheckbox>
                <span class={hintTextClass}>已选 {selectedCount()}</span>
              </>
            ) : (
              <>
                <span class={hintTextClass}>{dicts.value.length} 项</span>
                <Button size="small" text type="primary" onClick={toggleMulti}>
                  多选
                </Button>
              </>
            )
          ) : null}
        </PanelToolbar>

        <ElScrollbar class={css({ flex: 1, minHeight: 0 })}>
          {dicts.value.length === 0 ? (
            <PanelEmpty
              icon="lucide:book-open"
              title="暂无页面字典"
              hint="点击「新增字典」创建；字典可用于 Select 等组件的选项"
            />
          ) : (
            <div class={listClass}>
              {dicts.value.map((dict, index) => (
                <DataItemRender
                  key={dict.dictType}
                  sortType="PAGE_DICT"
                  index={index}
                  draggable={!multiMode.value}
                  onReorder={handleReorder}
                  name={dict.dictTypeName}
                  tag={dict.dictType}
                  description={dict.description}
                  isReference={dict.source?.mode === 'reference'}
                  extraTags={
                    dict.items !== undefined ? [{ label: `${dict.items.length} 项`, title: '页面本地字典条目' }] : []
                  }
                  multiMode={multiMode.value}
                  checked={isChecked(index)}
                  onToggleCheck={() => toggleCheck(index)}
                  onEdit={() => startEdit(dict)}
                  onNameClick={(event) => {
                    event.stopPropagation();
                    openPreview(dict);
                  }}
                />
              ))}
            </div>
          )}
        </ElScrollbar>

        {multiMode.value ? (
          <div class={opRow}>
            <Button size="small" type="danger" disabled={selectedCount() === 0} onClick={removeSelected}>
              删除选中
            </Button>
            <Button size="small" onClick={cancelMulti}>
              取消
            </Button>
          </div>
        ) : null}

        <DictDialog v-model={dialogVisible.value} data={editingDict.value} readonly={readonlyDict.value} />
        <ImportDictsDialog v-model={importVisible.value} />
        <DataPreviewDialog v-model={previewVisible.value} title={previewTitle.value} value={previewValue.value} />
      </div>
    );
  },
});
