import { defineComponent, reactive, ref, watch } from 'vue';
import { ElButton, ElForm, ElFormItem, ElInput, ElMessage, ElOption, ElSelect } from 'element-plus';
import { ArrowDown, ArrowUp, Delete, Plus } from '@element-plus/icons-vue';
import { css } from '@emotion/css';
import type { DictEntry, DictItem, ModuleItem } from '@free-code/types';
import { createDict, updateDict } from '@/api/dict';
import { Dialog } from '@free-code/ui';

interface ItemRow {
  code: string;
  label: string;
}

interface DictForm {
  dictType: string;
  dictTypeName: string;
  moduleId: string; // '' = 全局
  remark: string;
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

    // 每次打开按 dict 初始化表单（编辑填充 / 新建清空）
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
            <ElForm labelWidth="90px">
              <ElFormItem label="字典类型" required>
                <ElInput v-model={form.dictType} placeholder="如 device_status" maxlength={50} disabled={isEdit()} />
              </ElFormItem>
              <ElFormItem label="字典名称" required>
                <ElInput v-model={form.dictTypeName} placeholder="如 设备状态" maxlength={50} />
              </ElFormItem>
              <ElFormItem label="所属模块">
                <ElSelect v-model={form.moduleId} placeholder="不选 = 全局字典" clearable style={{ width: '100%' }}>
                  {props.modules.map((m) => (
                    <ElOption key={m.id} label={m.name} value={m.id} />
                  ))}
                </ElSelect>
              </ElFormItem>
              <ElFormItem label="描述">
                <ElInput v-model={form.remark} placeholder="字典说明" maxlength={200} />
              </ElFormItem>
              <ElFormItem label="字典条目">
                <div style={{ width: '100%' }}>
                  {itemRows.value.length === 0 && (
                    <div
                      class={css({ color: 'var(--el-text-color-secondary)', marginBottom: '8px', fontSize: '13px' })}
                    >
                      暂无条目，点击下方「添加条目」
                    </div>
                  )}
                  {itemRows.value.map((r, i) => (
                    <div key={i} style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
                      <ElInput v-model={r.code} placeholder="值(code)" style={{ width: '35%' }} />
                      <ElInput v-model={r.label} placeholder="标签(label)" style={{ flex: 1 }} />
                      <ElButton icon={ArrowUp} disabled={i === 0} onClick={() => moveUp(i)} />
                      <ElButton
                        icon={ArrowDown}
                        disabled={i === itemRows.value.length - 1}
                        onClick={() => moveDown(i)}
                      />
                      <ElButton icon={Delete} onClick={() => removeRow(i)} />
                    </div>
                  ))}
                  <ElButton size="small" icon={Plus} onClick={addRow}>
                    添加条目
                  </ElButton>
                </div>
              </ElFormItem>
            </ElForm>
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
