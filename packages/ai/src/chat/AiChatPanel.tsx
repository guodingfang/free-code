import { computed, defineComponent, onBeforeUnmount, onMounted, PropType, ref } from 'vue';
import { Conversations } from 'vue-element-plus-x';
import { Expand, Fold, Plus } from '@element-plus/icons-vue';
import type {
  ConversationItem,
  ConversationMenu,
  ConversationMenuCommand,
} from 'vue-element-plus-x/types/Conversations';
import {
  conversationsCss,
  conversationsStyle,
  iconButtonCss,
  listEmptyCss,
  listLoadingCss,
  listWrapCss,
  mainCss,
  panelCss,
  railActionsCss,
  railCollapsedCss,
  railCss,
  railHeaderCss,
  railTitleCss,
} from './panelStyles';

/** 会话列表项：编辑器把后端的 Conversation 映射成这个形状 */
export interface AiConversationItem {
  id: string | number;
  label: string;
  group?: string;
  disabled?: boolean;
}

const GROUP_ORDER = ['今天', '昨天', '更早'];

function groupRank(name: string): number {
  const index = GROUP_ORDER.indexOf(name);
  return index >= 0 ? index : GROUP_ORDER.length;
}

const conversationMenu: ConversationMenu[] = [
  { label: '重命名', key: 'rename', command: 'rename' },
  { label: '删除', key: 'delete', command: 'delete', divided: true },
];

/** 低于这个宽度时历史栏会挤掉聊天区，自动收起；把窗口拉宽后恢复 */
const NARROW_WIDTH = 720;

/**
 * AI 面板外壳：左侧可折叠的会话历史栏 + 右侧聊天区。
 *
 * 聊天区走默认插槽（由编辑器传入 `AiChat`），面板本身不关心请求与校验。
 */
export default defineComponent({
  name: 'AiChatPanel',
  props: {
    conversations: { type: Array as PropType<AiConversationItem[]>, default: () => [] },
    activeId: { type: [String, Number] as PropType<string | number>, default: '' },
    loading: { type: Boolean, default: false },
    hasMore: { type: Boolean, default: false },
    loadMoreLoading: { type: Boolean, default: false },
    collapsed: { type: Boolean, default: false },
  },
  emits: ['select', 'rename', 'delete', 'create', 'loadMore', 'update:collapsed'],
  setup(props, { emit, slots }) {
    const items = computed<AiConversationItem[]>(() =>
      props.conversations.map((item) => ({
        ...item,
        label: item.label || '未命名会话',
      })),
    );

    const groupable = { sort: (first: string, second: string) => groupRank(first) - groupRank(second) };

    const handleMenuCommand = (command: ConversationMenuCommand, item: ConversationItem) => {
      if (command === 'rename') emit('rename', item.id);
      else if (command === 'delete') emit('delete', item.id);
    };

    // 弹框可以用鼠标拖到很窄，历史栏固定 224px 会把聊天区压没；
    // 窄屏自动收起，用户仍可手动展开（拉宽后自动恢复用户设置）
    const panelRef = ref<HTMLElement | null>(null);
    const narrow = ref(false);
    const manuallyExpanded = ref(false);
    let observer: ResizeObserver | null = null;

    onMounted(() => {
      if (typeof ResizeObserver === 'undefined' || !panelRef.value) return;
      observer = new ResizeObserver((entries) => {
        const width = entries[0]?.contentRect.width ?? 0;
        if (!width) return;
        const next = width < NARROW_WIDTH;
        if (next !== narrow.value) {
          narrow.value = next;
          manuallyExpanded.value = false;
        }
      });
      observer.observe(panelRef.value);
    });

    onBeforeUnmount(() => {
      observer?.disconnect();
      observer = null;
    });

    const collapsed = computed(() => props.collapsed || (narrow.value && !manuallyExpanded.value));

    const expandRail = () => {
      if (narrow.value && !props.collapsed) manuallyExpanded.value = true;
      else emit('update:collapsed', false);
    };

    const renderRail = () => (
      <aside class={railCss}>
        <div class={railHeaderCss}>
          <span class={railTitleCss}>历史会话</span>
          <div class={railActionsCss}>
            <button type="button" class={iconButtonCss} title="新建会话" onClick={() => emit('create')}>
              <Plus />
            </button>
            <button type="button" class={iconButtonCss} title="收起历史" onClick={() => emit('update:collapsed', true)}>
              <Fold />
            </button>
          </div>
        </div>
        <div class={listWrapCss}>
          {props.loading ? <div class={listLoadingCss}>加载中…</div> : null}
          {!props.loading && !items.value.length ? <div class={listEmptyCss}>还没有历史会话</div> : null}
          {items.value.length ? (
            <Conversations
              class={conversationsCss}
              style={conversationsStyle}
              items={items.value}
              active={props.activeId || undefined}
              menu={conversationMenu}
              showBuiltInMenu={false}
              groupable={groupable}
              ungroupedTitle="更早"
              loadMore={props.hasMore ? () => emit('loadMore') : undefined}
              loadMoreLoading={props.loadMoreLoading}
              onChange={(item: ConversationItem) => emit('select', item.id)}
              onMenuCommand={handleMenuCommand}
            />
          ) : null}
        </div>
      </aside>
    );

    return () => (
      <div ref={panelRef} class={panelCss}>
        {collapsed.value ? (
          <div class={railCollapsedCss}>
            <button type="button" class={iconButtonCss} title="展开历史会话" onClick={expandRail}>
              <Expand />
            </button>
          </div>
        ) : (
          renderRail()
        )}
        <div class={mainCss}>{slots.default?.()}</div>
      </div>
    );
  },
});
