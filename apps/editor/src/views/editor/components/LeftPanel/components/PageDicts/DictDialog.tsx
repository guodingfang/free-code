import { computed, defineComponent, reactive, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { ElInput, ElMessage } from 'element-plus';
import { ArrowDown, ArrowUp, Delete, Plus } from '@element-plus/icons-vue';
import { Button, Dialog } from '@free-code/ui';
import { usePageStore, useDictStore } from '@free-code/store';
import type { DictEntry, PageDictRef } from '@free-code/types';
import { confirmDelete } from '@/utils/confirm';

interface ItemRow {
  code: string;
  label: string;
}

const basicGridClass = 'grid grid-cols-2 gap-x-4 gap-y-3 pb-3.5 border-b border-[var(--el-border-color-lighter)]';

const fieldClass = 'flex flex-col gap-1.5 min-w-0';

const fieldLabelClass = 'flex gap-[3px] text-[12px] leading-4 text-[var(--el-text-color-secondary)]';

const requiredClass = 'text-[var(--el-color-danger)]';

const itemsSectionClass = 'mt-3.5';

const itemsHeaderClass = 'flex items-center gap-2 mb-2.5';

const itemsTitleClass = 'text-[13px] font-semibold text-[var(--el-text-color-primary)]';

const itemsMetaClass = 'text-[12px] text-[var(--el-text-color-secondary)]';

const itemsSpacerClass = 'flex-1';

const itemsBoxClass = 'p-2 border border-[var(--el-border-color-lighter)] rounded-md bg-[var(--el-fill-color-lighter)]';

const itemRowClass =
  'flex items-center gap-2 px-2 py-1.5 mb-1.5 border border-[var(--el-border-color-lighter)] rounded-md bg-[var(--el-bg-color)] transition-[border-color] duration-150 hover:border-[var(--el-border-color)] last:mb-0';

const itemIndexClass = 'w-5.5 shrink-0 text-center text-[12px] text-[var(--el-text-color-placeholder)] tabular-nums';

const itemInputClass = 'flex-1 min-w-0';

const itemActionsClass = 'flex items-center gap-0.5 shrink-0';

const itemsEmptyClass = 'py-5 text-center text-[13px] text-[var(--el-text-color-placeholder)]';

const footerActionsClass = 'flex justify-end gap-2';

/**
 * 页面字典新增/编辑弹框。
 * - data 为 null 时「新增」，否则「编辑」；reference 模式只读
 * - 基础信息与「字典条目」一起编辑，条目直接存进页面 JSON（本地 / 快照字典），
 *   保存后立即写入 dictStore，画布与预览无需刷新即可使用
 */
export default defineComponent({
  name: 'DictDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    data: { type: Object as PropType<PageDictRef | null>, default: null },
    readonly: { type: Boolean, default: false },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const pageStore = usePageStore();

    const form = reactive({ dictType: '', dictTypeName: '', description: '' });
    const itemRows = ref<ItemRow[]>([]);
    const editingType = ref<string | null>(null);
    const loadingItems = ref(false);
    const dictStore = useDictStore();

    const title = computed(() => {
      if (props.readonly) return '查看字典';
      return editingType.value ? '编辑字典' : '新增字典';
    });

    let initToken = 0;
    const init = async () => {
      // 快速切换字典时丢弃上一轮异步加载的结果
      const token = ++initToken;
      loadingItems.value = false;
      const data = props.data;
      form.dictType = data?.dictType || '';
      form.dictTypeName = data?.dictTypeName || '';
      form.description = data?.description || '';
      editingType.value = data?.dictType || null;
      if (!data) {
        itemRows.value = [];
        return;
      }
      if (data.items !== undefined) {
        // 本地 / 快照字典：条目就在页面 JSON 里
        itemRows.value = data.items.map((item) => ({ code: item.code, label: item.label }));
        return;
      }
      // 纯引用字典：条目不在页面 JSON，按来源模块现拉（查看模式用）。
      // 不能用 ensureLoaded：/dicts/list 没有 dictType 过滤，按 type 单查会拿回别的字典的条目。
      loadingItems.value = true;
      try {
        await dictStore.resolveReferences([data]);
        if (token !== initToken) return;
        itemRows.value = (dictStore.dicts[data.dictType]?.items || []).map((item) => ({
          code: item.code,
          label: item.label,
        }));
      } finally {
        if (token === initToken) loadingItems.value = false;
      }
    };

    watch(
      () => props.modelValue,
      (visible) => {
        if (visible) init();
      },
    );

    const close = () => emit('update:modelValue', false);

    const addRow = () => itemRows.value.push({ code: '', label: '' });
    const removeRow = async (rowIndex: number) => {
      const targetRow = itemRows.value[rowIndex];
      if (!targetRow) return;
      const ok = await confirmDelete(
        `确定删除字典项「${targetRow.label || targetRow.code || `第 ${rowIndex + 1} 行`}」吗？`,
      );
      if (!ok) return;
      itemRows.value.splice(rowIndex, 1);
    };
    const moveUp = (index: number) => {
      if (index <= 0) return;
      const [row] = itemRows.value.splice(index, 1);
      itemRows.value.splice(index - 1, 0, row);
    };
    const moveDown = (index: number) => {
      if (index >= itemRows.value.length - 1) return;
      const [row] = itemRows.value.splice(index, 1);
      itemRows.value.splice(index + 1, 0, row);
    };

    const save = () => {
      const dictType = form.dictType.trim();
      const dictTypeName = form.dictTypeName.trim();
      if (!dictType || !dictTypeName) {
        ElMessage.warning('请填写字典编码和字典名称');
        return;
      }
      const duplicated = (pageStore.dicts || []).some(
        (dictItem) => dictItem.dictType === dictType && dictItem.dictType !== editingType.value,
      );
      if (duplicated) {
        ElMessage.warning(`字典编码 ${dictType} 已存在`);
        return;
      }
      const items: DictEntry[] = itemRows.value
        .filter((row) => row.code.trim() || row.label.trim())
        .map((row, index) => ({ code: row.code.trim(), label: row.label.trim(), sort: index + 1 }));
      const dict: PageDictRef = {
        // 保留导入来源等既有字段，避免编辑快照字典时把 source 弄丢
        ...(props.data || {}),
        dictType,
        dictTypeName,
        description: form.description.trim() || undefined,
        items,
      };
      pageStore.upsertDict(dict);
      close();
    };

    const renderItems = () => (
      <div class={itemsSectionClass}>
        <div class={itemsHeaderClass}>
          <span class={itemsTitleClass}>字典条目</span>
          <span class={itemsMetaClass}>{itemRows.value.length} 项</span>
          <span class={itemsSpacerClass} />
          {props.readonly ? null : (
            <Button size="small" type="primary" plain icon={Plus} onClick={addRow}>
              添加条目
            </Button>
          )}
        </div>
        <div class={itemsBoxClass}>
          {itemRows.value.length === 0 ? (
            <div class={itemsEmptyClass}>
              {loadingItems.value
                ? '加载条目中…'
                : props.readonly
                  ? '该字典暂无条目'
                  : '暂无条目，点击右上角「添加条目」'}
            </div>
          ) : (
            itemRows.value.map((row, index) => (
              <div key={index} class={itemRowClass}>
                <span class={itemIndexClass}>{index + 1}</span>
                <ElInput
                  v-model={row.code}
                  class={itemInputClass}
                  placeholder="值 code，如 online"
                  maxlength={50}
                  disabled={props.readonly}
                />
                <ElInput
                  v-model={row.label}
                  class={itemInputClass}
                  placeholder="标签 label，如 在线"
                  maxlength={50}
                  disabled={props.readonly}
                />
                {props.readonly ? null : (
                  <div class={itemActionsClass}>
                    <Button link icon={ArrowUp} disabled={index === 0} onClick={() => moveUp(index)} />
                    <Button
                      link
                      icon={ArrowDown}
                      disabled={index === itemRows.value.length - 1}
                      onClick={() => moveDown(index)}
                    />
                    <Button link type="danger" icon={Delete} onClick={() => removeRow(index)} />
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    );

    return () => (
      <Dialog
        modelValue={props.modelValue}
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
        title={title.value}
        width="720px"
        contentPadding="12px 0 8px 0"
        autoHeight
        contentHeight="62vh"
        align-center
        v-slots={{
          default: () => (
            <div>
              <div class={basicGridClass}>
                <label class={fieldClass} title={editingType.value ? '字典编码创建后不可修改' : undefined}>
                  <span class={fieldLabelClass}>
                    字典编码 <span class={requiredClass}>*</span>
                  </span>
                  <ElInput
                    v-model={form.dictType}
                    placeholder="唯一编码，如 energy_type"
                    maxlength={50}
                    disabled={props.readonly || !!editingType.value}
                  />
                </label>
                <label class={fieldClass}>
                  <span class={fieldLabelClass}>
                    字典名称 <span class={requiredClass}>*</span>
                  </span>
                  <ElInput
                    v-model={form.dictTypeName}
                    placeholder="如 能源类型"
                    maxlength={50}
                    disabled={props.readonly}
                  />
                </label>
                <label class={fieldClass} style={{ gridColumn: '1 / -1' }}>
                  <span class={fieldLabelClass}>备注</span>
                  <ElInput
                    v-model={form.description}
                    placeholder="字典说明（可选）"
                    maxlength={200}
                    disabled={props.readonly}
                  />
                </label>
              </div>
              {renderItems()}
            </div>
          ),
          footer: () => (
            <div class={footerActionsClass}>
              {props.readonly ? (
                <Button type="primary" onClick={close}>
                  关闭
                </Button>
              ) : (
                <>
                  <Button onClick={close}>取消</Button>
                  <Button type="primary" onClick={save}>
                    保存
                  </Button>
                </>
              )}
            </div>
          ),
        }}
      ></Dialog>
    );
  },
});
