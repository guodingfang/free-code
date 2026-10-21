import { computed, defineComponent, reactive, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { ElCheckbox, ElInput, ElMessage, ElOption, ElSelect } from 'element-plus';
import type { CheckboxValueType } from 'element-plus';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import { Button, Dialog } from '@free-code/ui';
import { FormList } from '@free-code/ui/Form';
import type { FormSchemaItem } from '@free-code/ui/Form';
import type { ApiTransform } from '@free-code/types';
import { confirmDelete } from '@/utils/confirm';

const TYPES: { value: ApiTransform['type']; label: string }[] = [
  { value: 'rename', label: '重命名字段' },
  { value: 'setValue', label: '修改字段值' },
  { value: 'mapTo', label: '字段投影（保留指定字段）' },
  { value: 'toDict', label: '数组转键值字典' },
];

/** 内置预设：点击后自动切换到对应规则类型并预填参数；「不使用预设」为默认值，回退到打开时的初始表单 */
const PRESETS: { value: string; label: string }[] = [
  { value: 'custom', label: '不使用预设' },
  { value: 'dropdown', label: '下拉选项 value/label' },
  { value: 'pickFields', label: '只保留指定字段' },
];

/** 字段投影映射行（目标字段 ← 源字段） */
interface MappingRow {
  target: string;
  source: string;
}

/** 弹窗表单的完整字段状态（含字段投影映射行） */
interface FormState {
  type: 'rename' | 'setValue' | 'mapTo' | 'toDict';
  path: string;
  from: string;
  to: string;
  field: string;
  value: string;
  keyField: string;
  valueField: string;
  mapping: MappingRow[];
}

const mappingRow = css({
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  marginBottom: '8px',
});

const arrow = css({ color: '#909399', fontSize: '12px', flexShrink: 0 });

const addMappingBtn = css({
  marginTop: '2px',
});
/** 多选态行：整行可点击勾选 */
const checkRow = css({ cursor: 'pointer' });
/** 映射操作行（添加映射 / 删除选中 / 取消） */
const opRow = css({ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '2px' });
/** 多选工具栏（全选 / 已选 N / 多选入口） */
const mappingToolbar = css({ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px', height: '32px' });

/**
 * 转换规则新增/编辑弹框：单个规则的 type + 参数编辑。
 * - modelValue 控制显隐；rule 为 null 时是「新增」（默认 rename），否则「编辑」
 * - 顶部提供「从预设开始」快捷填充（下拉选项 value/label、只保留指定字段）
 * - 表单由 FormList（schema 随 type 动态变化）+ Dialog 封装；
 *   预设下拉与 mapTo 映射表通过具名插槽（__preset / mapping）覆盖默认控件渲染
 * - 保存通过 saved 事件回传父组件（由父组件写回 config.api.transforms）
 */
export default defineComponent({
  name: 'TransformRuleDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    rule: { type: Object as PropType<ApiTransform | null>, default: null },
  },
  emits: ['update:modelValue', 'saved'],
  setup(props, { emit }) {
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

    const title = computed(() => (props.rule ? '编辑转换规则' : '添加转换规则'));

    // 打开时初始化本地草稿（rule 为 null 时得到空表单，取消不落库）
    watch(
      () => props.modelValue,
      (visible) => {
        if (!visible) return;
        const rule = props.rule;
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
      },
    );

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
    const multiMode = ref(false);
    const checked = reactive<Record<number, boolean>>({});

    const clearChecked = () => {
      Object.keys(checked).forEach((key) => delete checked[Number(key)]);
    };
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
    const isAllChecked = () => form.mapping.length > 0 && form.mapping.every((_, index) => !!checked[index]);
    const toggleAll = (value: boolean) => {
      form.mapping.forEach((_, index) => (checked[index] = value));
    };
    /** 批量删除勾选映射（带二次确认），删除后退出多选 */
    const removeSelectedMapping = async () => {
      const count = selectedCount();
      if (!count) return;
      const ok = await confirmDelete(`确定删除选中的 ${count} 条字段映射吗？删除后不可恢复。`);
      if (!ok) return;
      form.mapping = form.mapping.filter((_, index) => !checked[index]);
      cancelMulti();
    };

    /** 选择预设后回显选中值；「不使用预设」恢复初始表单，其余预填对应参数 */
    let applyingPreset = false;
    const applyPreset = (value: string) => {
      preset.value = value;
      if (!value) return;
      applyingPreset = true;
      cancelMulti(); // 应用预设时退出字段映射多选态，避免勾选态错位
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

    const renderPreset = () => (
      <ElSelect
        modelValue={preset.value}
        onUpdate:modelValue={applyPreset}
        placeholder="选择预设快速填充"
        style={{ width: '100%' }}
      >
        {PRESETS.map((presetOption) => (
          <ElOption key={presetOption.value} label={presetOption.label} value={presetOption.value} />
        ))}
      </ElSelect>
    );

    const renderMapping = () => (
      <div style={{ width: '100%' }}>
        {form.mapping.length > 0 ? (
          multiMode.value ? (
            <div class={mappingToolbar}>
              <ElCheckbox
                modelValue={isAllChecked()}
                indeterminate={selectedCount() > 0 && !isAllChecked()}
                onUpdate:modelValue={(value: CheckboxValueType) => toggleAll(value === true)}
              >
                全选
              </ElCheckbox>
              <span style={{ fontSize: '12px', color: '#909399' }}>已选 {selectedCount()}</span>

              <div class={css({ marginLeft: 'auto' })}>
                <Button type="danger" plain disabled={selectedCount() === 0} onClick={removeSelectedMapping}>
                  删除选中
                </Button>
                <Button onClick={cancelMulti}>取消</Button>
              </div>
            </div>
          ) : (
            <Button size="small" text type="primary" class={mappingToolbar} onClick={toggleMulti}>
              多选
            </Button>
          )
        ) : null}
        {form.mapping.map((row, rowIndex) => (
          <div
            key={rowIndex}
            class={multiMode.value ? `${mappingRow} ${checkRow}` : mappingRow}
            onClick={multiMode.value ? () => toggleCheck(rowIndex) : undefined}
          >
            {multiMode.value ? (
              // pointer-events:none 让点击穿透到行（行 onClick 负责勾选），避免 checkbox 自带事件与行事件双触发
              <ElCheckbox modelValue={isChecked(rowIndex)} style={{ pointerEvents: 'none' }} />
            ) : null}
            <ElInput
              modelValue={row.target}
              onUpdate:modelValue={(value: string) => (row.target = value)}
              placeholder="目标字段"
              disabled={multiMode.value}
              style={{ width: '110px', flexShrink: 0 }}
            />
            <span class={arrow}>←</span>
            <ElInput
              modelValue={row.source}
              onUpdate:modelValue={(value: string) => (row.source = value)}
              placeholder="源字段（如 id、item.name）"
              disabled={multiMode.value}
              style={{ flex: 1, minWidth: 0 }}
            />
          </div>
        ))}
        <div class={opRow}>
          <Button class={addMappingBtn} onClick={() => form.mapping.push({ target: '', source: '' })}>
            + 添加映射
          </Button>
        </div>
      </div>
    );

    const handleClose = () => emit('update:modelValue', false);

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
      emit('saved', rule);
      handleClose();
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
        title={title.value}
        width="480px"
        align-center
        v-slots={{
          footer: () => (
            <div class={css(cs.flex, cs.jc_fe, cs.gap_x2)}>
              <Button onClick={handleClose}>取消</Button>
              <Button type="primary" onClick={handleSave}>
                保存
              </Button>
            </div>
          ),
        }}
      >
        <FormList
          ref={formRef}
          modelValue={form}
          schema={schema.value}
          v-slots={{
            __preset: () => renderPreset(),
            mapping: () => renderMapping(),
          }}
        />
      </Dialog>
    );
  },
});
