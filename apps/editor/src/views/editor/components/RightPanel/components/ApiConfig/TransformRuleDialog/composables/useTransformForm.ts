import { computed, reactive, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import type { FormSchemaItem } from '@free-code/ui/Form';
import type { ApiTransform } from '@free-code/types';
import { useMultiSelect } from '@/composables/useMultiSelect';
import { confirmDelete } from '@/utils/confirm';
import { PRESETS, TYPES } from '../constants';
import type { FormState, TransformFormApi } from '../types';

export interface TransformFormOptions {
  visible: () => boolean;
  rule: () => ApiTransform | null;
  onClose: () => void;
  onSaved: (rule: ApiTransform) => void;
}

/**
 * 转换规则表单：打开时初始化草稿、按类型生成 schema、预设填充、字段映射多选删除与保存。
 */
export function useTransformForm(options: TransformFormOptions): TransformFormApi {
  const formRef = ref<{ validate: () => Promise<any> }>();
  const preset = ref('custom');
  const form = reactive<FormState>({
    type: 'rename',
    path: '',
    from: '',
    to: '',
    field: '',
    value: '',
    keyField: '',
    valueField: '',
    mapping: [],
  });
  /** 打开弹窗时的初始表单快照，「不使用预设」预设回退到该状态 */
  let initialForm: FormState | undefined;

  const title = computed(() => (options.rule() ? '编辑转换规则' : '添加转换规则'));

  const fillFromRule = () => {
    const rule = options.rule();
    if (rule && rule.type === 'rename') {
      form.type = 'rename';
      form.path = rule.path || '';
      form.from = rule.from;
      form.to = rule.to;
    } else if (rule && rule.type === 'setValue') {
      form.type = 'setValue';
      form.path = rule.path || '';
      form.field = rule.field;
      form.value = rule.value;
    } else if (rule && rule.type === 'mapTo') {
      form.type = 'mapTo';
      form.path = rule.path || '';
      form.mapping = Object.entries(rule.mapping).map(([target, source]) => ({ target, source }));
    } else if (rule && rule.type === 'toDict') {
      form.type = 'toDict';
      form.path = rule.path || '';
      form.keyField = rule.keyField;
      form.valueField = rule.valueField || '';
    } else {
      form.type = 'rename';
      form.path = '';
      form.from = '';
      form.to = '';
      form.field = '';
      form.value = '';
      form.keyField = '';
      form.valueField = '';
      form.mapping = [];
    }
    // 快照打开时的初始状态，供「不使用预设」预设回退
    initialForm = {
      type: form.type,
      path: form.path,
      from: form.from,
      to: form.to,
      field: form.field,
      value: form.value,
      keyField: form.keyField,
      valueField: form.valueField,
      mapping: form.mapping.map((row) => ({ ...row })),
    };
    preset.value = 'custom';
  };

  // 打开时初始化本地草稿（rule 为 null 时得到空表单，取消不落库）
  watch(options.visible, (visible) => {
    if (!visible) return;
    fillFromRule();
  });

  /** 将表单恢复到打开弹窗时的初始状态（「不使用预设」预设） */
  const resetForm = () => {
    if (!initialForm) return;
    form.type = initialForm.type;
    form.path = initialForm.path;
    form.from = initialForm.from;
    form.to = initialForm.to;
    form.field = initialForm.field;
    form.value = initialForm.value;
    form.keyField = initialForm.keyField;
    form.valueField = initialForm.valueField;
    form.mapping = initialForm.mapping.map((row) => ({ ...row }));
  };

  // ===== 字段映射多选删除（与 PageVar/EventConfig 同模式：删除按钮不常驻，「多选」进入勾选态）=====
  const multi = useMultiSelect(() => form.mapping);

  const addMapping = () => form.mapping.push({ target: '', source: '' });

  /** 批量删除勾选映射（带二次确认），删除后退出多选 */
  const removeSelectedMapping = async () => {
    const count = multi.selectedCount();
    if (!count) return;
    const ok = await confirmDelete(`确定删除选中的 ${count} 条字段映射吗？删除后不可恢复。`);
    if (!ok) return;
    form.mapping = form.mapping.filter((_, index) => !multi.isChecked(index));
    multi.cancelMulti();
  };

  /** 选择预设后回显选中值；「不使用预设」恢复初始表单，其余预填对应参数 */
  let applyingPreset = false;
  const applyPreset = (value: string) => {
    preset.value = value;
    if (!value) return;
    applyingPreset = true;
    multi.cancelMulti(); // 应用预设时退出字段映射多选态，避免勾选态错位
    if (value === 'custom') {
      resetForm();
    } else if (value === 'dropdown') {
      form.type = 'mapTo';
      form.mapping = [
        { target: 'value', source: '' },
        { target: 'label', source: '' },
      ];
    } else if (value === 'pickFields') {
      form.type = 'mapTo';
      form.mapping = [{ target: '', source: '' }];
    }
    applyingPreset = false;
  };

  // 手动切换规则类型时回到「不使用预设」预设态，避免「预设下拉显示与表单实际类型不一致」
  watch(
    () => form.type,
    () => {
      if (!applyingPreset) preset.value = 'custom';
    },
    { flush: 'sync' },
  );

  const schema = computed<FormSchemaItem[]>(() => {
    const list: FormSchemaItem[] = [
      { value: '__preset', label: '从预设开始', type: 'select', options: PRESETS },
      { value: 'type', label: '规则类型', type: 'select', required: true, options: TYPES },
      {
        value: 'path',
        label: '操作路径',
        type: 'input',
        placeholder: '留空操作根数据，如 list 表示操作 data.list 子树',
      },
    ];
    if (form.type === 'rename') {
      list.push(
        { value: 'from', label: '原字段', type: 'input', required: true, placeholder: '如 a、a.b' },
        { value: 'to', label: '新字段', type: 'input', required: true, placeholder: '如 a1' },
      );
    } else if (form.type === 'setValue') {
      list.push(
        { value: 'field', label: '字段', type: 'input', required: true, placeholder: '如 a、a.b' },
        { value: 'value', label: '新值', type: 'input', placeholder: '常量或 {{ item.x }}、{{ vars.x }}' },
      );
    } else if (form.type === 'mapTo') {
      // 控件由具名插槽 mapping 覆盖渲染（目标字段 ← 源字段 逐行编辑）
      list.push({ value: 'mapping', label: '字段映射' });
    } else {
      list.push(
        { value: 'keyField', label: '键字段', type: 'input', required: true, placeholder: '用哪个字段做 key，如 id' },
        { value: 'valueField', label: '值字段', type: 'input', placeholder: '留空取整行；如 name' },
      );
    }
    return list;
  });

  const handleClose = () => options.onClose();

  const handleSave = async () => {
    try {
      await formRef.value?.validate();
    } catch {
      return;
    }
    const path = form.path.trim() || undefined;
    let rule: ApiTransform;
    if (form.type === 'rename') {
      rule = { type: 'rename', from: form.from.trim(), to: form.to.trim(), path };
    } else if (form.type === 'setValue') {
      rule = { type: 'setValue', field: form.field.trim(), value: form.value, path };
    } else if (form.type === 'mapTo') {
      const entries = form.mapping
        .filter((row) => row.target.trim() && row.source.trim())
        .map((row) => [row.target.trim(), row.source.trim()] as [string, string]);
      if (!entries.length) {
        ElMessage.warning('请至少填写一条字段映射');
        return;
      }
      rule = { type: 'mapTo', mapping: Object.fromEntries(entries), path };
    } else {
      if (!form.keyField.trim()) {
        ElMessage.warning('请填写键字段');
        return;
      }
      const valueField = form.valueField.trim();
      rule = valueField
        ? { type: 'toDict', keyField: form.keyField.trim(), valueField, path }
        : { type: 'toDict', keyField: form.keyField.trim(), path };
    }
    options.onSaved(rule);
    handleClose();
  };

  return {
    form,
    title,
    preset,
    schema,
    formRef,

    multiMode: multi.multiMode,
    isChecked: multi.isChecked,
    isAllChecked: multi.isAllChecked,
    selectedCount: multi.selectedCount,
    toggleAll: multi.toggleAll,
    toggleMulti: multi.toggleMulti,
    cancelMulti: multi.cancelMulti,
    toggleCheck: multi.toggleCheck,
    removeSelectedMapping,
    addMapping,

    applyPreset,
    handleClose,
    handleSave,
  };
}
