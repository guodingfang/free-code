import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ArrowDown, ArrowUp, Delete } from '@element-plus/icons-vue';
import { STYLE_SET_MODE_LABELS, readStyleSetMode, sanitizeStyleSetTokens } from '@free-code/types';
import { Button } from '@free-code/ui';
import { cn } from '@/utils/cn';
import type { PageStyleSetRow } from '../constants';
import type { PageStyleSetsApi } from '../composables/usePageStyleSets';
import {
  priorityClass,
  rowActionsClass,
  rowClass,
  rowMainClass,
  rowMetaClass,
  rowMetaWarnClass,
  rowNameClass,
} from '../styles';

/** 样式集列表的一行：优先级、名称/模式与上下移、移除按钮 */
export default defineComponent({
  name: 'PageStyleSetRow',
  props: {
    api: { type: Object as PropType<PageStyleSetsApi>, required: true },
    row: { type: Object as PropType<PageStyleSetRow>, required: true },
    index: { type: Number, required: true },
  },
  setup(props) {
    return () => {
      const api = props.api;
      const row = props.row;
      const index = props.index;
      const styleSetMode = row.styleSet ? readStyleSetMode(row.styleSet.tokens) : 'both';
      return (
        <div class={rowClass}>
          <span class={priorityClass}>{index + 1}</span>
          <div class={rowMainClass}>
            <span class={rowNameClass} title={row.styleSet?.name || row.id}>
              {row.styleSet?.name || row.id}
            </span>
            {row.styleSet ? (
              <span class={cn(rowMetaClass, styleSetMode !== 'both' && rowMetaWarnClass)}>
                {STYLE_SET_MODE_LABELS[styleSetMode]} ·{' '}
                {Object.keys(sanitizeStyleSetTokens(row.styleSet.tokens)).length} 项
              </span>
            ) : (
              <span class={cn(rowMetaClass, rowMetaWarnClass)}>样式集已失效</span>
            )}
          </div>
          <span class={rowActionsClass}>
            <Button
              size="small"
              text
              icon={ArrowUp}
              disabled={api.mode.value !== 'custom' || index === 0}
              onClick={() => api.moveStyleSet(index, -1)}
            />
            <Button
              size="small"
              text
              icon={ArrowDown}
              disabled={api.mode.value !== 'custom' || index === api.currentIds.value.length - 1}
              onClick={() => api.moveStyleSet(index, 1)}
            />
            <Button
              size="small"
              text
              type="danger"
              icon={Delete}
              disabled={api.mode.value !== 'custom'}
              onClick={() => api.removeStyleSet(row.id)}
            />
          </span>
        </div>
      );
    };
  },
});
