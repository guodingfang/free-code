import { computed, defineComponent, PropType, ref, watch } from 'vue';
import { ChevronDown, ChevronRight, LoaderCircle, Plus, RefreshCw, Settings2, X } from '@free-code/icons';
import { ElDropdown, ElDropdownItem, ElDropdownMenu } from 'element-plus';
import { IconButton } from '@free-code/ui/src/General';
import type { AgentConversation, AgentConversationGroup } from '@free-code/ai/agent';
import AgentConversationItem, { type ConversationMenuCommand } from './AgentConversationItem';
import type { AgentConversationView } from './useAgentConversations';
import { cn } from '@/utils/cn';

const railClass = 'flex flex-col w-[244px] shrink-0 min-h-0 border-r border-border-light bg-background-subtle';

const headerClass = 'flex items-center justify-between gap-2 pl-4 pr-2 h-12 shrink-0';

const headerTitleClass = 'text-[12.5px] font-semibold leading-4 text-foreground-emphasis';

const actionRowClass = 'px-2.5 pb-2 flex flex-col gap-1.5';

const newButtonClass =
  'flex items-center justify-center gap-1.5 w-full h-8 border-0 rounded-lg bg-primary font-[inherit] text-[12px] font-medium text-primary-foreground cursor-pointer shadow-token-sm transition-colors duration-150 hover:bg-primary-hover disabled:opacity-45 disabled:cursor-not-allowed';

const ghostButtonClass =
  'flex items-center justify-center gap-1.5 w-full h-7 border border-border-light rounded-lg bg-background font-[inherit] text-[11.5px] text-foreground-secondary cursor-pointer transition-colors duration-150 hover:border-border-strong hover:text-foreground disabled:opacity-45 disabled:cursor-not-allowed';

/** 视图切换：两段式，选中态用属性选择器避免同属性 utility 互相压制 */
const segmentClass = 'flex items-center gap-0.5 rounded-lg bg-background p-0.5 border border-border-light';

const segmentButtonClass =
  'flex-1 h-6 border-0 rounded-[6px] bg-transparent font-[inherit] text-[11.5px] cursor-pointer transition-colors duration-150 data-[active=true]:bg-primary/10 data-[active=true]:font-medium data-[active=true]:text-primary text-foreground-secondary hover:text-foreground';

/**
 * `overflow-y-auto` 会让 `overflow-x` 变成 `auto`（规范行为），列表里任何一点横向溢出
 * 都会长出一条横向滚动条；再叠上原生宽滚动条，右侧「更多」图标就被压住了。
 * 所以显式 `overflow-x-hidden` + 细滚动条 + `scrollbar-gutter` 预留宽度。
 */
/**
 * 右侧留足：滚动条（尤其 Windows 的原生宽条）会直接压在内容上，
 * 只靠 `scrollbar-gutter` 不够，必须显式让出宽度，否则「更多」图标被压在条下面。
 * 左侧收窄到 8px，内容整体左移，与上方按钮组对齐得更紧。
 */
const listClass = 'flex-1 min-h-0 overflow-y-auto overflow-x-hidden pl-2 pr-5 pb-3 editor-thin-scroll';

const listInnerClass = 'flex flex-col gap-0.5 pt-1';

const groupHeaderClass =
  'group flex items-center gap-1 w-full border-0 rounded-[8px] bg-transparent pl-1 pr-1 py-1 font-[inherit] text-[11px] font-medium text-foreground-secondary cursor-pointer transition-colors duration-150 hover:bg-background/70 hover:text-foreground';

const groupHeaderActiveClass = 'bg-primary/10 text-primary hover:bg-primary/10';

const groupNameClass = 'min-w-0 flex-1 truncate text-left';

const groupCountClass = 'shrink-0 text-[10px] tabular-nums text-foreground-disabled';

const groupEmptyClass = 'pl-7 pr-2 py-1 text-[11px] leading-4 text-foreground-disabled';

const collapseIconClass = 'shrink-0 text-foreground-disabled';

const emptyClass =
  'mx-1 mt-4 rounded-lg border border-dashed border-border-light bg-background/50 px-3 py-4 text-center text-[11.5px] leading-5 text-foreground-secondary';

