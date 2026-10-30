import { defineComponent, reactive, ref, watch } from 'vue';
import { ElInput, ElMessage, ElOption, ElSelect } from 'element-plus';
import ArrowDown from '~icons/lucide/chevron-down';
import ArrowUp from '~icons/lucide/chevron-up';
import Delete from '~icons/lucide/trash-2';
import Plus from '~icons/lucide/plus';
import type { DictEntry, DictItem, ModuleItem } from '@free-code/types';
import { createDictApi, updateDictApi } from '@/api';
import { Button, Dialog } from '@free-code/ui';
import type { ModuleDictDraft } from '@free-code/ai/drafts';
import { confirmDelete } from '@/utils/confirm';

interface ItemRow {
  code: string;
  label: string;
}

interface DictForm {
  dictType: string;
  dictTypeName: string;
  moduleIds: string[];
  remark: string;
  [key: string]: any;
}

const fieldClass = 'flex flex-col gap-1.5 min-w-0';

const fieldLabelClass = 'flex gap-[3px] text-xs leading-4 text-foreground-secondary';

const requiredClass = 'text-danger';

const itemInputClass = 'flex-1 min-w-0';

/** 新建/编辑字典弹窗：dict 为 null 时新建，否则编辑；含 items 动态行编辑器 */
export default defineComponent({
  name: 'DictFormDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    dict: { type: Object as () => DictItem | null, default: null },
    modules: { type: Array as () => ModuleItem[], default: () => [] },
    /** AI 生成的草稿：新建时预填类型 / 名称 / 备注 / 条目（保存仍由用户确认） */
    draft: { type: Object as () => ModuleDictDraft | null, default: null },
  },
  emits: ['update:modelValue', 'saved'],
  setup(props, { emit }) {
    const form = reactive<DictForm>({ dictType: '', dictTypeName: '', moduleIds: [], remark: '' });
    const itemRows = ref<ItemRow[]>([]);
    const submitting = ref(false);

    watch(
      () => props.modelValue,
      (visible) => {
        if (!visible) return;
        // AI 草稿只用于新建；编辑已有字典时以服务端数据为准
        const dict = props.dict;
        const draft = dict ? null : props.draft;
        form.dictType = dict?.dictType || draft?.dictType || '';
        form.dictTypeName = dict?.dictTypeName || draft?.dictTypeName || '';
        // 模块 ID 模型不知道，留给用户在表单里选
        form.moduleIds = [...(dict?.moduleIds || [])];
        form.remark = dict?.remark || draft?.remark || '';
        const sourceItems = dict?.items || draft?.items;
        itemRows.value = sourceItems?.length ? sourceItems.map((item) => ({ code: item.code, label: item.label })) : [];
      },
    );

    const isEdit = () => !!props.dict;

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

    const handleClose = () => emit('update:modelValue', false);

    const handleSubmit = async () => {
      if (!form.dictType.trim() || !form.dictTypeName.trim()) {
        ElMessage.warning('请填写字典类型和名称');
        return;
      }
      const items: DictEntry[] = itemRows.value
        .filter((row) => row.code.trim() || row.label.trim())
        .map((row, index) => ({ code: row.code.trim(), label: row.label.trim(), sort: index + 1 }));
      const payload = {
        dictType: form.dictType.trim(),
        dictTypeName: form.dictTypeName.trim(),
        moduleIds: [...form.moduleIds],
        remark: form.remark.trim(),
        items,
      };
      submitting.value = true;
      try {
        if (isEdit()) {
          await updateDictApi(props.dict!.id, payload);
          ElMessage.success('已保存');
        } else {
          await createDictApi(payload);
          ElMessage.success('字典创建成功');
        }
        emit('saved');
        handleClose();
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        submitting.value = false;
      }
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        title={isEdit() ? '编辑字典' : '新建字典'}
        width="720px"
        contentPadding="12px 0 8px 0"
        autoHeight
        contentHeight="62vh"
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
      >
        {{
          default: () => (
            <div>
              <div class="grid grid-cols-2 gap-x-4 gap-y-3 pb-3.5 border-b border-border-light max-sm:grid-cols-1">
                <label class={fieldClass} title={isEdit() ? '字典类型创建后不可修改' : undefined}>
                  <span class={fieldLabelClass}>
                    字典类型 <span class={requiredClass}>*</span>
                  </span>
                  <ElInput
                    v-model_trim={form.dictType}
                    placeholder="唯一编码，如 device_status"
                    maxlength={50}
                    disabled={isEdit()}
                  />
                </label>
                <label class={fieldClass}>
                  <span class={fieldLabelClass}>
                    字典名称 <span class={requiredClass}>*</span>
                  </span>
                  <ElInput v-model_trim={form.dictTypeName} placeholder="如 设备状态" maxlength={50} />
                </label>
                <div class={fieldClass}>
                  <span class={fieldLabelClass}>所属模块</span>
                  <ElSelect
                    v-model={form.moduleIds}
                    multiple
                    collapseTags
                    filterable
                    clearable
                    placeholder="不选 = 全局字典"
                  >
                    {props.modules.map((module) => (
                      <ElOption key={module.id} label={module.name} value={module.id} />
                    ))}
                  </ElSelect>
                </div>
                <label class={fieldClass}>
                  <span class={fieldLabelClass}>备注</span>
                  <ElInput v-model={form.remark} placeholder="字典说明（可选）" maxlength={200} />
                </label>
              </div>

              <div class="mt-3.5">
                <div class="flex items-center gap-2 mb-2.5">
                  <span class="text-[13px] font-semibold text-foreground-emphasis">字典条目</span>
                  <span class="text-xs text-foreground-secondary">{itemRows.value.length} 项</span>
                  <span class="flex-1" />
                  <Button size="small" type="primary" plain icon={Plus} onClick={addRow}>
                    添加条目
                  </Button>
                </div>
                <div class="p-2 border border-border-light rounded-base bg-background-subtle">
                  {itemRows.value.length === 0 ? (
                    <div class="py-5 text-center text-[13px] text-[var(--el-text-color-placeholder)]">
                      暂无条目，点击右上角「添加条目」
                    </div>
                  ) : (
                    itemRows.value.map((row, index) => (
                      <div
                        key={index}
                        class="flex items-center gap-2 px-2 py-1.5 mb-1.5 border border-border-light rounded-base bg-background-white transition-colors hover:border-border last:mb-0"
                      >
                        <span class="w-[22px] shrink-0 text-center text-xs text-[var(--el-text-color-placeholder)] tabular-nums">
                          {index + 1}
                        </span>
                        <ElInput
                          v-model={row.code}
                          class={itemInputClass}
                          placeholder="值 code，如 online"
                          maxlength={50}
                        />
                        <ElInput
                          v-model={row.label}
                          class={itemInputClass}
                          placeholder="标签 label，如 在线"
                          maxlength={50}
                        />
                        <div class="flex items-center gap-0.5 shrink-0">
                          <Button link icon={ArrowUp} disabled={index === 0} onClick={() => moveUp(index)} />
                          <Button
                            link
                            icon={ArrowDown}
                            disabled={index === itemRows.value.length - 1}
                            onClick={() => moveDown(index)}
                          />
                          <Button link type="danger" icon={Delete} onClick={() => removeRow(index)} />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          ),
          footer: () => (
            <div class="flex justify-end gap-2">
              <Button onClick={handleClose}>取消</Button>
              <Button type="primary" loading={submitting.value} onClick={handleSubmit}>
                保存
              </Button>
            </div>
          ),
        }}
      </Dialog>
    );
  },
});
