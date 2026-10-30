import { defineComponent, type PropType } from 'vue';
import { ElTooltip } from 'element-plus';
import { Pencil, Plus, Trash2 } from '@free-code/icons';
import { DragHandle, SortableRow } from '@/components/SortableRow';
import { Title, addButtonClass, dangerIconButtonClass, hintClass, iconButtonClass, mutedHintClass } from '../../common';
import type { ApiBindingApi } from '../composables/useApiBinding';
import type { ApiTransformsApi } from '../composables/useTransforms';
import { ruleIndexClass, ruleRowClass, ruleSummaryClass, stackClass } from '../styles';

/** 数据处理（仅 API）：可拖拽排序的转换规则列表 */
export default defineComponent({
  name: 'ApiConfigTransformRuleList',
  props: {
    binding: { type: Object as PropType<ApiBindingApi>, required: true },
    transforms: { type: Object as PropType<ApiTransformsApi>, required: true },
  },
  setup(props) {
    return () => {
      const binding = props.binding;
      const transforms = props.transforms;
      return (
        <>
          <Title label="数据处理" />
          <div class={stackClass}>
            {binding.transforms.value.length === 0 ? (
              <div class={mutedHintClass}>暂无转换规则，数据会原样传给组件。</div>
            ) : null}
            {binding.transforms.value.map((rule, index) => (
              <SortableRow
                type="API_TRANSFORM"
                key={index}
                index={index}
                draggable
                onReorder={(from: number, to: number) => transforms.reorderRule(from, to)}
              >
                {({ drag }: { drag: (element: any) => void }) => (
                  <div class={ruleRowClass}>
                    <DragHandle drag={drag} />
                    <span class={ruleIndexClass}>{index + 1}</span>
                    {/* ElTooltip 会把落点包成一层触发器，flex 撑满要挂在外层 */}
                    <ElTooltip
                      content={transforms.getRuleSummary(rule)}
                      effect="dark"
                      placement="top"
                      show-after={300}
                      style={{ flex: '1', minWidth: '0' }}
                    >
                      <span class={ruleSummaryClass} title={transforms.getRuleSummary(rule)}>
                        {transforms.getRuleSummary(rule)}
                      </span>
                    </ElTooltip>
                    <div class="flex items-center gap-0.5 shrink-0">
                      <ElTooltip content="编辑规则" placement="top">
                        <button
                          type="button"
                          class={iconButtonClass}
                          aria-label="编辑规则"
                          onClick={() => transforms.openEditRule(rule)}
                        >
                          <Pencil size={13} strokeWidth={1.9} />
                        </button>
                      </ElTooltip>
                      <ElTooltip content="删除规则" placement="top">
                        <button
                          type="button"
                          class={dangerIconButtonClass}
                          aria-label="删除规则"
                          onClick={() => transforms.removeRule(rule)}
                        >
                          <Trash2 size={13} strokeWidth={1.9} />
                        </button>
                      </ElTooltip>
                    </div>
                  </div>
                )}
              </SortableRow>
            ))}
            <button type="button" class={addButtonClass} onClick={transforms.openAddRule}>
              <Plus size={13} strokeWidth={2} />
              添加转换规则
            </button>
            <div class={hintClass}>
              按顺序执行，不改动原始数据源；嵌套数据的 children 会逐层套用同一规则；拖拽把手可调整顺序。
            </div>
          </div>
        </>
      );
    };
  },
});
