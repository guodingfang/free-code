import { defineAsyncComponent, defineComponent, onBeforeUnmount, PropType, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import { Dialog } from '@free-code/ui';
import { usePageStore } from '@free-code/store';
import { Sparkles } from '@free-code/icons';
import { aiAssistantPrompts, aiAssistantWelcome } from '../prompts';
import { useAiAssistant, type AiChatExpose } from './useAiAssistant';
import { useAiConversations } from './useAiConversations';

/** AI 对话包体量不小（vue-element-plus-x），按需加载：
 * 弹框首次打开时才 import，不拖慢编辑器首屏。
 *
 * loading / error 组件不能省：defineAsyncComponent 默认在加载失败时只渲染一个注释节点，
 * 弹框正文就是一片空白——看不出是「还没加载」还是「加载挂了」。
 */
const AiChatLoading = defineComponent({
  name: 'AiChatLoading',
  setup() {
    return () => (
      <div class="flex h-full w-full items-center justify-center text-[13px] text-foreground-secondary">
        AI 助手加载中…
      </div>
    );
  },
});

const AiChatLoadError = defineComponent({
  name: 'AiChatLoadError',
  props: {
    retry: { type: Function as PropType<() => void>, default: () => () => {} },
  },
  setup(props) {
    return () => (
      <div class="flex h-full w-full flex-col items-center justify-center gap-3 px-6 text-center">
        <span class="text-[13px] leading-5 text-foreground-secondary">AI 助手资源加载失败，请检查网络后重试</span>
        <button
          type="button"
          /* 编辑器没引 Tailwind preflight，原生 button 的 UA 边框还在，要显式清掉 */
          class="h-8 px-3 border-0 rounded-lg cursor-pointer text-[12px] text-primary bg-[var(--el-color-primary-light-9)] hover:bg-[var(--el-color-primary-light-8)]"
          onClick={() => props.retry()}
        >
          重新加载
        </button>
      </div>
    );
  },
});

const aiAsyncShell = {
  loadingComponent: AiChatLoading,
  errorComponent: AiChatLoadError,
  delay: 200,
  timeout: 30000,
  onError(_error: Error, retry: () => void, fail: () => void, attempts: number) {
    // 只自动重试一次：dev 下依赖重新预构建会短暂 504，重试通常能过；再失败就交给用户点「重新加载」
    if (attempts <= 1) retry();
    else fail();
  },
};

const AiChat = defineAsyncComponent({
  ...aiAsyncShell,
  loader: () => import('@free-code/ai').then((module) => module.AiChat),
});
const AiChatPanel = defineAsyncComponent({
  ...aiAsyncShell,
  loader: () => import('@free-code/ai').then((module) => module.AiChatPanel),
});

/** Element Plus 弹框内部节点覆盖，样式在 style/element-plus-skin.css */
const dialogClass = 'editor-ai-dialog';

const headerWrapClass = 'flex items-center gap-3 pr-7 min-w-0';

const headerIconClass =
  'flex items-center justify-center w-[34px] h-[34px] shrink-0 rounded-[10px] text-white bg-[linear-gradient(135deg,var(--primary-color),var(--el-color-primary-light-3))] shadow-[0_2px_8px_var(--el-color-primary-light-8)]';

const headerTextClass = 'flex flex-col gap-0.5 min-w-0';

const headerTitleLineClass = 'flex items-center gap-1.5';

const headerTitleClass = 'text-[15px] font-semibold leading-5 text-foreground-emphasis';

const betaTagClass = 'h-4 px-[5px] rounded-lg text-[10px] leading-4 text-primary bg-[var(--el-color-primary-light-9)]';

const sceneTagClass =
  'h-[18px] shrink-0 whitespace-nowrap px-1.5 rounded-md text-[10px] leading-[18px] text-foreground-secondary bg-background-subtle';

const headerDescClass =
  'overflow-hidden text-ellipsis whitespace-nowrap text-[12px] leading-4 text-foreground-secondary max-sm:hidden';

// 正文自管滚动（scrollable=false）时 Dialog 不消费 contentHeight，高度必须由这里给出，
// 否则 AiChat 的 height:100% 在 auto 高度链上解析不到，聊天区会塌成 0
const chatShellClass = 'h-[clamp(440px,80vh,900px)] min-h-0';

/** AI 助手弹框：会话历史 + 流式对话 + 结果应用 */
export default defineComponent({
  name: 'AiAssistantDialog',
  props: {
    modelValue: {
      type: Boolean,
      default: false,
    },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const pageStore = usePageStore();
    const ai = useAiAssistant();
    const conversations = useAiConversations();

    const chatRef = ref<AiChatExpose | null>(null);
    const activeConversationId = ref<string | number>('');
    const historyCollapsed = ref(false);

    /** 新建会话：停止当前流、清空聊天、下一次发送由 meta 回填 conversationId */
    const startNewConversation = () => {
      chatRef.value?.stop();
      chatRef.value?.clear();
      ai.resetConversation();
      activeConversationId.value = '';
    };

    const selectConversation = async (id: string | number) => {
      const conversationId = String(id);
      if (!conversationId || conversationId === activeConversationId.value) return;
      chatRef.value?.stop();
      try {
        const detail = await conversations.openConversation(conversationId);
        if (!detail) {
          startNewConversation();
          return;
        }
        activeConversationId.value = conversationId;
        ai.setConversation(detail.conversation.id, detail.conversation.scene);
        chatRef.value?.replaceMessages(detail.messages);
        if (detail.hasMore) ElMessage.info('仅显示该会话最近 200 条消息');
      } catch {
        // 失败提示由 requestClient 统一给出；保留当前会话
      }
    };

    const renameConversation = async (id: string | number) => {
      await conversations.renameConversation(String(id));
    };

    const deleteConversation = async (id: string | number) => {
      const removed = await conversations.removeConversation(String(id));
      if (removed && String(id) === String(activeConversationId.value)) startNewConversation();
    };

    /** 首条消息拿到 conversationId 后，把它加进历史列表并高亮 */
    const handleFinish = () => {
      if (!activeConversationId.value && ai.conversationId.value) {
        activeConversationId.value = ai.conversationId.value;
        void conversations.refresh();
      }
    };

    const openPanel = () => {
      void ai.ensureConfig();
      void conversations.refresh();
    };

    watch(
      () => props.modelValue,
      (visible) => {
        if (visible) openPanel();
        else chatRef.value?.stop();
      },
      { immediate: true },
    );

    // 切页：当前会话属于上一张页面的上下文，继续沿用会让模型拿到错的画布
    watch(
      () => pageStore.pageId,
      () => {
        startNewConversation();
        if (props.modelValue) openPanel();
      },
    );

    onBeforeUnmount(() => chatRef.value?.stop());

    return () => (
      <Dialog
        modelValue={props.modelValue}
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
        title="AI 助手"
        width="min(1080px, 96vw)"
        align-center
        contentPadding="0"
        contentHeight="80vh"
        scrollable={false}
        class={dialogClass}
        v-slots={{
          header: () => (
            <div class={headerWrapClass}>
              <span class={headerIconClass}>
                <Sparkles size={17} />
              </span>
              <div class={headerTextClass}>
                <div class={headerTitleLineClass}>
                  <span class={headerTitleClass}>AI 助手</span>
                  <span class={betaTagClass}>Beta</span>
                  <span class={sceneTagClass}>{ai.scene.value === 'page_generate' ? '页面生成' : '页面修改'}</span>
                </div>
                <span class={headerDescClass}>先给出实现规划，确认后再生成页面；可以继续对话调整</span>
              </div>
            </div>
          ),
        }}
      >
        <div class={chatShellClass}>
          <AiChatPanel
            conversations={conversations.items.value}
            activeId={activeConversationId.value || undefined}
            loading={conversations.loading.value}
            hasMore={conversations.hasMore.value}
            loadMoreLoading={conversations.loadMoreLoading.value}
            collapsed={historyCollapsed.value}
            onUpdate:collapsed={(value: boolean) => {
              historyCollapsed.value = value;
            }}
            onCreate={startNewConversation}
            onSelect={(id: string | number) => void selectConversation(id)}
            onRename={(id: string | number) => void renameConversation(id)}
            onDelete={(id: string | number) => void deleteConversation(id)}
            onLoadMore={() => void conversations.loadMore()}
          >
            {{
              default: () => (
                <AiChat
                  ref={chatRef}
                  planRequest={ai.planRequest}
                  replanRequest={ai.replanRequest}
                  validateResult={ai.validateResult}
                  applyHandler={ai.applyHandler}
                  disabled={ai.disabled.value}
                  disabledReason={ai.disabledReason.value}
                  contextHint={ai.contextHint.value}
                  placeholder="描述你想搭建或调整的内容，Enter 发送"
                  welcome={aiAssistantWelcome}
                  prompts={aiAssistantPrompts}
                  onMeta={ai.handleMeta}
                  onError={ai.handleStreamError}
                  onFinish={handleFinish}
                />
              ),
            }}
          </AiChatPanel>
        </div>
      </Dialog>
    );
  },
});
