import { computed, defineComponent, onMounted, reactive, ref } from 'vue';
import { ElButton, ElCheckbox, ElDialog, ElTable, ElTableColumn } from 'element-plus';
import type { CheckboxValueType } from 'element-plus';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import { usePageStore, useDictStore } from '@free-code/store';
import type { PageDictRef } from '@free-code/types';
import { getDictListApi } from '@/api';
import { PrimaryButton } from '@free-code/ui';
import DataItemRender from '@/components/DataItemRender';
import { confirmDelete } from '@/utils/confirm';
import DictDialog from './DictDialog';
import ImportDictsDialog from './ImportDictsDialog';

const titleRow = css({ display: 'flex', alignItems: 'center', gap: '8px', height: '32px' });
const grow = css({ flex: '1' });
const label = css({ fontSize: '12px', color: '#909399' });
const opRow = css({ display: 'flex', alignItems: 'center' });

export default defineComponent({
  setup() {
    const pageStore = usePageStore();
    const dictStore = useDictStore();
    const dialogVisible = ref(false);
    const importVisible = ref(false);
    const editingDict = ref<PageDictRef | null>(null);
    const readonlyDict = ref(false);
    const previewVisible = ref(false);
    const previewDict = ref<PageDictRef | null>(null);
    const previewItems = ref<any[]>([]);

    // 加载页面关联模块的字典列表（供预览取 items）
    onMounted(async () => {
      try {
        const result = await getDictListApi(pageStore.moduleId);
        // 预加载到 dictStore 供预览使用
        result.list.forEach((dict) => {
          if (!dictStore.dicts[dict.dictType]) {
            dictStore.ensureLoaded(dict.dictType);
          }
        });
      } catch {
        // 传输层错误已由 errorMessageResponseInterceptor 提示
      }
    });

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

    const openPreview = async (dict: PageDictRef) => {
      previewDict.value = dict;
      await dictStore.ensureLoaded(dict.dictType);
      previewItems.value = dictStore.dicts[dict.dictType]?.items || [];
      previewVisible.value = true;
    };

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
      <div class={css(cs.flex, cs.fd_c, cs.pa_x3, cs.pt_x0, cs.gap_x2)}>
        <div class={titleRow}>
          <PrimaryButton size="small" type="primary" onClick={startCreate}>
            新增字典
          </PrimaryButton>
          <PrimaryButton size="small" onClick={() => (importVisible.value = true)}>
            从模块导入
          </PrimaryButton>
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
                <span class={label}>已选 {selectedCount()}</span>
              </>
            ) : (
              <ElButton size="small" text type="primary" onClick={toggleMulti}>
                多选
              </ElButton>
            )
          ) : null}
        </div>

        {dicts.value.length === 0 ? (
          <div class={css(cs.fs_12, cs.co_Grey2)}>
            暂无页面字典，点击上方按钮新增。字典可在 Select 等组件的选项中使用。
          </div>
        ) : (
          dicts.value.map((dict, index) => (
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
              multiMode={multiMode.value}
              checked={isChecked(index)}
              onToggleCheck={() => toggleCheck(index)}
              onEdit={() => startEdit(dict)}
              onNameClick={(event) => {
                event.stopPropagation();
                openPreview(dict);
              }}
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

        <DictDialog v-model={dialogVisible.value} data={editingDict.value} readonly={readonlyDict.value} />
        <ImportDictsDialog v-model={importVisible.value} />

        {/* 预览字典项对话框 */}
        <ElDialog
          title={`字典预览：${previewDict.value?.dictTypeName || ''}`}
          modelValue={previewVisible.value}
          onUpdate:modelValue={(value: boolean) => (previewVisible.value = value)}
          width="480px"
          append-to-body
        >
          <ElTable data={previewItems.value} size="small" max-height={360}>
            <ElTableColumn prop="label" label="标签" />
            <ElTableColumn prop="code" label="值" />
          </ElTable>
        </ElDialog>
      </div>
    );
  },
});
