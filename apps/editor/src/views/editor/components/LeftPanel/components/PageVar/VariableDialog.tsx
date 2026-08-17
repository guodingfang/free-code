import { computed, defineComponent, reactive, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { ElButton, ElDialog, ElInput, ElOption, ElSelect } from 'element-plus';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import { usePageStore } from '@free-code/store';
import type { PageVariable } from '@free-code/types';

const VAR_TYPES = [
  { value: 'string', label: '字符串 string' },
  { value: 'number', label: '数字 number' },
  { value: 'boolean', label: '布尔 boolean' },
  { value: 'object', label: '对象 object' },
];

const createEmpty = (): PageVariable => ({ name: '', defaultValue: '', type: 'string', remark: '' });

/** 按类型把 defaultValue 文本转换为对应 JS 值 */
const coerceDefault = (raw: string, type: string): any => {
  if (raw.trim() === '') return type === 'string' ? '' : undefined;
  switch (type) {
    case 'number':
      return Number(raw);
    case 'boolean':
      return raw === 'true' || raw === '1';
    case 'object':
      try {
        return JSON.parse(raw);
      } catch {
        return raw;
      }
    default:
      return raw;
  }
};

/**
 * 页面变量新增/编辑弹框。
 * - modelValue 控制显隐；data 为 null 时是「新增」，否则是「编辑」
 * - 保存逻辑（类型转换 / 重命名 / upsertVariable）内聚在组件内
 */
export default defineComponent({
  name: 'VariableDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    data: { type: Object as PropType<PageVariable | null>, default: null },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const pageStore = usePageStore();
    const draft = reactive<PageVariable>(createEmpty());
    const editingName = ref<string | null>(null); // 正在编辑的原变量名（新建为 null）

    const title = computed(() => (editingName.value ? '编辑变量' : '新增变量'));

    const init = () => {
      if (props.data) {
        Object.assign(draft, {
          name: props.data.name,
          defaultValue:
            typeof props.data.defaultValue === 'object' ? JSON.stringify(props.data.defaultValue) : String(props.data.defaultValue ?? ''),
          type: props.data.type || 'string',
          remark: props.data.remark || '',
        });
        editingName.value = props.data.name;
      } else {
        Object.assign(draft, createEmpty());
        editingName.value = null;
      }
    };

    // 打开时初始化草稿
    watch(
      () => props.modelValue,
      (visible) => {
        if (visible) init();
      },
    );

    const close = () => emit('update:modelValue', false);

    const save = () => {
      if (!draft.name.trim()) return;
      const variable: PageVariable = {
        name: draft.name.trim(),
        defaultValue: coerceDefault(String(draft.defaultValue ?? ''), draft.type),
        type: draft.type,
        remark: draft.remark || '',
      };
      // 重命名：先移除旧名，再写入新名
      if (editingName.value && editingName.value !== variable.name) pageStore.removeVariable(editingName.value);
      pageStore.upsertVariable(variable);
      close();
    };

    return () => (
      <ElDialog
        modelValue={props.modelValue}
        onUpdate:modelValue={(v: boolean) => emit('update:modelValue', v)}
        title={title.value}
        width="460px"
        align-center
      >
        <div class={css(cs.flex, cs.fd_c, cs.gap_x3)}>
          <ElInput v-model={draft.name} placeholder="变量名（如 keyword）" />
          <ElSelect v-model={draft.type} style={{ width: '100%' }}>
            {VAR_TYPES.map((t) => (
              <ElOption key={t.value} label={t.label} value={t.value} />
            ))}
          </ElSelect>
          <ElInput v-model={draft.defaultValue} placeholder="默认值（number/boolean/object 会自动转换）" />
          <ElInput v-model={draft.remark} placeholder="备注（可选）" />
          <div class={css(cs.flex, cs.jc_fe, cs.gap_x2, cs.mt_x1)}>
            <ElButton size="small" onClick={close}>
              取消
            </ElButton>
            <ElButton size="small" type="primary" onClick={save}>
              保存
            </ElButton>
          </div>
        </div>
      </ElDialog>
    );
  },
});
