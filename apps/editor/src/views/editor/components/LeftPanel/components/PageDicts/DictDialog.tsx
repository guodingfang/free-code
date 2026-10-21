import { computed, defineComponent, reactive, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { ElButton, ElInput, ElMessage } from 'element-plus';
import { ArrowDown, ArrowUp, Delete, Plus } from '@element-plus/icons-vue';
import { css } from '@emotion/css';
import { Dialog } from '@free-code/ui';
import { usePageStore, useDictStore } from '@free-code/store';
import type { DictEntry, PageDictRef } from '@free-code/types';

interface ItemRow {
  code: string;
  label: string;
}

const basicGridClass = css({
  display: 'grid',
  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  gap: '12px 16px',
  paddingBottom: '14px',
  borderBottom: '1px solid var(--el-border-color-lighter)',
});

const fieldClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '6px',
  minWidth: 0,
});

const fieldLabelClass = css({
  display: 'flex',
  gap: '3px',
  fontSize: '12px',
  lineHeight: '16px',
  color: 'var(--el-text-color-secondary)',
});

const requiredClass = css({ color: 'var(--el-color-danger)' });

const itemsSectionClass = css({ marginTop: '14px' });

const itemsHeaderClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  marginBottom: '10px',
});

const itemsTitleClass = css({
  fontSize: '13px',
  fontWeight: 600,
  color: 'var(--el-text-color-primary)',
});

const itemsMetaClass = css({
  fontSize: '12px',
  color: 'var(--el-text-color-secondary)',
});

const itemsSpacerClass = css({ flex: 1 });

const itemsBoxClass = css({
  padding: '8px',
  border: '1px solid var(--el-border-color-lighter)',
  borderRadius: '6px',
  background: 'var(--el-fill-color-lighter)',
});

const itemRowClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  padding: '6px 8px',
  marginBottom: '6px',
  border: '1px solid var(--el-border-color-lighter)',
  borderRadius: '6px',
  background: 'var(--el-bg-color)',
  transition: 'border-color .15s',
  '&:hover': { borderColor: 'var(--el-border-color)' },
  '&:last-child': { marginBottom: 0 },
});

const itemIndexClass = css({
  width: '22px',
  flexShrink: 0,
  textAlign: 'center',
  fontSize: '12px',
  color: 'var(--el-text-color-placeholder)',
  fontVariantNumeric: 'tabular-nums',
});

const itemInputClass = css({ flex: 1, minWidth: 0 });

const itemActionsClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '2px',
  flexShrink: 0,
});

const itemsEmptyClass = css({
  padding: '20px 0',
  textAlign: 'center',
  fontSize: '13px',
  color: 'var(--el-text-color-placeholder)',
});

const footerActionsClass = css({ display: 'flex', justifyContent: 'flex-end', gap: '8px' });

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
      // 纯引用字典：条目不在页面 JSON，从运行时 store / 接口补齐（查看模式用）
      loadingItems.value = true;
      try {
        await dictStore.ensureLoaded(data.dictType);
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
    const removeRow = (index: number) => itemRows.value.splice(index, 1);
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
            <ElButton size="small" type="primary" plain icon={Plus} onClick={addRow}>
              添加条目
            </ElButton>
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
                    <ElButton link icon={ArrowUp} disabled={index === 0} onClick={() => moveUp(index)} />
                    <ElButton
                      link
                      icon={ArrowDown}
                      disabled={index === itemRows.value.length - 1}
                      onClick={() => moveDown(index)}
                    />
                    <ElButton link type="danger" icon={Delete} onClick={() => removeRow(index)} />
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
                <ElButton type="primary" onClick={close}>
                  关闭
                </ElButton>
              ) : (
                <>
                  <ElButton onClick={close}>取消</ElButton>
                  <ElButton type="primary" onClick={save}>
                    保存
                  </ElButton>
                </>
              )}
            </div>
          ),
        }}
      ></Dialog>
    );
  },
});
