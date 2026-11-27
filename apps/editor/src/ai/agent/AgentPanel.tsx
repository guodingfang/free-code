import { computed, defineComponent, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import type {
  AgentConversation,
  AgentConversationGroup,
  AgentConversationMessage,
  AgentRun,
} from '@free-code/ai/agent';
import { extractAgentSchema } from '@free-code/ai/agent';
import { ApiError } from '@free-code/utils';
import { AI_MAX_CONCURRENT, aiAvailableSlots } from '@free-code/ai/concurrency';
import { getAgentRunApi } from '@/api/modules/agent';
import { revokeBlobUrl } from '@free-code/utils';
import { normalizePageData, useEditorStore, usePageStore } from '@free-code/store';
import type { ComItemType, ComponentEntryType } from '@free-code/types';
import { cn } from '@/utils/cn';
import { isPageDirty } from '@/composables/pageDirty';
import AgentComposer from './AgentComposer';
import AgentConversationRail, { type ConversationGroupCommand } from './AgentConversationRail';
import type { ConversationMenuCommand } from './AgentConversationItem';
import AgentMessageList, { type BubbleImage, type DisplayMessage } from './AgentMessageList';
import AgentImagePreview, { type PreviewableImage } from './AgentImagePreview';
import AgentMoveDialog from './AgentMoveDialog';
import { clearImagePreviewCache } from './AgentBubbleImage';
import AgentResultView from './AgentResultView';
import AgentRunView from './AgentRunView';
import AgentWelcome from './AgentWelcome';
import { truncateText } from './format';
import { agentAssistantReply, looksLikeFailureMessage } from './reply';
import { useAgentConversations, type AgentConversationView } from './useAgentConversations';
import { collectTurnRunIds } from './turnRuns';
import { markAgentApplied } from './adoptionReporter';
import { useAgentImages, type AgentAttachedImage } from './useAgentImages';
import { useAgentRuns } from './useAgentRuns';
import type { AgentPhase, AgentTaskMode } from './useAgentRun';

/** 会话标题取目标前 40 字：后端会用 goal 兜底，这里只是让列表更好认 */
const titleOf = (goal: string) => goal.replace(/\s+/g, ' ').trim().slice(0, 40);

/** 单轮运行（建会话失败）挂在「新会话」这个视图上：key 用空串 */
const SINGLE_TURN_KEY = '';

const scrollClass = 'flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-6 editor-thin-scroll';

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
    const messages = ref<DisplayMessage[]>([]);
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
    const messageCache = ref<Record<string, DisplayMessage[]>>({});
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

    const appendMessage = (role: 'user' | 'assistant', content: string, images?: BubbleImage[]) => {
      const text = content.trim();
      // 只发图不打字也要能显示气泡，所以有图时允许空文案
      if (!text && !images?.length) return;
      messages.value = [
        ...messages.value,
        {
          id: `${role}-${messages.value.length}`,
          role,
          content: text,
          createdAt: '',
          ...(images?.length ? { images } : {}),
        },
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

    /**
     * 参考图只属于「下一轮」：发出去就清空，不跟着会话留存。
     * 图片 7 天过期，留在输入区只会让人以为还在。
     */
    const imageAttachment = useAgentImages();

    /**
     * 附件转气泡图：把 `imageId` 一起带上。
     * 本轮用本地 objectURL 直接显示；万一本地预览丢了，还能按 id 回源取图。
     */
    const toDisplayImages = (images: AgentAttachedImage[]): BubbleImage[] =>
      images.map((image) => ({
        imageId: image.imageId,
        ...(image.previewUrl ? { previewUrl: image.previewUrl } : {}),
        filename: image.filename,
        width: image.width,
        height: image.height,
        expiresAt: image.expiresAt,
      }));

    /** 放大预览：输入区的缩略图与气泡里的图共用同一个弹框 */
    const previewImage = ref<PreviewableImage | null>(null);
    const openImagePreview = (image: PreviewableImage) => {
      previewImage.value = image;
    };

    /**
     * 发给消息气泡的图片 URL 归面板所有：输入区 detach 之后不再 revoke，
     * 否则气泡里的缩略图会立刻变成破图。这里统一登记，面板卸载时回收。
     */
    const attachedImageUrls = new Set<string>();
    const adoptImages = (images: AgentAttachedImage[]) => {
      images.forEach((image) => {
        if (image.previewUrl) attachedImageUrls.add(image.previewUrl);
      });
    };
    onBeforeUnmount(() => {
      // 气泡图缓存也要回收：否则一整个编辑器会话里会攒住几十个 blob
      clearImagePreviewCache();
      attachedImageUrls.forEach((url) => revokeBlobUrl(url));
      attachedImageUrls.clear();
    });

    const runs = useAgentRuns({
      onSettled: settleTurn,
      // 后端只保留 7 天：失效就摘掉缩略图，否则用户会带着已死的 id 反复重试
      onImagesExpired: () => imageAttachment.clear(),
    });

    /**
     * 当前打开会话是否已归档。
     * 归档只是「从默认列表隐藏」，不该让会话变成只读：用户在这里继续提问时
     * 会先自动取消归档，否则会话会停在一个「列表里找不到、又发不出去」的状态。
     */
    const activeArchived = ref(false);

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
      activeArchived.value = false;
      boundPageId.value = '';
      messages.value = [];
      turnRuns.value = {};
      loadingTurnIds.value = [];
      turnErrors.value = {};
      taskModeDraft.value = 'create';
      runs.peek(SINGLE_TURN_KEY)?.reset();
    };

    /* ─────────────── 会话整理 ─────────────── */

    const moveVisible = ref(false);
    const moveTarget = ref<AgentConversation | null>(null);
    const movingConversation = ref(false);

    /**
     * 整理类操作的统一收尾。
     *
     * 失败提示已由请求层按业务码统一弹过（中文，不会把后端的英文原文抛给用户），
     * 这里**不再重复 toast**，只做本地状态修正：1100 = 会话已不存在，从列表里移除。
     */
    const runConversationAction = async (
      action: () => Promise<unknown>,
      options: { notFoundId?: string; successText?: string } = {},
    ): Promise<boolean> => {
      try {
        await action();
        if (options.successText) ElMessage.success(options.successText);
        return true;
      } catch (error) {
        const code = error instanceof ApiError ? error.code : null;
        if (code === 1100 && options.notFoundId) {
          conversations.removeLocal(options.notFoundId);
          if (activeConversationId.value === options.notFoundId) dropActiveConversation();
        }
        return false;
      }
    };

    /** 清空右侧对话区（删除 / 失联的当前会话）：与「新建会话」不同，不占用新会话视图 */
    const dropActiveConversation = () => {
      const droppedId = activeConversationId.value;
      const cached = messageCache.value;
      if (droppedId) {
        const next = { ...cached };
        delete next[droppedId];
        messageCache.value = next;
        releaseIdleSession(droppedId);
      }
      activeConversationId.value = SINGLE_TURN_KEY;
      activeArchived.value = false;
      boundPageId.value = '';
      messages.value = [];
      turnRuns.value = {};
      loadingTurnIds.value = [];
      turnErrors.value = {};
      taskModeDraft.value = 'create';
    };

    const handleSetView = async (view: AgentConversationView) => {
      if (view === conversations.view.value) return;
      await conversations.applyFilter({ view });
    };

    const handleConversationCommand = async (command: ConversationMenuCommand, target: AgentConversation) => {
      if (command === 'rename') {
        try {
          const { value } = await ElMessageBox.prompt('', '重命名会话', {
            inputValue: target.title || '',
            inputPlaceholder: '1–200 个字符',
            confirmButtonText: '保存',
            cancelButtonText: '取消',
            // 空白串直接拦住，不浪费一次请求（后端也会返回 1001）
            inputValidator: (input: string) => {
              const text = (input ?? '').trim();
              if (!text) return '标题不能为空';
              if (text.length > 200) return '标题不能超过 200 个字符';
              return true;
            },
          });
          const title = String(value ?? '').trim();
          if (!title || title === target.title) return;
          // 只替换标题、不重排：后端刻意不刷新 updatedAt 就是为了让改名不把会话顶到最上面
          await runConversationAction(() => conversations.rename(target.id, title), {
            notFoundId: target.id,
            successText: '已重命名',
          });
        } catch {
          // 取消输入不算失败
        }
        return;
      }

      if (command === 'archive' || command === 'unarchive') {
        const archived = command === 'archive';
        const ok = await runConversationAction(() => conversations.setArchived(target.id, archived), {
          notFoundId: target.id,
        });
        if (!ok) return;
        if (activeConversationId.value === target.id) activeArchived.value = archived;
        ElMessage.success(archived ? '已归档，可在「已归档」里找回' : '已取消归档');
        return;
      }

      if (command === 'move') {
        moveTarget.value = target;
        moveVisible.value = true;
        return;
      }

      if (command === 'delete') {
        try {
          await ElMessageBox.confirm(
            `「${target.title || '未命名会话'}」将从列表移除，会话消息不再显示。\n删除不影响历史 Run，但该会话里的对话无法再打开。`,
            '删除会话',
            {
              type: 'warning',
              confirmButtonText: '删除',
              cancelButtonText: '取消',
              confirmButtonClass: 'el-button--danger',
            },
          );
        } catch {
          return;
        }
        const ok = await runConversationAction(() => conversations.remove(target.id), {
          notFoundId: target.id,
          successText: '已删除',
        });
        // 删掉的是当前打开的会话：右侧要回到空状态，否则会停在一个已消失的会话上
        if (ok && activeConversationId.value === target.id) dropActiveConversation();
      }
    };

    const handleMoveConfirm = async (groupId: string | null) => {
      const target = moveTarget.value;
      if (!target || movingConversation.value) return;
      movingConversation.value = true;
      try {
        const ok = await runConversationAction(() => conversations.move(target.id, groupId), {
          notFoundId: target.id,
          successText: '已移动',
        });
        if (ok) moveVisible.value = false;
      } finally {
        movingConversation.value = false;
      }
    };

    const handleCreateGroup = async () => {
      try {
        const { value } = await ElMessageBox.prompt('', '新建分组', {
          inputPlaceholder: '1–50 个字符',
          confirmButtonText: '创建',
          cancelButtonText: '取消',
          inputValidator: (input: string) => {
            const text = (input ?? '').trim();
            if (!text) return '分组名不能为空';
            if (text.length > 50) return '分组名不能超过 50 个字符';
            return true;
          },
        });
        const name = String(value ?? '').trim();
        if (!name) return;
        const created = await runConversationAction(() => conversations.createGroup(name));
        if (created) ElMessage.success('分组已创建');
      } catch {
        // 取消不算失败
      }
    };

    const handleGroupCommand = async (command: ConversationGroupCommand, group: AgentConversationGroup) => {
      // 「只看该分组」不再由点名字触发，统一收进下拉
      if (command === 'only') {
        await conversations.applyFilter({ groupId: group.id });
        return;
      }
      if (command === 'showAll') {
        await conversations.applyFilter({ groupId: '' });
        return;
      }

      if (command === 'rename') {
        try {
          const { value } = await ElMessageBox.prompt('', `重命名分组「${group.name}」`, {
            inputValue: group.name,
            inputPlaceholder: '1–50 个字符',
            confirmButtonText: '保存',
            cancelButtonText: '取消',
            inputValidator: (input: string) => {
              const text = (input ?? '').trim();
              if (!text) return '分组名不能为空';
              if (text.length > 50) return '分组名不能超过 50 个字符';
              return true;
            },
          });
          const name = String(value ?? '').trim();
          if (!name || name === group.name) return;
          const ok = await runConversationAction(() => conversations.renameGroup(group.id, name), {
            successText: '已重命名',
          });
          if (!ok) return;
        } catch {
          // 取消不算失败
        }
        return;
      }

      if (command === 'delete') {
        try {
          await ElMessageBox.confirm(
            `分组「${group.name}」将被删除，组内会话会移到「未分组」，不会被删除。`,
            '删除分组',
            {
              type: 'warning',
              confirmButtonText: '删除',
              cancelButtonText: '取消',
              confirmButtonClass: 'el-button--danger',
            },
          );
        } catch {
          return;
        }
        const ok = await runConversationAction(() => conversations.removeGroup(group.id), {
          successText: '分组已删除，组内会话已移到未分组',
        });
        if (!ok) return;
      }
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
      activeArchived.value = detail.conversation.archived;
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
      activeArchived.value = false;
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

      // 归档会话继续提问：先取消归档，让它回到「会话」列表里，否则用户会找不到这条会话
      if (activeConversationId.value && activeArchived.value) {
        const unarchived = await conversations.setArchived(activeConversationId.value, false);
        if (!unarchived) return;
        activeArchived.value = false;
      }

      const isFirstTurn = !activeConversationId.value;
      // 先取快照再清空：上传是异步的，清早了本轮就带不上图
      const imageIds = [...imageAttachment.imageIds.value];
      // 先 detach 再发：图片要挂到气泡上，不能随输入区一起被清掉
      const attachedImages = imageAttachment.detach();
      adoptImages(attachedImages);
      const conversationId = await ensureConversation(goal);
      // 建会话成功后 key 变了，重新取一次实例
      const session = runs.ensure(conversationId);
      appendMessage('user', goal, attachedImages.length ? toDisplayImages(attachedImages) : undefined);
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
        ...(imageIds.length ? { imageIds } : {}),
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
        // 采用率埋点：记下「本次应用来自哪一轮」，保存成功时才真正上报
        if (currentPageId.value && target?.id) markAgentApplied(target.id, currentPageId.value);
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
      // 分组与会话并行拉：分组失败不阻塞会话列表
      void conversations.loadGroups();
    });

    return () => {
      const session = liveSession.value;
      return (
        <div class="flex h-full min-h-0 bg-background">
          <AgentConversationRail
            items={conversations.visibleItems.value}
            total={conversations.visibleTotal.value}
            loading={conversations.loading.value}
            loadMoreLoading={conversations.loadMoreLoading.value}
            hasMore={conversations.hasMore.value}
            activeId={activeConversationId.value}
            groups={conversations.groups.value}
            view={conversations.view.value}
            groupId={conversations.groupId.value}
            runningIds={runs.runningIds.value}
            createDisabled={runs.isStreaming(SINGLE_TURN_KEY)}
            onSelect={(conversationId: string) => void handleSelectConversation(conversationId)}
            onCreate={resetConversation}
            onRefresh={() => void conversations.refresh()}
            onLoadMore={() => void conversations.loadMore()}
            onSetView={(view: AgentConversationView) => void handleSetView(view)}
            onSetGroup={(groupId: string) => void conversations.applyFilter({ groupId })}
            onCommand={(command: ConversationMenuCommand, target: AgentConversation) =>
              void handleConversationCommand(command, target)
            }
            onGroupCommand={(command: ConversationGroupCommand, group: AgentConversationGroup) =>
              void handleGroupCommand(command, group)
            }
            onCreateGroup={() => void handleCreateGroup()}
            onReorder={(ids: string[]) => void conversations.reorderGroups(ids)}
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
                    onPreviewImage={(image: PreviewableImage) => openImagePreview(image)}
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
              images={imageAttachment.images.value}
              imagesUploading={imageAttachment.uploading.value}
              onAddImages={(files: File[]) => void imageAttachment.add(files)}
              onRemoveImage={(imageId: string) => imageAttachment.remove(imageId)}
              onPreviewImage={(image: PreviewableImage) => openImagePreview(image)}
              onUpdate:goal={(value: string) => (goalDraft.value = value)}
              onUpdate:taskMode={(value: AgentTaskMode) => (taskModeDraft.value = value)}
              onSend={() => void handleSend()}
              onCancel={() => void currentSession.value?.cancel()}
            />
          </div>
          <AgentImagePreview image={previewImage.value} onClose={() => (previewImage.value = null)} />
          <AgentMoveDialog
            modelValue={moveVisible.value}
            conversation={moveTarget.value}
            groups={conversations.groups.value}
            submitting={movingConversation.value}
            onUpdate:modelValue={(value: boolean) => (moveVisible.value = value)}
            onConfirm={(groupId: string | null) => void handleMoveConfirm(groupId)}
          />
        </div>
      );
    };
  },
});
