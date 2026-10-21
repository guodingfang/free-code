import { defineComponent, reactive, ref, watch } from 'vue';
import { ElButton, ElInput, ElMessage, ElOption, ElSelect } from 'element-plus';
import { ArrowDown, ArrowUp, Delete, Plus } from '@element-plus/icons-vue';
import { css } from '@emotion/css';
import type { DictEntry, DictItem, ModuleItem } from '@free-code/types';
import { createDictApi, updateDictApi } from '@/api';
import { Dialog } from '@free-code/ui';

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

const basicGridClass = css({
  display: 'grid',
  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  gap: '12px 16px',
  paddingBottom: '14px',
  borderBottom: '1px solid var(--el-border-color-lighter)',
  '@media (max-width: 640px)': {
    gridTemplateColumns: '1fr',
  },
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
  transition: 'border-color 0.15s',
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
        itemRows.value = dict?.items?.length ? dict.items.map((item) => ({ code: item.code, label: item.label })) : [];
      },
    );

    const isEdit = () => !!props.dict;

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
              <div class={basicGridClass}>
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
                  <ElSelect v-model={form.moduleId} placeholder="不选 = 全局字典" clearable>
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

              <div class={itemsSectionClass}>
                <div class={itemsHeaderClass}>
                  <span class={itemsTitleClass}>字典条目</span>
                  <span class={itemsMetaClass}>{itemRows.value.length} 项</span>
                  <span class={itemsSpacerClass} />
                  <ElButton size="small" type="primary" plain icon={Plus} onClick={addRow}>
                    添加条目
                  </ElButton>
                </div>
                <div class={itemsBoxClass}>
                  {itemRows.value.length === 0 ? (
                    <div class={itemsEmptyClass}>暂无条目，点击右上角「添加条目」</div>
                  ) : (
                    itemRows.value.map((row, index) => (
                      <div key={index} class={itemRowClass}>
                        <span class={itemIndexClass}>{index + 1}</span>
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
                      </div>
                    ))
                  )}
                </div>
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
