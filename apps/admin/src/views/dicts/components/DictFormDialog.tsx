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
      (v) => {
        if (!v) return;
        const d = props.dict;
        form.dictType = d?.dictType || '';
        form.dictTypeName = d?.dictTypeName || '';
        form.moduleId = d?.moduleId || '';
        form.remark = d?.remark || '';
        itemRows.value = d?.items?.length ? d.items.map((it) => ({ code: it.code, label: it.label })) : [];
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
        options: props.modules.map((m) => ({ label: m.name, value: m.id })),
      },
      { value: 'remark', label: '备注', type: 'input', props: { placeholder: '字典说明', maxlength: 200 } },
    ]);

    const addRow = () => itemRows.value.push({ code: '', label: '' });
    const removeRow = (i: number) => itemRows.value.splice(i, 1);
    const moveUp = (i: number) => {
      if (i <= 0) return;
      const [r] = itemRows.value.splice(i, 1);
      itemRows.value.splice(i - 1, 0, r);
    };
    const moveDown = (i: number) => {
      if (i >= itemRows.value.length - 1) return;
      const [r] = itemRows.value.splice(i, 1);
      itemRows.value.splice(i + 1, 0, r);
    };

    const handleClose = () => emit('update:modelValue', false);

    const handleSubmit = async () => {
      if (!form.dictType.trim() || !form.dictTypeName.trim()) {
        ElMessage.warning('请填写字典类型和名称');
        return;
      }
      const items: DictEntry[] = itemRows.value
        .filter((r) => r.code.trim() || r.label.trim())
        .map((r, i) => ({ code: r.code.trim(), label: r.label.trim(), sort: i + 1 }));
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
          const res = await updateDict(props.dict!.id, payload);
          if (res.code !== 0) {
            ElMessage.error(res.message);
            return;
          }
          ElMessage.success('已保存');
        } else {
          const res = await createDict(payload);
          if (res.code !== 0) {
            ElMessage.error(res.message);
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
        onUpdate:modelValue={(v: boolean) => emit('update:modelValue', v)}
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
                {itemRows.value.map((r, i) => (
                  <div key={i} style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
                    <ElButton icon={ArrowUp} disabled={i === 0} onClick={() => moveUp(i)} />
                    <ElButton icon={ArrowDown} disabled={i === itemRows.value.length - 1} onClick={() => moveDown(i)} />
                    <input
                      value={r.code}
                      onInput={(e: Event) => (r.code = (e.target as HTMLInputElement).value)}
                      placeholder="值(code)"
                      class={css({ flex: 1, padding: '0 12px', border: '1px solid var(--el-border-color)', borderRadius: '4px', height: '32px', fontSize: '14px' })}
                    />
                    <input
                      value={r.label}
                      onInput={(e: Event) => (r.label = (e.target as HTMLInputElement).value)}
                      placeholder="标签(label)"
                      class={css({ flex: 1, padding: '0 12px', border: '1px solid var(--el-border-color)', borderRadius: '4px', height: '32px', fontSize: '14px' })}
                    />
                    <ElButton icon={Delete} onClick={() => removeRow(i)} />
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
