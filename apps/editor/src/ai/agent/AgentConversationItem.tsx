import { defineComponent, PropType } from 'vue';
import { ElDropdown, ElDropdownItem, ElDropdownMenu } from 'element-plus';
import { MoreHorizontal } from '@free-code/icons';
import type { AgentConversation } from '@free-code/ai/agent';
import { formatBeijingTime, formatRelativeTime, truncateText } from './format';
import { cn } from '@/utils/cn';
import { conversationTitleClass } from './styles';

const itemClass =
  'group relative flex items-center gap-2 w-full text-left border-0 rounded-[8px] pl-2.5 pr-1 py-[7px] cursor-pointer transition-colors duration-150';

const itemIdleClass = 'bg-transparent hover:bg-background/70';

const itemActiveClass = 'bg-primary/10 hover:bg-primary/10';

const itemTimeClass = 'shrink-0 text-[10.5px] leading-4 tabular-nums text-foreground-disabled';

const runningDotClass = 'w-1.5 h-1.5 shrink-0 rounded-full bg-primary animate-pulse';

const itemTimeActiveClass = 'text-primary/60';

/** 菜单按钮常驻但弱化：只在 hover / 激活时提亮，避免每行都挂一个显眼图标 */
const menuButtonClass =
  'flex items-center justify-center size-6 shrink-0 border-0 rounded-md bg-transparent text-foreground-disabled cursor-pointer transition-colors duration-150 hover:bg-background-hover hover:text-foreground group-hover:text-foreground-secondary';

export type ConversationMenuCommand = 'rename' | 'archive' | 'unarchive' | 'move' | 'delete';

/** 会话项：单行「标题 + 相对时间」，右侧菜单放整理操作 */
export default defineComponent({
  name: 'AgentConversationItem',
  props: {
    item: { type: Object as PropType<AgentConversation>, required: true },
    active: { type: Boolean, default: false },
    running: { type: Boolean, default: false },
    /** 归档视图里菜单要显示「取消归档」 */
    archivedView: { type: Boolean, default: false },
    /** 在分组内：左侧多留一点内边距，配合父级的竖线表达层级 */
    nested: { type: Boolean, default: false },
  },
  emits: ['select', 'command'],
  setup(props, { emit }) {
    const handleCommand = (command: string) => emit('command', command as ConversationMenuCommand, props.item);

    return () => {
      const item = props.item;
      const updatedAt = item.updatedAt || item.createdAt;
      return (
        <div
          class={cn(itemClass, props.active ? itemActiveClass : itemIdleClass, props.nested ? 'pl-2' : '')}
          title={`${item.title || '未命名会话'}\n${formatBeijingTime(updatedAt)}`}
          onClick={() => emit('select', item.id)}
        >
          <span class={conversationTitleClass(props.active)}>{truncateText(item.title, 40) || '未命名会话'}</span>
          {props.running ? (
            <span class={runningDotClass} title="正在执行" />
          ) : (
            <span class={cn(itemTimeClass, props.active ? itemTimeActiveClass : '')}>
              {formatRelativeTime(updatedAt)}
            </span>
          )}
          {/* 菜单不能冒泡：否则点菜单会顺带切换会话 */}
          <span onClick={(event: MouseEvent) => event.stopPropagation()}>
            <ElDropdown trigger="click" onCommand={handleCommand}>
              {{
                default: () => (
                  <button type="button" class={menuButtonClass} aria-label="会话操作" title="会话操作">
                    <MoreHorizontal size={13} />
                  </button>
                ),
                dropdown: () => (
                  <ElDropdownMenu>
                    <ElDropdownItem command="rename">重命名</ElDropdownItem>
                    <ElDropdownItem command="move">移动到分组</ElDropdownItem>
                    <ElDropdownItem command={props.archivedView ? 'unarchive' : 'archive'}>
                      {props.archivedView ? '取消归档' : '归档'}
                    </ElDropdownItem>
                    <ElDropdownItem command="delete" divided>
                      删除
                    </ElDropdownItem>
                  </ElDropdownMenu>
                ),
              }}
            </ElDropdown>
          </span>
        </div>
      );
    };
  },
});
