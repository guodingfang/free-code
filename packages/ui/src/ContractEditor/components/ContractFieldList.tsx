import { defineComponent, type PropType } from 'vue';
import { ElIcon } from 'element-plus';
import { Plus } from '@element-plus/icons-vue';
import type { ContractField } from '@free-code/types';
import type { ContractDraftApi } from '../types';
import { addRowClass } from '../styles';
import ContractFieldRow from './ContractFieldRow';

/** 字段树的一层：逐行渲染 + 底部「添加字段」；嵌套层通过 renderList 递归 */
export default defineComponent({
  name: 'ContractFieldList',
  props: {
    list: { type: Array as PropType<ContractField[]>, required: true },
    prefix: { type: String, default: '' },
    readonly: { type: Boolean, default: false },
    draft: { type: Object as PropType<ContractDraftApi>, required: true },
  },
  setup(props) {
    const renderList = (list: ContractField[], prefix: string) => (
      <div>
        {list.map((field, index) => (
          <ContractFieldRow
            key={`${prefix}/${index}`}
            field={field}
            index={index}
            list={list}
            rowKey={`${prefix}/${index}`}
            readonly={props.readonly}
            draft={props.draft}
            renderList={renderList}
          />
        ))}
        {!props.readonly ? (
          <button type="button" class={addRowClass} onClick={() => props.draft.addChild(list)}>
            <ElIcon size={12}>
              <Plus />
            </ElIcon>
            <span>添加字段</span>
          </button>
        ) : null}
      </div>
    );

    return () => renderList(props.list, props.prefix);
  },
});
