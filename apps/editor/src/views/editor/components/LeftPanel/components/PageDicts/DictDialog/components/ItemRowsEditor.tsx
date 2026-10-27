import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElInput } from 'element-plus';
import { ArrowDown, ArrowUp, Delete, Plus } from '@element-plus/icons-vue';
import { Button } from '@free-code/ui';
import type { DictDraftApi } from '../composables/useDictDraft';
import {
  itemActionsClass,
  itemIndexClass,
  itemInputClass,
  itemRowClass,
  itemsBoxClass,
  itemsEmptyClass,
  itemsHeaderClass,
  itemsMetaClass,
  itemsSectionClass,
  itemsSpacerClass,
  itemsTitleClass,
} from '../styles';

/** 字典条目编辑区：逐行编辑 code / label，支持增删与上下移动 */
export default defineComponent({
  name: 'DictItemRowsEditor',
  props: {
    api: { type: Object as PropType<DictDraftApi>, required: true },
    readonly: { type: Boolean, default: false },
  },
  setup(props) {
    return () => {
      const { itemRows, loadingItems } = props.api;

      return (
        <div class={itemsSectionClass}>
          <div class={itemsHeaderClass}>
            <span class={itemsTitleClass}>字典条目</span>
            <span class={itemsMetaClass}>{itemRows.value.length} 项</span>
            <span class={itemsSpacerClass} />
            {props.readonly ? null : (
              <Button size="small" type="primary" plain icon={Plus} onClick={props.api.addRow}>
                添加条目
              </Button>
            )}
          </div>
          <div class={itemsBoxClass}>
            {itemRows.value.length === 0 ? (
              <div class={itemsEmptyClass}>
                {loadingItems.value
                  ? '加载条目中…'
                  : props.readonly
                    ? '该字典暂无条目'
                    : '暂无条目，点击右上角「添加条目」'}
              </div>
            ) : (
              itemRows.value.map((row, index) => (
                <div key={index} class={itemRowClass}>
                  <span class={itemIndexClass}>{index + 1}</span>
                  <ElInput
                    v-model={row.code}
                    class={itemInputClass}
                    placeholder="值 code，如 online"
                    maxlength={50}
                    disabled={props.readonly}
                  />
                  <ElInput
                    v-model={row.label}
                    class={itemInputClass}
                    placeholder="标签 label，如 在线"
                    maxlength={50}
                    disabled={props.readonly}
                  />
                  {props.readonly ? null : (
                    <div class={itemActionsClass}>
                      <Button link icon={ArrowUp} disabled={index === 0} onClick={() => props.api.moveUp(index)} />
                      <Button
                        link
                        icon={ArrowDown}
                        disabled={index === itemRows.value.length - 1}
                        onClick={() => props.api.moveDown(index)}
                      />
                      <Button link type="danger" icon={Delete} onClick={() => props.api.removeRow(index)} />
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      );
    };
  },
});
