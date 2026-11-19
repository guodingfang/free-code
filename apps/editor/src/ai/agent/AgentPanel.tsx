import { computed, defineComponent, nextTick, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import type { AgentConversationMessage, AgentRun } from '@free-code/ai/agent';
import { extractAgentSchema } from '@free-code/ai/agent';
import { AI_MAX_CONCURRENT, aiAvailableSlots } from '@free-code/ai/concurrency';
import { getAgentRunApi } from '@/api/modules/agent';
import { normalizePageData, useEditorStore, usePageStore } from '@free-code/store';
import type { ComItemType, ComponentEntryType } from '@free-code/types';
import { cn } from '@/utils/cn';
import { isPageDirty } from '@/composables/pageDirty';
import AgentComposer from './AgentComposer';
import AgentConversationRail from './AgentConversationRail';
import AgentMessageList from './AgentMessageList';
import AgentResultView from './AgentResultView';
import AgentRunView from './AgentRunView';
import AgentWelcome from './AgentWelcome';
import { truncateText } from './format';
import { agentAssistantReply, looksLikeFailureMessage } from './reply';
import { useAgentConversations } from './useAgentConversations';
import { collectTurnRunIds } from './turnRuns';
import { useAgentRuns } from './useAgentRuns';
import type { AgentPhase, AgentTaskMode } from './useAgentRun';

/** 会话标题取目标前 40 字：后端会用 goal 兜底，这里只是让列表更好认 */
const titleOf = (goal: string) => goal.replace(/\s+/g, ' ').trim().slice(0, 40);

/** 单轮运行（建会话失败）挂在「新会话」这个视图上：key 用空串 */
const SINGLE_TURN_KEY = '';

const scrollClass = 'flex-1 min-h-0 overflow-y-auto px-6';

/** 对话列宽：太宽时 Markdown 行长难读，太窄又放不下表格/代码 */
const columnClass = 'mx-auto flex w-full max-w-[760px] flex-col py-6';

const PHASE_LABELS: Record<AgentPhase, string> = {
  idle: '',
  running: '执行中',
  succeeded: '已完成',
  failed: '执行失败',
  cancelled: '已取消',
};

/**
 * AI 助手的 Agent 模式（对话式）：同一会话里连续追问，后端读最近 10 条消息 +
 * 上一轮 PageSchema 作为基线。Agent 只产草稿，落库 / 发布仍走编辑器顶栏。
 *
 * 多个会话可以**同时各跑一轮**：每个会话一份 `createAgentRunSession`，
 * 总量由 `@free-code/ai/concurrency` 的 3 个全局额度约束。
 */
export default defineComponent({
  name: 'AgentPanel',
  setup() {
    const route = useRoute();
    const editorStore = useEditorStore();
    const pageStore = usePageStore();
    const conversations = useAgentConversations();

    const activeConversationId = ref('');
    const messages = ref<AgentConversationMessage[]>([]);
    const goalDraft = ref('');
    const taskModeDraft = ref<AgentTaskMode>('create');
    const applying = ref(false);
    const scrollRef = ref<HTMLElement | null>(null);
    /** 历史轮次取回的 Run；消息里带 runId 才有 */
    const turnRuns = ref<Record<string, AgentRun>>({});
    /** 正在拉取的轮次（可并发多条，用列表而不是单值） */
    const loadingTurnIds = ref<string[]>([]);
    /** 拉取失败的轮次原因 */
    const turnErrors = ref<Record<string, string>>({});
    /** 会话绑定的页面：切到别的页面的会话时不能沿用当前路由的 pageId，否则会和会话基线错位 */
    const boundPageId = ref('');
    /**
     * 切走时暂存该会话已渲染的消息。
     * 运行中切到别的会话不会中止流，但服务端此时还没有这一轮的用户消息，
     * 回来时必须用本地缓存，否则刚发的那句会消失。
     */
    const messageCache = ref<Record<string, AgentConversationMessage[]>>({});
    /** 每一轮是否还没收尾（按会话记）：收尾时才补助手气泡 */
    const pendingTurns = ref<Record<string, boolean>>({});

    const currentPageId = computed(() => {
      const value = route.query.pageId;
      return String(Array.isArray(value) ? value[0] || '' : value || '');
    });
    const canUpdate = computed(() => !!currentPageId.value);
    /** 本轮实际使用的页面上下文：会话已绑定就用会话的，否则看当前路由 */
    const effectivePageId = computed(
      () => boundPageId.value || (taskModeDraft.value === 'update' ? currentPageId.value : ''),
    );
    /** 会话一旦建立，页面上下文已由后端固定；再切模式会和会话基线打架 */
    const contextLocked = computed(() => Boolean(activeConversationId.value));

    const appendMessage = (role: 'user' | 'assistant', content: string) => {
      const text = content.trim();
      if (!text) return;
      messages.value = [
        ...messages.value,
        { id: `${role}-${messages.value.length}`, role, content: text, createdAt: '' },
      ];
    };

    /** 往某个会话的消息里追加一条：正在看就写当前列表，切走了就写缓存，回来还在 */
    const appendToConversation = (conversationId: string, role: 'user' | 'assistant', content: string) => {
      if (conversationId === activeConversationId.value) {
        appendMessage(role, content);
        return;
      }
      const text = content.trim();
      if (!text) return;
      const cached = messageCache.value[conversationId] ?? [];
      messageCache.value = {
        ...messageCache.value,
        [conversationId]: [...cached, { id: `${role}-${cached.length}`, role, content: text, createdAt: '' }],
      };
    };

    const scrollToBottom = () => {
      void nextTick(() => {
        const element = scrollRef.value;
        if (element) element.scrollTop = element.scrollHeight;
      });
    };

    /**
     * 一轮结束：成功 / 取消才补助手气泡。
     * 失败由结果区告警块承担（带图标与原文），再追加一条同样的文案会变成两条错误。
     */
    const settleTurn = (conversationId: string, phase: AgentPhase) => {
      if (!pendingTurns.value[conversationId]) return;
      pendingTurns.value = { ...pendingTurns.value, [conversationId]: false };
      const session = runs.peek(conversationId);
      const reply = agentAssistantReply({ phase, answer: session?.run.value?.answer });
      if (reply) appendToConversation(conversationId, 'assistant', reply);
      void conversations.refresh();
      // 用户正在看别的会话：这一轮结束了得给个提示，否则静默跑完没人知道
      if (conversationId !== activeConversationId.value) {
        const goal = session?.goal.value || '';
        ElMessage.info(`「${truncateText(goal, 20) || '会话'}」${PHASE_LABELS[phase]}，切回该会话可查看结果`);
      }
      scrollToBottom();
    };

    const runs = useAgentRuns({ onSettled: settleTurn });

    /** 当前视图的会话运行实例：没有跑过就是 undefined（不主动创建，避免每次点击都建实例） */
    const currentSession = computed(() => runs.peek(activeConversationId.value));
    /** 当前会话是否正在跑（决定输入框能不能发、能不能取消） */
    const currentStreaming = computed(() => Boolean(currentSession.value?.streaming.value));
    /** 有内容可渲染才把进度 / 结果块挂上去：纯历史会话走消息列表里的摘要 */
    const liveSession = computed(() => {
      const session = currentSession.value;
      if (!session) return undefined;
      return session.phase.value === 'idle' && !session.run.value ? undefined : session;
    });
    /** 其它会话正在跑的数量：只做提示，不阻断当前会话发消息 */
    const otherRunningCount = computed(
      () => runs.runningIds.value.filter((conversationId) => conversationId !== activeConversationId.value).length,
    );
    /** 历史消息里已经写了失败原因：告警块不再重复（后端把失败也存成 assistant 消息） */
    const historyCarriesFailure = computed(() => {
      const lastAssistant = [...messages.value].reverse().find((item) => item.role === 'assistant');
      return looksLikeFailureMessage(lastAssistant?.content);
    });
    /** 重试用的目标：优先这一轮的 goal，其次最后一条用户消息 */
    const goalForRetry = computed(() => {
      const fromRun = liveSession.value?.run.value?.goal;
      if (fromRun) return fromRun;
      const lastUser = [...messages.value].reverse().find((item) => item.role === 'user');
      return lastUser?.content || '';
    });

    /**
     * 离开某个会话时回收它的实例：跑着的不动（回来还要看进度），
     * 空闲 / 只在轮询的丢掉，免得开过几百个会话就留几百份状态 + 定时器。
     */
    const releaseIdleSession = (conversationId: string) => {
      const session = runs.peek(conversationId);
      if (!session) return;
      if (session.streaming.value || conversationId === SINGLE_TURN_KEY) return;
      runs.drop(conversationId);
    };

    /** 新建会话：只换视图；正在跑的会话各跑各的，不受影响 */
    const resetConversation = () => {
      // 「新会话」这个视图本身可能正挂着一轮单轮运行：再进来会撞车，先挡住
      if (runs.isStreaming(SINGLE_TURN_KEY)) {
        ElMessage.warning('当前新会话里还有一轮在执行，结束后再新建');
        return;
      }
      messageCache.value = { ...messageCache.value, [activeConversationId.value]: messages.value };
      releaseIdleSession(activeConversationId.value);
      activeConversationId.value = SINGLE_TURN_KEY;
      boundPageId.value = '';
      messages.value = [];
      turnRuns.value = {};
      loadingTurnIds.value = [];
      turnErrors.value = {};
      taskModeDraft.value = 'create';
      runs.peek(SINGLE_TURN_KEY)?.reset();
    };

    const handleSelectConversation = async (conversationId: string) => {
      if (conversationId === activeConversationId.value) return;
      messageCache.value = { ...messageCache.value, [activeConversationId.value]: messages.value };
      releaseIdleSession(activeConversationId.value);

      const detail = await conversations.open(conversationId);
      if (!detail) {
        ElMessage.warning('会话加载失败');
        return;
      }
      activeConversationId.value = detail.conversation.id;
      boundPageId.value = detail.conversation.pageId || '';
      // 这个会话之前跑过（或正在跑）：用本地缓存，服务端还没有这一轮的消息
      messages.value = messageCache.value[detail.conversation.id] ?? detail.messages;
      turnRuns.value = {};
      loadingTurnIds.value = [];
      turnErrors.value = {};
      taskModeDraft.value = detail.conversation.pageId ? 'update' : 'create';

      const session = runs.ensure(detail.conversation.id);
      // 正在跑的会话不要 openRun：那会拿历史结果盖掉实时状态（openRun 内部也会早退）
      if (!session.streaming.value) {
        if (detail.conversation.lastRunId) {
          // last_run_status 让 openRun 提前知道该不该轮询，省掉一次「先探状态」的猜测
          await session.openRun(detail.conversation.lastRunId, detail.lastRunStatus);
        } else {
          session.reset();
        }
      }
      scrollToBottom();
      // 最近一轮的结果由 live 区块负责，这里跳过它，避免重复请求 + 重复渲染
      void prefetchTurnRuns(detail.messages, session.activeRunId.value);
    };

    /** 首轮自动建会话；建不出来就降级成单轮运行（不阻断生成） */
    const ensureConversation = async (goal: string): Promise<string> => {
      if (activeConversationId.value) return activeConversationId.value;
      const created = await conversations.create({
        title: titleOf(goal),
        pageId: taskModeDraft.value === 'update' ? currentPageId.value || null : null,
      });
      if (!created) return SINGLE_TURN_KEY;
      activeConversationId.value = created.id;
      boundPageId.value = created.pageId || '';
      return created.id;
    };

    const markTurnLoading = (runId: string, loading: boolean) => {
      loadingTurnIds.value = loading
        ? [...loadingTurnIds.value.filter((item) => item !== runId), runId]
        : loadingTurnIds.value.filter((item) => item !== runId);
    };

    /**
     * 取一轮的完整结果：会话详情只有一句话，schema / 引用 / 校验都在 Run 上。
     * 失败时记下原因，气泡里保留按钮让用户重试，而不是静默只剩一句文本。
     */
    const loadTurnRun = async (runId: string) => {
      if (!runId || turnRuns.value[runId] || loadingTurnIds.value.includes(runId)) return;
      markTurnLoading(runId, true);
      try {
        const loaded = await getAgentRunApi(runId);
        if (!loaded) {
          turnErrors.value = { ...turnErrors.value, [runId]: '这一轮的结果已过期（Run 保留 30 天）' };
          return;
        }
        turnRuns.value = { ...turnRuns.value, [runId]: loaded };
        if (turnErrors.value[runId]) {
          const next = { ...turnErrors.value };
          delete next[runId];
          turnErrors.value = next;
        }
      } catch {
        turnErrors.value = { ...turnErrors.value, [runId]: '结果加载失败' };
      } finally {
        markTurnLoading(runId, false);
      }
    };

    /**
     * 打开会话时把历史轮次的结果一起补回来：只显示「已生成页面草稿…校验通过」这一句，
     * 等于把结构、引用、校验明细都藏了。从新到旧取最近 N 轮、串行请求，更老的留按钮按需加载。
     */
    const prefetchTurnRuns = async (list: AgentConversationMessage[], skipRunId = '') => {
      const viewId = activeConversationId.value;
      for (const runId of collectTurnRunIds(list, { skipRunId })) {
        // 串行：一次并发十几个详情请求既浪费也会把列表接口挤掉
        if (turnRuns.value[runId]) continue;
        await loadTurnRun(runId);
        // 中途切走了就别再补了，写进当前视图的 turnRuns 只会是无主数据
        if (activeConversationId.value !== viewId) return;
      }
    };

    const handleSend = async () => {
      const goal = goalDraft.value.trim();
      if (!goal) {
        ElMessage.warning('请先描述要生成或修改的内容');
        return;
      }
      // 同一个会话内仍是一轮一轮来：它自己正在跑就不许再发
      if (currentStreaming.value) return;
      // 全局并发闸门：超限时在这里拦下，别先建出一个空会话再失败
      if (aiAvailableSlots() === 0) {
        ElMessage.warning(`同时进行的 AI 请求已达上限（${AI_MAX_CONCURRENT} 个），请等其中一个完成后再试`);
        return;
      }
      if (taskModeDraft.value === 'update' && canUpdate.value && isPageDirty()) {
        ElMessage.warning('当前画布有未保存的修改，Agent 以画布快照为基线，建议先保存以便回退');
      }

      const isFirstTurn = !activeConversationId.value;
      const conversationId = await ensureConversation(goal);
      // 建会话成功后 key 变了，重新取一次实例
      const session = runs.ensure(conversationId);
      appendMessage('user', goal);
      pendingTurns.value = { ...pendingTurns.value, [conversationId]: true };
      goalDraft.value = '';
      scrollToBottom();

      await session.start({
        goal,
        currentPageId: effectivePageId.value,
        taskMode: taskModeDraft.value,
        conversationId: conversationId || undefined,
        // 基线快照只在首轮传：后续轮次由后端用上一轮结果，传旧快照会覆盖掉
        ...(isFirstTurn && taskModeDraft.value === 'update' ? { pageSchema: pageStore.buildPageSnapshot() } : {}),
      });
      scrollToBottom();
    };

    /**
     * 把某一轮的草稿整页写进画布：走 normalizePageData 与页面加载同一套归一，
     * 再交给 applyPageSchema（内部 _captureHistory，Ctrl+Z 连变量 / 字典 / 配置一起回退）。
     * 取 `target` 而不是直接读当前会话：历史轮次也能应用。
     */
    const applyRunToCanvas = async (target: AgentRun | null) => {
      const draft = extractAgentSchema(target?.result ?? null);
      if (!draft) {
        ElMessage.warning('这份结果没有可应用的页面结构');
        return;
      }
      if (applying.value) return;

      const normalized = normalizePageData({
        elements: draft.elements,
        elementsMap: draft.elementsMap,
        apis: draft.apis,
        variables: draft.variables,
        dicts: draft.dicts,
        overlays: draft.overlays,
        events: draft.events,
      });
      if (!normalized.elements.length) {
        ElMessage.warning('草稿没有可渲染的组件，未应用');
        return;
      }

      const included: string[] = [];
      if (normalized.variables.length) included.push(`${normalized.variables.length} 个页面变量`);
      if (normalized.dicts.length) included.push(`${normalized.dicts.length} 个页面字典`);
      if (normalized.overlays.length) included.push(`${normalized.overlays.length} 个弹框层`);
      if (draft.styleSetIds) included.push('页面样式集');
      const includedNote = included.length ? `同时写入 ${included.join('、')}。` : '';
      // 保存按钮依赖路由上的 pageId：没有页面时应用成功也存不下来，必须提前说清
      const saveNote = currentPageId.value
        ? '应用后按顶栏「保存」才会写入服务端。'
        : '当前没有打开具体页面（缺 pageId），应用后无法保存——请先在管理端新建页面，从那里进入编辑器。';

      try {
        await ElMessageBox.confirm(
          `将用 Agent 生成的 ${normalized.elements.length} 个顶层组件整页替换当前画布（含接口与页面级配置）。${includedNote}${saveNote}可用 Ctrl+Z 撤销。`,
          '应用到画布',
          { type: 'warning', confirmButtonText: '覆盖画布', cancelButtonText: '取消' },
        );
      } catch {
        return;
      }

      applying.value = true;
      try {
        editorStore.applyPageSchema({
          elements: normalized.elements as ComItemType[],
          elementsMap: normalized.elementsMap as Record<string, ComponentEntryType>,
          apis: normalized.apis,
          variables: normalized.variables,
          dicts: normalized.dicts,
          overlays: normalized.overlays,
          events: normalized.events,
          config: draft.config,
          styleSetIds: draft.styleSetIds,
          // 整页草稿：旧接口全部作废，留着只会继续 autoLoad 发请求
          replaceApis: true,
        });
        ElMessage.success(
          currentPageId.value
            ? '已应用到画布，按顶栏「保存」落库；Ctrl+Z 可撤销'
            : '已应用到画布（当前无 pageId，无法保存）',
        );
      } finally {
        applying.value = false;
      }
    };

    /** 重试这一轮：沿用原始目标重新发起（失败态最自然的下一步） */
    const handleRetry = async (goal: string) => {
      const text = goal.trim();
      if (!text || currentStreaming.value) return;
      goalDraft.value = text;
      await handleSend();
    };

    // 当前会话的步骤在变就跟着滚，别的会话在跑不影响当前视图
    watch(() => liveSession.value?.steps.value.length ?? 0, scrollToBottom);

    onMounted(() => {
      void conversations.refresh();
    });

    return () => {
      const session = liveSession.value;
      return (
        <div class="flex h-full min-h-0 bg-background">
          <AgentConversationRail
            items={conversations.items.value}
            total={conversations.total.value}
            loading={conversations.loading.value}
            loadMoreLoading={conversations.loadMoreLoading.value}
            hasMore={conversations.hasMore.value}
            activeId={activeConversationId.value}
            runningIds={runs.runningIds.value}
            createDisabled={runs.isStreaming(SINGLE_TURN_KEY)}
            onSelect={(conversationId: string) => void handleSelectConversation(conversationId)}
            onCreate={resetConversation}
            onRefresh={() => void conversations.refresh()}
            onLoadMore={() => void conversations.loadMore()}
          />
          <div class="flex flex-1 flex-col min-w-0 min-h-0">
            <div ref={scrollRef} class={scrollClass}>
              {messages.value.length === 0 && !session ? (
                <div class={cn(columnClass, 'h-full justify-center')}>
                  <AgentWelcome onPick={(example: string) => (goalDraft.value = example)} />
                </div>
              ) : (
                <div class={columnClass}>
                  <AgentMessageList
                    messages={messages.value}
                    turnRuns={turnRuns.value}
                    loadingTurnIds={loadingTurnIds.value}
                    turnErrors={turnErrors.value}
                    liveRunId={session?.activeRunId.value ?? ''}
                    applying={applying.value}
                    onInspectTurn={(runId: string) => void loadTurnRun(runId)}
                  >
                    {{
                      live: session
                        ? () => (
                            <AgentRunView
                              phase={session.phase.value}
                              loading={session.loading.value}
                              steps={session.steps.value}
                              run={session.run.value}
                              errorMessage={session.errorMessage.value}
                              applying={applying.value}
                              streaming={session.streaming.value}
                              polling={session.polling.value}
                              pollStoppedReason={session.pollStoppedReason.value}
                              showFailureAlert={!historyCarriesFailure.value}
                              onApplyToCanvas={() => void applyRunToCanvas(session.run.value)}
                              onRefresh={() => void session.refreshRun()}
                              onRetry={() => void handleRetry(goalForRetry.value)}
                            />
                          )
                        : undefined,
                      turnResult: (target: AgentRun) => (
                        <AgentResultView
                          run={target}
                          applying={applying.value}
                          canApplyToCanvas={!currentStreaming.value}
                          onApplyToCanvas={() => void applyRunToCanvas(target)}
                        />
                      ),
                    }}
                  </AgentMessageList>
                </div>
              )}
            </div>
            <AgentComposer
              goal={goalDraft.value}
              taskMode={taskModeDraft.value}
              running={currentStreaming.value}
              otherRunningCount={otherRunningCount.value}
              canCancel={currentSession.value?.canCancel.value ?? false}
              canUpdate={canUpdate.value}
              currentPageId={effectivePageId.value || currentPageId.value}
              locked={contextLocked.value}
              onUpdate:goal={(value: string) => (goalDraft.value = value)}
              onUpdate:taskMode={(value: AgentTaskMode) => (taskModeDraft.value = value)}
              onSend={() => void handleSend()}
              onCancel={() => void currentSession.value?.cancel()}
            />
          </div>
        </div>
      );
    };
  },
});
