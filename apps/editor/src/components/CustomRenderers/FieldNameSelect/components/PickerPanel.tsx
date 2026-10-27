import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElInput, ElTreeSelect } from 'element-plus';
import type { SchemaType } from '@free-code/types';
import type { FieldNameSelectApi } from '../composables/useFieldNameSelect';
import { TYPE_LABEL } from '../model/tree';
import type { VariableTreeNode } from '../model/tree';
import { treeNodeClass, treeNodeLabelClass, treeTypeClass } from '../styles';

/** 变量树下拉（可选字面量输入框）：变量为根、对象字段逐层展开，父节点也可选 */
export default defineComponent({
  name: 'FieldNameSelectPicker',
  props: {
    api: { type: Object as PropType<FieldNameSelectApi>, required: true },
    item: { type: Object as PropType<SchemaType>, required: true },
  },
  setup(props) {
    return () => {
      const api = props.api;
      return (
        <div style={{ display: 'flex', gap: '6px', width: '100%' }}>
          <ElTreeSelect
            ref={api.treeSelectRef}
            {...{ modelValue: api.pickedValue.value, 'onUpdate:modelValue': api.onSelect }}
            data={api.treeData.value}
            node-key="value"
            props={{ label: 'label', children: 'children' }}
            // 全部节点渲染：选中值对应的节点在缓存里，回显标签不依赖展开状态
            render-after-expand={false}
            default-expand-all
            // 允许选父节点（变量本身）：EP 单选树默认只让叶子可选中，父节点点击只是展开。
            // checkStrictly 打开后任意层级都能选中；展开改由节点前的箭头负责。
            checkStrictly
            // 多选：带勾选框；勾选父节点不会顺带勾子节点（checkStrictly），标签折叠成「已选 N 项」
            multiple={api.multiple.value}
            show-checkbox={api.multiple.value}
            check-on-click-node={api.multiple.value}
            collapse-tags={api.multiple.value}
            collapse-tags-tooltip={api.multiple.value}
            placeholder={api.placeholder.value}
            no-data-text="暂无页面变量"
            filterable
            allow-create={api.allowCreate.value}
            clearable
            style={api.selectStyle.value}
            v-slots={{
              // 行内只显示字段名（层级由缩进表达），根节点补一个变量类型提示；
              // label 仍是完整路径，过滤与选中回显不受影响。
              default: ({ data }: { data: VariableTreeNode }) => (
                <span class={treeNodeClass} data-variable-path={data.value}>
                  <span class={treeNodeLabelClass}>{data.path[data.path.length - 1]}</span>
                  {data.type ? <span class={treeTypeClass}>{TYPE_LABEL[data.type] || data.type}</span> : null}
                </span>
              ),
            }}
          />
          {api.showLiteral.value ? (
            <ElInput
              modelValue={api.currentText.value}
              onUpdate:modelValue={(value: string) => api.writeValue(value ?? '')}
              placeholder={props.item.props?.literalPlaceholder}
              style={{ flex: 1, minWidth: 0 }}
            />
          ) : null}
        </div>
      );
    };
  },
});
