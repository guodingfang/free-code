import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElPopover } from 'element-plus';
import { History } from '@free-code/icons';
import { IconButton } from '@free-code/ui';
import { cn } from '@/utils/cn';
import {
  historyCurrentClass,
  historyDotActiveClass,
  historyDotClass,
  historyEmptyClass,
  historyItemActiveClass,
  historyItemClass,
  historyLabelClass,
  historyListClass,
} from '../styles';
import type { HistoryItem } from '../types';

/** 「操作历史」下拉：列出历次快照，点击跳转到任意一步 */
export default defineComponent({
  name: 'ToolBarHistoryDropdown',
  props: {
    visible: { type: Boolean, default: false },
    items: { type: Array as () => HistoryItem[], default: () => [] },
    onJump: { type: Function as PropType<(index: number) => void>, required: true },
    onUpdateVisible: { type: Function as PropType<(value: boolean) => void>, required: true },
  },
  setup(props) {
    const renderContent = () => (
      <div class={historyListClass}>
        {props.items.length === 0 ? (
          <div class={historyEmptyClass}>暂无操作记录</div>
        ) : (
          props.items.map((item, index) => (
            <button
              type="button"
              key={index}
              class={cn(historyItemClass, item.active && historyItemActiveClass)}
              disabled={item.future || item.active}
              title={item.label}
              onClick={() => props.onJump(index)}
            >
              <span class={cn(historyDotClass, item.active && historyDotActiveClass)} />
              <span class={historyLabelClass}>{item.label}</span>
              {item.active ? <span class={historyCurrentClass}>当前</span> : null}
            </button>
          ))
        )}
      </div>
    );

    return () => (
      <ElPopover
        width={248}
        trigger="click"
        placement="bottom-start"
        showArrow={false}
        offset={8}
        popperStyle={{ padding: '6px', borderRadius: '10px' }}
        visible={props.visible}
        onUpdate:visible={(value: boolean) => props.onUpdateVisible(value)}
        v-slots={{
          default: renderContent,
          reference: () => (
            <IconButton label="操作历史">
              <History size={16} />
            </IconButton>
          ),
        }}
      />
    );
  },
});
