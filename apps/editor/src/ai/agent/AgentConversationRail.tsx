import { defineComponent, PropType } from 'vue';
import { LoaderCircle, Plus, RefreshCw } from '@free-code/icons';
import { IconButton } from '@free-code/ui/src/General';
import type { AgentConversation } from '@free-code/ai/agent';
import { formatBeijingTime, formatRelativeTime, truncateText } from './format';
import { cn } from '@/utils/cn';
import { conversationTitleClass } from './styles';

const railClass = 'flex flex-col w-[244px] shrink-0 min-h-0 border-r border-border-light bg-background-subtle';

const headerClass = 'flex items-center justify-between gap-2 pl-4 pr-2 h-12 shrink-0';

const headerTitleClass = 'text-[12.5px] font-semibold leading-4 text-foreground-emphasis';

const actionRowClass = 'px-2.5 pb-2.5';

const newButtonClass =
  'flex items-center justify-center gap-1.5 w-full h-8 border-0 rounded-lg bg-primary font-[inherit] text-[12px] font-medium text-primary-foreground cursor-pointer shadow-token-sm transition-colors duration-150 hover:bg-primary-hover disabled:opacity-45 disabled:cursor-not-allowed';

const listClass = 'flex-1 min-h-0 overflow-y-auto px-2 pb-3';

const listInnerClass = 'flex flex-col gap-0.5 pt-1';

const itemClass =
  'group relative flex items-center gap-2 w-full text-left border-0 rounded-[8px] pl-2.5 pr-2 py-[7px] cursor-pointer transition-colors duration-150';

const itemIdleClass = 'bg-transparent hover:bg-background/70';

const itemActiveClass = 'bg-primary/10 hover:bg-primary/10';

const itemTimeClass = 'shrink-0 text-[10.5px] leading-4 tabular-nums text-foreground-disabled';

const runningDotClass = 'w-1.5 h-1.5 shrink-0 rounded-full bg-primary animate-pulse';

const runningHintClass = 'shrink-0 text-[10.5px] leading-4 text-primary';

const itemTimeActiveClass = 'text-primary/60';

const emptyClass =
  'mx-1 mt-4 rounded-lg border border-dashed border-border-light bg-background/50 px-3 py-4 text-center text-[11.5px] leading-5 text-foreground-secondary';

const moreButtonClass =
  'mx-1 mt-2 h-7 w-[calc(100%-8px)] border border-border-light rounded-lg bg-background font-[inherit] text-[11.5px] text-foreground-secondary cursor-pointer transition-colors duration-150 hover:border-border-strong hover:text-foreground disabled:opacity-45 disabled:cursor-not-allowed';

/** 会话栏：多轮 Agent 的历史单位；单行「标题 + 相对时间」，选中项给主色淡底 */
export default defineComponent({
  name: 'AgentConversationRail',
  props: {
    items: { type: Array as PropType<AgentConversation[]>, default: () => [] },
    total: { type: Number, default: 0 },
    loading: { type: Boolean, default: false },
    loadMoreLoading: { type: Boolean, default: false },
    hasMore: { type: Boolean, default: false },
    activeId: { type: String, default: '' },
    /** 正在跑的会话（可以有多个）：列表里标呼吸点，切走之后也能看到它在跑 */
    runningIds: { type: Array as PropType<string[]>, default: () => [] },
    /** 只挡「新建会话」：新会话视图里已有单轮运行在跑时不能再开一个 */
    createDisabled: { type: Boolean, default: false },
  },
  emits: ['select', 'create', 'refresh', 'loadMore'],
  setup(props, { emit }) {
    return () => (
      <aside class={railClass}>
        <div class={headerClass}>
          <span class={headerTitleClass}>会话历史</span>
          <IconButton size={24} tip="刷新列表" disabled={props.loading} onClick={() => emit('refresh')}>
            {props.loading ? <LoaderCircle size={13} class="animate-spin" /> : <RefreshCw size={13} />}
          </IconButton>
        </div>

        <div class={actionRowClass}>
          <button
            type="button"
            class={newButtonClass}
            disabled={props.createDisabled}
            title={props.createDisabled ? '当前新会话里还有一轮在执行，结束后再新建' : '新建会话'}
            onClick={() => emit('create')}
          >
            <Plus size={13} />
            新建会话
          </button>
        </div>

        <div class={listClass}>
          {props.items.length === 0 && !props.loading ? (
            <p class={emptyClass}>还没有会话。描述一个目标并发送后，这次对话会出现在这里，可以继续追问。</p>
          ) : null}

          <div class={listInnerClass}>
            {props.items.map((item) => {
              const active = item.id === props.activeId;
              const updatedAt = item.updatedAt || item.createdAt;
              return (
                <button
                  key={item.id}
                  type="button"
                  class={cn(itemClass, active ? itemActiveClass : itemIdleClass)}
                  title={`${item.title || '未命名会话'}\n${formatBeijingTime(updatedAt)}`}
                  onClick={() => emit('select', item.id)}
                >
                  <span class={conversationTitleClass(active)}>{truncateText(item.title, 48) || '未命名会话'}</span>
                  {props.runningIds.includes(item.id) ? (
                    <span class={runningDotClass} title="正在执行" />
                  ) : (
                    <span class={cn(itemTimeClass, active ? itemTimeActiveClass : '')}>
                      {formatRelativeTime(updatedAt)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {props.hasMore ? (
            <button
              type="button"
              class={moreButtonClass}
              disabled={props.loadMoreLoading}
              onClick={() => emit('loadMore')}
            >
              {props.loadMoreLoading ? '加载中…' : `加载更多（${props.items.length}/${props.total}）`}
            </button>
          ) : null}
        </div>
      </aside>
    );
  },
});
