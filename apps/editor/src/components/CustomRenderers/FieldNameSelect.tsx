import { computed, defineComponent } from 'vue';
import { ElFormItem, ElOption, ElSelect } from 'element-plus';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import { usePageStore } from '@free-code/store';
import { setValue } from '@/utils/nestedModel';

const FormItemStyle = css(cs.pl_x4, cs.pr_x4, cs.mb_x2);

/**
 * 右侧面板「字段」自定义控件：以下拉选择页面变量名作为 formItem.name，
 * 支持手动输入新值（会自动写入页面变量）。
 */
export default defineComponent({
  name: 'FieldNameSelect',
  props: {
    formData: {
      type: Object,
      default: () => ({}),
    },
  },
  setup(props) {
    const pageStore = usePageStore();

    const options = computed(() =>
      (pageStore.variables || []).map((variable) => ({ label: variable.name, value: variable.name })),
    );

    const onUpdate = (value: any) => {
      // 手动新建的字段名 → 自动写入页面变量（type 默认 string，可在变量面板调整）
      if (value && !(pageStore.variables || []).some((variable) => variable.name === value)) {
        pageStore.upsertVariable({ name: value, type: 'string', defaultValue: '', description: '' });
      }
      // 就地写入 config.props.formItem.name，走响应式（与 PropsConfig 内置控件一致），保证下拉值即时更新
      setValue(props.formData, ['formItem', 'name'], value ?? '');
    };

    return () => (
      <ElFormItem class={FormItemStyle} label="字段">
        <ElSelect
          modelValue={props.formData?.formItem?.name ?? ''}
          onUpdate:modelValue={onUpdate}
          placeholder="选择或输入字段名（自动创建变量）"
          filterable
          allow-create
          clearable
          default-first-option
        >
          {options.value.map((option) => (
            <ElOption key={option.value} label={option.label} value={option.value} />
          ))}
        </ElSelect>
      </ElFormItem>
    );
  },
});