const moreButtonClass =
  'mx-1 mt-2 h-7 w-[calc(100%-8px)] border border-border-light rounded-lg bg-background font-[inherit] text-[11.5px] text-foreground-secondary cursor-pointer transition-colors duration-150 hover:border-border-strong hover:text-foreground disabled:opacity-45 disabled:cursor-not-allowed';

const filterChipClass = 'mx-1 mb-1 flex items-center gap-1 rounded-lg bg-primary/10 px-2 py-1 text-[11px] text-primary';

export type ConversationGroupCommand = 'only' | 'showAll' | 'rename' | 'delete';

interface Section {
  /** 分组的 id；`null` = 未分组 */
  group: AgentConversationGroup | null;
  items: AgentConversation[];
}

/**
 * 会话侧边栏：视图切换（会话 / 已归档）+ 分组分区 + 会话项操作菜单。
 *
 * 后端只返回扁平列表（每项带 `groupId`），分组树在这里按 `groups` 的顺序拼装——
 * 这样分页、筛选与分组顺序互不牵连，拖动会话也只改一个 `groupId`。
 */
export default defineComponent({
  name: 'AgentConversationRail',
  props: {
    items: { type: Array as PropType<AgentConversation[]>, default: () => [] },
    total: { type: Number, default: 0 },
    loading: { type: Boolean, default: false },
    loadMoreLoading: { type: Boolean, default: false },
    hasMore: { type: Boolean, default: false },
    activeId: { type: String, default: '' },
    groups: { type: Array as PropType<AgentConversationGroup[]>, default: () => [] },
    view: { type: String as PropType<AgentConversationView>, default: 'active' },
    /** 空串 = 全部分组 */
    groupId: { type: String, default: '' },
    /** 正在跑的会话（可以有多个）：列表里标呼吸点，切走之后也能看到它在跑 */
    runningIds: { type: Array as PropType<string[]>, default: () => [] },
    /** 只挡「新建会话」：新会话视图里已有单轮运行在跑时不能再开一个 */
    createDisabled: { type: Boolean, default: false },
  },
  emits: [
    'select',
    'create',
    'refresh',
    'loadMore',
    'setView',
    'setGroup',
    'command',
    'groupCommand',
    'createGroup',
    'reorder',
  ],
  setup(props, { emit }) {
    /** 折叠的分组 id：默认全展开，收起状态只存在本地；`UNGROUPED_KEY` 代表「未分组」这一节 */
    const UNGROUPED_KEY = '__ungrouped__';
    const collapsed = ref<Set<string>>(new Set());
    const isCollapsed = (groupId: string) => collapsed.value.has(groupId);
    const toggleCollapse = (groupId: string) => {
      const next = new Set(collapsed.value);
      if (next.has(groupId)) next.delete(groupId);
      else next.add(groupId);
      collapsed.value = next;
    };

    // 换了筛选条件就重新展开：否则用户点进一个收起过的分组会看到空白
    watch(
      () => props.groupId,
      () => {
        collapsed.value = new Set();
      },
    );

    const sections = computed<Section[]>(() => {
      // 归档视图不再分组：归档是「事后翻找」，按时间顺序一列更好扫
      if (props.view === 'archived') return [{ group: null, items: props.items }];

      const byGroup = new Map<string, AgentConversation[]>();
      const ungrouped: AgentConversation[] = [];
      for (const item of props.items) {
        if (item.groupId) {
          const bucket = byGroup.get(item.groupId) ?? [];
          bucket.push(item);
          byGroup.set(item.groupId, bucket);
        } else {
          ungrouped.push(item);
        }
      }
      // 只看某个分组：只渲染那一节
      if (props.groupId) {
        const target = props.groups.find((group) => group.id === props.groupId) ?? null;
        return [{ group: target, items: byGroup.get(props.groupId) ?? [] }];
      }
      // 全部分组按后端给定顺序，未分组放最后
      return [
        ...props.groups.map((group) => ({ group, items: byGroup.get(group.id) ?? [] })),
        { group: null, items: ungrouped },
      ];
    });

    const activeGroupName = computed(() => props.groups.find((group) => group.id === props.groupId)?.name || '');

    /** 拖拽排序：只对分组生效（未分组不是实体，不能拖） */
    const draggingId = ref('');

    const handleDragStart = (groupId: string) => {
      if (props.groupId) return;
      draggingId.value = groupId;
    };

    const handleDrop = (targetId: string) => {
      const from = draggingId.value;
      draggingId.value = '';
      if (!from || from === targetId) return;
      const ids = props.groups.map((group) => group.id);
      const fromIndex = ids.indexOf(from);
      const toIndex = ids.indexOf(targetId);
      if (fromIndex < 0 || toIndex < 0) return;
      ids.splice(toIndex, 0, ...ids.splice(fromIndex, 1));
      emit('reorder', ids);
    };

    /** `nested` = 在分组内，需要缩进表达层级；未分组会话与组头对齐 */
    const renderItem = (item: AgentConversation, nested = false) => (
      <AgentConversationItem
        key={item.id}
        nested={nested}
        item={item}
        active={item.id === props.activeId}
        running={props.runningIds.includes(item.id)}
        archivedView={props.view === 'archived'}
        onSelect={(conversationId: string) => emit('select', conversationId)}
        onCommand={(command: ConversationMenuCommand, target: AgentConversation) => emit('command', command, target)}
      />
    );

    /** 折叠箭头：组头与「未分组」共用 */
    const renderCollapseIcon = (collapsedNow: boolean) =>
      collapsedNow ? (
        <ChevronRight size={11} class={collapseIconClass} />
      ) : (
        <ChevronDown size={11} class={collapseIconClass} />
      );

    const renderGroupHeader = (group: AgentConversationGroup, count: number) => {
      const selected = props.groupId === group.id;
      const isCollapsedGroup = isCollapsed(group.id);
      return (
        <div
          class={cn(groupHeaderClass, selected ? groupHeaderActiveClass : '')}
          draggable={!props.groupId}
          onDragstart={() => handleDragStart(group.id)}
          onDragover={(event: DragEvent) => event.preventDefault()}
          onDrop={() => handleDrop(group.id)}
          title={isCollapsedGroup ? `展开「${group.name}」` : `收起「${group.name}」`}
          onClick={() => toggleCollapse(group.id)}
        >
          <span class="flex items-center justify-center size-4 shrink-0">{renderCollapseIcon(isCollapsedGroup)}</span>
          <span class={groupNameClass}>{group.name}</span>
          <span class={groupCountClass}>{count}</span>
          {/* 菜单不能冒泡：否则点菜单会顺带折叠分组 */}
          <span onClick={(event: MouseEvent) => event.stopPropagation()}>
            <ElDropdown
              trigger="click"
              onCommand={(command: string) => emit('groupCommand', command as ConversationGroupCommand, group)}
            >
              {{
                default: () => (
                  <button
                    type="button"
                    class="flex items-center justify-center size-5 shrink-0 border-0 rounded bg-transparent text-foreground-disabled cursor-pointer hover:text-foreground"
                    aria-label="分组操作"
                    title="分组操作"
                  >
                    <Settings2 size={11} />
                  </button>
                ),
                dropdown: () => (
                  <ElDropdownMenu>
                    <ElDropdownItem command={selected ? 'showAll' : 'only'}>
                      {selected ? '显示全部会话' : '只看该分组'}
                    </ElDropdownItem>
                    <ElDropdownItem command="rename" divided>
                      重命名分组
                    </ElDropdownItem>
                    <ElDropdownItem command="delete">删除分组</ElDropdownItem>
                  </ElDropdownMenu>
                ),
              }}
            </ElDropdown>
          </span>
        </div>
      );
    };

    return () => (
      <aside class={railClass}>
        <div class={headerClass}>
          <span class={headerTitleClass}>会话历史</span>
          <IconButton size={24} tip="刷新列表" disabled={props.loading} onClick={() => emit('refresh')}>
            {props.loading ? <LoaderCircle size={13} class="animate-spin" /> : <RefreshCw size={13} />}
          </IconButton>
        </div>

        <div class={actionRowClass}>
          <div class={segmentClass} role="tablist">
            <button
              type="button"
              role="tab"
              class={segmentButtonClass}
              data-active={props.view === 'active'}
              onClick={() => emit('setView', 'active')}
            >
              会话
            </button>
            <button
              type="button"
              role="tab"
              class={segmentButtonClass}
              data-active={props.view === 'archived'}
              onClick={() => emit('setView', 'archived')}
            >
              已归档
            </button>
          </div>

          <button
            type="button"
            class={newButtonClass}
            disabled={props.createDisabled || props.view === 'archived'}
            title={
              props.view === 'archived'
                ? '归档视图里不能新建会话，请先切回「会话」'
                : props.createDisabled
                  ? '当前新会话里还有一轮在执行，结束后再新建'
                  : '新建会话'
            }
            onClick={() => emit('create')}
          >
            <Plus size={13} />
            新建会话
          </button>

          {props.view === 'active' && !props.groupId ? (
            <button type="button" class={ghostButtonClass} onClick={() => emit('createGroup')}>
              <Plus size={12} />
              新建分组
            </button>
          ) : null}
        </div>

        {props.groupId && activeGroupName.value ? (
          <div class={filterChipClass}>
            <span class="min-w-0 flex-1 truncate">只看：{activeGroupName.value}</span>
            <button
              type="button"
              class="flex size-4 shrink-0 cursor-pointer items-center justify-center border-0 bg-transparent p-0 text-primary"
              aria-label="退出分组筛选"
              onClick={() => emit('setGroup', '')}
            >
              <X size={11} />
            </button>
          </div>
        ) : null}

        <div class={listClass}>
          {props.items.length === 0 && !props.loading ? (
            <p class={emptyClass}>
              {props.view === 'archived'
                ? '还没有归档的会话。归档后可以从这里找回来。'
                : props.groupId
                  ? '这个分组还没有会话。用会话右侧的菜单把它移进来。'
                  : '还没有会话。描述一个目标并发送后，这次对话会出现在这里，可以继续追问。'}
            </p>
          ) : null}

          <div class={listInnerClass}>
            {sections.value.map((section) => {
              // 归档视图只有一节，不画组头
              if (!section.group) {
                // 归档视图 / 只看某分组时没有「未分组」这一节的概念，直接平铺
                const showUngroupedHeader = props.view === 'active' && props.groups.length > 0 && !props.groupId;
                if (!showUngroupedHeader) {
                  return (
                    <div key="ungrouped" class="flex flex-col gap-0.5">
                      {section.items.map((item) => renderItem(item))}
                    </div>
                  );
                }
                const ungroupedCollapsed = isCollapsed(UNGROUPED_KEY);
                return (
                  <div key="ungrouped" class="flex flex-col gap-0.5">
                    <div
                      class={groupHeaderClass}
                      title={ungroupedCollapsed ? '展开「未分组」' : '收起「未分组」'}
                      onClick={() => toggleCollapse(UNGROUPED_KEY)}
                    >
                      <span class="flex items-center justify-center size-4 shrink-0">
                        {renderCollapseIcon(ungroupedCollapsed)}
                      </span>
                      <span class={groupNameClass}>未分组</span>
                      <span class={groupCountClass}>{section.items.length}</span>
                      {/* 与分组头对齐：未分组没有菜单，留出同样宽度避免文案错位 */}
                      <span class="size-5 shrink-0" />
                    </div>
                    {ungroupedCollapsed ? null : section.items.length ? (
                      <div class="flex flex-col gap-0.5 border-l border-border-light ml-2 pl-0.5">
                        {section.items.map((item) => renderItem(item, true))}
                      </div>
                    ) : (
                      <span class={groupEmptyClass}>暂无未分组会话</span>
                    )}
                  </div>
                );
              }
              const group = section.group;
              const isCollapsedGroup = isCollapsed(group.id);
              return (
                <div key={group.id} class="flex flex-col gap-0.5">
                  {renderGroupHeader(group, section.items.length)}
                  {isCollapsedGroup ? null : section.items.length ? (
                    <div class="flex flex-col gap-0.5 border-l border-border-light ml-2 pl-0.5">
                      {section.items.map((item) => renderItem(item, true))}
                    </div>
                  ) : (
                    <span class={groupEmptyClass}>暂无会话</span>
                  )}
                </div>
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
