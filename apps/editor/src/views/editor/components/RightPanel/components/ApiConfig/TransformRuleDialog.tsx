import { computed, defineComponent, reactive, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { ElButton, ElInput, ElMessage, ElOption, ElSelect } from 'element-plus';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import { Dialog } from '@free-code/ui';
import { FormList } from '@free-code/ui/Form';
import type { FormSchemaItem } from '@free-code/ui/Form';
import type { ApiTransform } from '@free-code/types';

const TYPES: { value: ApiTransform['type']; label: string }[] = [
  { value: 'rename', label: '重命名字段' },
  { value: 'setValue', label: '修改字段值' },
  { value: 'mapTo', label: '字段投影（保留指定字段）' },
  { value: 'toDict', label: '数组转键值字典' },
];

/** 内置预设：点击后自动切换到对应规则类型并预填参数；「自定义」为默认值，回退到打开时的初始表单 */
const PRESETS: { value: string; label: string }[] = [
  { value: 'custom', label: '自定义' },
  { value: 'dropdown', label: '下拉选项 value/label' },
  { value: 'pickFields', label: '只保留指定字段' },
  { value: 'toDict', label: '数组→键值字典' },
];

/** 字段投影映射行（目标字段 ← 源字段） */
interface MappingRow {
  target: string;
  source: string;
}

/** 弹窗表单的完整字段状态（含字段投影映射行） */
interface FormState {
  type: 'rename' | 'setValue' | 'mapTo' | 'toDict';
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

/**
 * 转换规则新增/编辑弹框：单个规则的 type + 参数编辑。
 * - modelValue 控制显隐；rule 为 null 时是「新增」（默认 rename），否则「编辑」
 * - 顶部提供「从预设开始」快捷填充（下拉选项 value/label、只保留指定字段、数组→键值字典）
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
      from: '',
      to: '',
      field: '',
      value: '',
      keyField: '',
      valueField: '',
      mapping: [],
    });
    /** 打开弹窗时的初始表单快照，「自定义」预设回退到该状态 */
    let initialForm: FormState | undefined;

    const title = computed(() => (props.rule ? '编辑转换规则' : '添加转换规则'));

    // 打开时初始化本地草稿（rule 为 null 时得到空表单，取消不落库）
    watch(
      () => props.modelValue,
      (visible) => {
        if (!visible) return;
        const r = props.rule;
        if (r && r.type === 'rename') {
          form.type = 'rename';
          form.from = r.from;
          form.to = r.to;
        } else if (r && r.type === 'setValue') {
          form.type = 'setValue';
          form.field = r.field;
          form.value = r.value;
        } else if (r && r.type === 'mapTo') {
          form.type = 'mapTo';
          form.mapping = Object.entries(r.mapping).map(([target, source]) => ({ target, source }));
        } else if (r && r.type === 'toDict') {
          form.type = 'toDict';
          form.keyField = r.keyField;
          form.valueField = r.valueField || '';
        } else {
          form.type = 'rename';
          form.from = '';
          form.to = '';
          form.field = '';
          form.value = '';
          form.keyField = '';
          form.valueField = '';
          form.mapping = [];
        }
        // 快照打开时的初始状态，供「自定义」预设回退
        initialForm = {
          type: form.type,
          from: form.from,
          to: form.to,
          field: form.field,
          value: form.value,
          keyField: form.keyField,
          valueField: form.valueField,
          mapping: form.mapping.map((m) => ({ ...m })),
        };
        preset.value = 'custom';
      },
    );

    /** 将表单恢复到打开弹窗时的初始状态（「自定义」预设） */
    const resetForm = () => {
      if (!initialForm) return;
      form.type = initialForm.type;
      form.from = initialForm.from;
      form.to = initialForm.to;
      form.field = initialForm.field;
      form.value = initialForm.value;
      form.keyField = initialForm.keyField;
      form.valueField = initialForm.valueField;
      form.mapping = initialForm.mapping.map((m) => ({ ...m }));
    };

    /** 选择预设后回显选中值；「自定义」恢复初始表单，其余预填对应参数 */
    let applyingPreset = false;
    const applyPreset = (v: string) => {
      preset.value = v;
      if (!v) return;
      applyingPreset = true;
      if (v === 'custom') {
        resetForm();
      } else if (v === 'dropdown') {
        form.type = 'mapTo';
        form.mapping = [
          { target: 'value', source: '' },
          { target: 'label', source: '' },
        ];
      } else if (v === 'pickFields') {
        form.type = 'mapTo';
        form.mapping = [{ target: '', source: '' }];
      } else if (v === 'toDict') {
        form.type = 'toDict';
        form.keyField = '';
        form.valueField = '';
      }
      applyingPreset = false;
    };

    // 手动切换规则类型时回到「自定义」预设态，避免「预设下拉显示与表单实际类型不一致」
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
        {PRESETS.map((p) => (
          <ElOption key={p.value} label={p.label} value={p.value} />
        ))}
      </ElSelect>
    );

    const renderMapping = () => (
      <div style={{ width: '100%' }}>
        {form.mapping.map((row, idx) => (
          <div key={idx} class={mappingRow}>
            <ElInput
              modelValue={row.target}
              onUpdate:modelValue={(v: string) => (row.target = v)}
              placeholder="目标字段"
              size="small"
              style={{ width: '110px', flexShrink: 0 }}
            />
            <span class={arrow}>←</span>
            <ElInput
              modelValue={row.source}
              onUpdate:modelValue={(v: string) => (row.source = v)}
              placeholder="源字段（如 id、item.name）"
              size="small"
              style={{ flex: 1, minWidth: 0 }}
            />
            <ElButton text size="small" disabled={form.mapping.length <= 1} onClick={() => form.mapping.splice(idx, 1)}>
              删
            </ElButton>
          </div>
        ))}
        <ElButton size="small" class={addMappingBtn} onClick={() => form.mapping.push({ target: '', source: '' })}>
          + 添加映射
        </ElButton>
      </div>
    );

    const handleClose = () => emit('update:modelValue', false);

    const handleSave = async () => {
      try {
        await formRef.value?.validate();
      } catch {
        return;
      }
      let rule: ApiTransform;
      if (form.type === 'rename') {
        rule = { type: 'rename', from: form.from.trim(), to: form.to.trim() };
      } else if (form.type === 'setValue') {
        rule = { type: 'setValue', field: form.field.trim(), value: form.value };
      } else if (form.type === 'mapTo') {
        const entries = form.mapping
          .filter((m) => m.target.trim() && m.source.trim())
          .map((m) => [m.target.trim(), m.source.trim()] as [string, string]);
        if (!entries.length) {
          ElMessage.warning('请至少填写一条字段映射');
          return;
        }
        rule = { type: 'mapTo', mapping: Object.fromEntries(entries) };
      } else {
        if (!form.keyField.trim()) {
          ElMessage.warning('请填写键字段');
          return;
        }
        const valueField = form.valueField.trim();
        rule = valueField
          ? { type: 'toDict', keyField: form.keyField.trim(), valueField }
          : { type: 'toDict', keyField: form.keyField.trim() };
      }
      emit('saved', rule);
      handleClose();
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        onUpdate:modelValue={(v: boolean) => emit('update:modelValue', v)}
        title={title.value}
        width="480px"
        align-center
        v-slots={{
          footer: () => (
            <div class={css(cs.flex, cs.jc_fe, cs.gap_x2)}>
              <ElButton onClick={handleClose}>取消</ElButton>
              <ElButton type="primary" onClick={handleSave}>
                保存
              </ElButton>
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
