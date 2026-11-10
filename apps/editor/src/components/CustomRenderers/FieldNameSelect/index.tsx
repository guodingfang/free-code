import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElFormItem } from 'element-plus';
import type { SchemaType } from '@free-code/types';
import PickerPanel from './components/PickerPanel';
import { useFieldNameSelect } from './composables/useFieldNameSelect';
import { FormItemStyle } from './styles';

/**
 * 变量选择控件；形式由 props 定：name / expression / allowLiteral / multiple，下拉是变量树。
 */
export default defineComponent({
  name: 'FieldNameSelect',
  props: {
    formData: {
      type: Object,
      default: () => ({}),
    },
    item: {
      type: Object as PropType<SchemaType>,
      required: true,
    },
    /** 去掉 ElFormItem 外壳，供表格行/数组项等自定义渲染器内嵌使用 */
    inline: {
      type: Boolean,
      default: false,
    },
  },
  setup(props) {
    const api = useFieldNameSelect(props);

    return () => {
      const control = <PickerPanel api={api} item={props.item} />;
      if (props.inline) return control;
      return (
        <ElFormItem class={FormItemStyle} label={props.item.label || '字段'}>
          {control}
        </ElFormItem>
      );
    };
  },
});
