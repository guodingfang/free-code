import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { Button } from '@free-code/ui';
import { ElOption, ElSelect, ElTag, ElTooltip } from 'element-plus';
import ArrowDown from '~icons/lucide/chevron-down';
import ArrowUp from '~icons/lucide/chevron-up';
import Delete from '~icons/lucide/trash-2';
import Plus from '~icons/lucide/plus';
import type { StyleSet } from '@free-code/types';
import { readStyleSetMode, sanitizeStyleSetTokens, STYLE_SET_MODE_LABELS } from '@free-code/types';
import { cn } from '@/utils/cn';
import EmptyState from '@/components/EmptyState';
import {
  codeChipClass,
  formBodyClass,
  styleSetActionsClass,
  styleSetDescClass,
  styleSetMainClass,
  styleSetMetaClass,
  styleSetNameClass,
  styleSetPlaceholderClass,
  styleSetPriorityClass,
  styleSetRowClass,
  styleSetSelectClass,
  styleSetTitleRowClass,
  styleSetToolbarClass,
} from '../../styles';

export interface LinkedStyleSet {
  id: string;
  styleSet?: StyleSet;
}

/** 关联样式分区：按顺序叠加，越靠后优先级越高 */
export default defineComponent({
  name: 'ModuleStyleSetsPanel',
  props: {
    styleSets: { type: Array as PropType<StyleSet[]>, required: true },
    styleSetLoading: { type: Boolean, default: false },
    linkedStyleSets: { type: Array as PropType<LinkedStyleSet[]>, required: true },
    availableStyleSets: { type: Array as PropType<StyleSet[]>, required: true },
    pendingStyleSetId: { type: String, default: '' },
    onUpdatePendingStyleSetId: { type: Function as PropType<(value: string) => void>, required: true },
    onAdd: { type: Function as PropType<() => void>, required: true },
    onRemove: { type: Function as PropType<(styleSetId: string) => void>, required: true },
    onMove: { type: Function as PropType<(index: number, offset: number) => void>, required: true },
  },
  setup(props) {
    return () => (
      <div class={formBodyClass}>
        <div class="max-w-190">
          {props.linkedStyleSets.length > 0 ? (
            <div class="flex flex-col gap-2">
              {props.linkedStyleSets.map((link, index) => (
                <div key={link.id} class={styleSetRowClass}>
                  <span class={styleSetPriorityClass}>{index + 1}</span>
                  <div class={styleSetMainClass}>
                    <div class={styleSetTitleRowClass}>
                      <span class={styleSetNameClass}>{link.styleSet?.name || link.id}</span>
                      {link.styleSet && <span class={cn(codeChipClass, 'shrink-0')}>{link.styleSet.code}</span>}
                      {link.styleSet ? (
                        <ElTag
                          size="small"
                          class="shrink-0"
                          type={readStyleSetMode(link.styleSet.tokens) === 'both' ? 'info' : 'warning'}
                        >
                          {STYLE_SET_MODE_LABELS[readStyleSetMode(link.styleSet.tokens)]}
                        </ElTag>
                      ) : (
                        <ElTag size="small" type="danger" class="shrink-0">
                          已失效
                        </ElTag>
                      )}
                    </div>
                    <div class={styleSetMetaClass}>
                      {link.styleSet ? (
                        <>
                          <span class="shrink-0">
                            {Object.keys(sanitizeStyleSetTokens(link.styleSet.tokens)).length} 项
                          </span>
                          <span class="shrink-0 text-foreground-disabled">·</span>
                          <span class={styleSetDescClass}>{link.styleSet.description || '—'}</span>
                        </>
                      ) : (
                        <span>样式集不存在，请移除</span>
                      )}
                    </div>
                  </div>
                  <div class={styleSetActionsClass}>
                    <ElTooltip content="上移（降低优先级）" placement="top">
                      <Button
                        size="small"
                        text
                        icon={ArrowUp}
                        disabled={index === 0}
                        onClick={() => props.onMove(index, -1)}
                      />
                    </ElTooltip>
                    <ElTooltip content="下移（提高优先级）" placement="top">
                      <Button
                        size="small"
                        text
                        icon={ArrowDown}
                        disabled={index === props.linkedStyleSets.length - 1}
                        onClick={() => props.onMove(index, 1)}
                      />
                    </ElTooltip>
                    <ElTooltip content="移除" placement="top">
                      <Button size="small" text type="danger" icon={Delete} onClick={() => props.onRemove(link.id)} />
                    </ElTooltip>
                  </div>
                </div>
              ))}
            </div>
          ) : props.styleSets.length > 0 ? (
            <div class={styleSetPlaceholderClass}>还没有关联样式集，从下方选择后点击「添加」</div>
          ) : null}
          {props.styleSets.length === 0 && !props.styleSetLoading && (
            <EmptyState description="暂无样式集" hint="请先在「样式集管理」中创建" />
          )}
          {props.styleSets.length > 0 && (
            <div class={styleSetToolbarClass}>
              <ElSelect
                v-model={props.pendingStyleSetId}
                placeholder={props.availableStyleSets.length ? '选择要关联的样式集' : '全部样式集已关联'}
                clearable
                disabled={props.availableStyleSets.length === 0}
                class={styleSetSelectClass}
                onUpdate:modelValue={(value: string) => props.onUpdatePendingStyleSetId(value)}
              >
                {props.availableStyleSets.map((styleSet) => (
                  <ElOption key={styleSet.id} label={`${styleSet.name}（${styleSet.code}）`} value={styleSet.id} />
                ))}
              </ElSelect>
              <Button type="primary" plain icon={Plus} disabled={!props.pendingStyleSetId} onClick={props.onAdd}>
                添加
              </Button>
              <span class="text-xs text-foreground-secondary">
                {props.availableStyleSets.length ? '新添加的样式集排在末尾，优先级更高' : '已关联全部可用样式集'}
              </span>
            </div>
          )}
        </div>
      </div>
    );
  },
});
