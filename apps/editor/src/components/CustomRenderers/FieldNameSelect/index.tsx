import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElFormItem } from 'element-plus';
import type { SchemaType } from '@free-code/types';
import PickerPanel from './components/PickerPanel';
import { useFieldNameSelect } from './composables/useFieldNameSelect';
import { FormItemStyle } from './styles';

/**
 * 属性面板「变量选择」统一控件（`rendererName: 'FieldNameSelect'`）。
 *
 * 写入路径取 `item.name`（通常就是当前属性名），写入形式由 `item.props` 决定：
 * - name 模式（默认）：值存变量名或对象属性路径，供表单项 `formItem.name` 使用；allowCreate 时新名字自动建页面变量
 * - expression 模式（`valueMode: 'expression'`）：值存 `{{ vars.xxx }}` 引用表达式，
 *   供普通组件属性在运行时经 `resolveConfig` 求值；对象变量会展开到属性级（如 `{{ vars.searchParams.size }}`）
 * - `allowLiteral: true`：变量下拉右侧再给一个字面量输入框（如分页的条数，既可选变量也可填数字）
 * - `multiple: true`：多选（带勾选框），值存完整路径数组，供「一次重置多个变量/属性」这类场景
 *
 * 下拉是树结构：变量为根、对象字段逐层展开，父节点也可直接选中（checkStrictly）；
 * 输入框与过滤仍按完整路径工作，所以选中后显示的是 `searchParams.size` 这样无歧义的值。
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
