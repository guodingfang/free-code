import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElFormItem } from 'element-plus';
import type { SchemaType } from '@free-code/types';
import PickerPanel from './components/PickerPanel';
import { useFieldNameSelect } from './composables/useFieldNameSelect';
import { FormItemStyle } from './styles';

/**
 * 属性面板「变量选择」控件（rendererName: 'FieldNameSelect'），写入 `item.name`，形式由 props 定：
 * name（默认，变量名 / 路径，allowCreate 自动建变量）、expression（`{{ vars.xxx }}` 求值式）、
 * allowLiteral（可手填字面量）、multiple（路径数组）。
 * 下拉是树（变量为根、对象字段逐层展开，checkStrictly），输入框按完整路径工作。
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
