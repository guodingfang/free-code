import { defineComponent, reactive, ref, watch, computed } from 'vue';
import { ElButton, ElMessage } from 'element-plus';
import { ArrowDown, ArrowUp, Delete, Plus } from '@element-plus/icons-vue';
import { css } from '@emotion/css';
import type { DictEntry, DictItem, ModuleItem } from '@free-code/types';
import { createDict, updateDict } from '@/api/dict';
import { Dialog, FormList } from '@free-code/ui';
import type { FormSchema } from '@free-code/ui';

interface ItemRow {
  code: string;
  label: string;
}

interface DictForm {
  dictType: string;
  dictTypeName: string;
  moduleId: string;
  remark: string;
  [key: string]: any;
}

/** 新建/编辑字典弹窗：dict 为 null 时新建，否则编辑；含 items 动态行编辑器 */
export default defineComponent({
  name: 'DictFormDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    dict: { type: Object as () => DictItem | null, default: null },
    modules: { type: Array as () => ModuleItem[], default: () => [] },
  },
  emits: ['update:modelValue', 'saved'],
  setup(props, { emit }) {
    const form = reactive<DictForm>({ dictType: '', dictTypeName: '', moduleId: '', remark: '' });
    const itemRows = ref<ItemRow[]>([]);
    const submitting = ref(false);

    watch(
      () => props.modelValue,
      (visible) => {
        if (!visible) return;
        const dict = props.dict;
        form.dictType = dict?.dictType || '';
        form.dictTypeName = dict?.dictTypeName || '';
        form.moduleId = dict?.moduleId || '';
        form.remark = dict?.remark || '';
        itemRows.value = dict?.items?.length
          ? dict.items.map((item) => ({ code: item.code, label: item.label }))
          : [];
      },
    );

    const isEdit = () => !!props.dict;

    const schema = computed<FormSchema>(() => [
      { value: 'dictType', label: '字典类型', type: 'input', required: true, props: { placeholder: '如 device_status', maxlength: 50, disabled: isEdit() } },
      { value: 'dictTypeName', label: '字典名称', type: 'input', required: true, props: { placeholder: '如 设备状态', maxlength: 50 } },
      {
        value: 'moduleId',
        label: '所属模块',
        type: 'select',
        props: { placeholder: '不选 = 全局字典', clearable: true },
        options: props.modules.map((module) => ({ label: module.name, value: module.id })),
      },
      { value: 'remark', label: '备注', type: 'input', props: { placeholder: '字典说明', maxlength: 200 } },
    ]);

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
        moduleId: form.moduleId || null,
        remark: form.remark.trim(),
        items,
      };
      submitting.value = true;
      try {
        if (isEdit()) {
          const response = await updateDict(props.dict!.id, payload);
          if (response.code !== 0) {
            ElMessage.error(response.message);
            return;
          }
          ElMessage.success('已保存');
        } else {
          const response = await createDict(payload);
          if (response.code !== 0) {
            ElMessage.error(response.message);
            return;
          }
          ElMessage.success('字典创建成功');
        }
        emit('saved');
        handleClose();
      } finally {
        submitting.value = false;
      }
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        title={isEdit() ? '编辑字典' : '新建字典'}
        width="640px"
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
      >
        {{
          default: () => (
            <div>
              <FormList schema={schema.value} modelValue={form} labelWidth="90px" />
              <div class={css({ marginTop: '12px' })}>
                <div class={css({ fontSize: '14px', fontWeight: 500, marginBottom: '8px' })}>字典条目</div>
                {itemRows.value.length === 0 && (
                  <div class={css({ color: 'var(--el-text-color-secondary)', marginBottom: '8px', fontSize: '13px' })}>
                    暂无条目，点击下方「添加条目」
                  </div>
                )}
                {itemRows.value.map((row, index) => (
                  <div key={index} style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
                    <ElButton icon={ArrowUp} disabled={index === 0} onClick={() => moveUp(index)} />
                    <ElButton
                      icon={ArrowDown}
                      disabled={index === itemRows.value.length - 1}
                      onClick={() => moveDown(index)}
                    />
                    <input
                      value={row.code}
                      onInput={(event: Event) => (row.code = (event.target as HTMLInputElement).value)}
                      placeholder="值(code)"
                      class={css({ flex: 1, padding: '0 12px', border: '1px solid var(--el-border-color)', borderRadius: '4px', height: '32px', fontSize: '14px' })}
                    />
                    <input
                      value={row.label}
                      onInput={(event: Event) => (row.label = (event.target as HTMLInputElement).value)}
                      placeholder="标签(label)"
                      class={css({ flex: 1, padding: '0 12px', border: '1px solid var(--el-border-color)', borderRadius: '4px', height: '32px', fontSize: '14px' })}
                    />
                    <ElButton icon={Delete} onClick={() => removeRow(index)} />
                  </div>
                ))}
                <ElButton size="small" icon={Plus} onClick={addRow}>
                  添加条目
                </ElButton>
              </div>
            </div>
          ),
          footer: () => (
            <div>
              <ElButton onClick={handleClose}>取消</ElButton>
              <ElButton type="primary" loading={submitting.value} onClick={handleSubmit}>
                保存
              </ElButton>
            </div>
          ),
        }}
      </Dialog>
    );
  },
});
