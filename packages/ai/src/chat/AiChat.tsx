import { computed, defineComponent, markRaw, onBeforeUnmount, PropType, reactive, ref, watch } from 'vue';
import { BubbleList, ConfigProvider, XSender } from 'vue-element-plus-x';
import AiMessageItem from './components/AiMessageItem';
import AiEmptyState from './components/AiEmptyState';
import {
  aiTokens,
  bodyCss,
  disabledCss,
  hintCloseCss,
  hintCss,
  hintTextCss,
  listCss,
  senderCss,
  senderWrapCss,
  wrapCss,
} from './styles';
import type {
  AiChatApplyHandler,
  AiChatApplyPayload,
  AiChatMessage,
  AiChatPlanRequest,
  AiChatPromptItem,
  AiChatReplanPayload,
  AiChatReplanRequest,
  AiChatRequest,
  AiChatStreamRequest,
  AiChatValidateResult,
  AiChatWelcome,
} from '../types';
import type { AiStreamDone, AiStreamEvent, AiStreamMeta } from '../stream/types';
import type { PagePlan, PagePlanVO } from '../plan/types';
import { AiStreamApiError } from '../stream/errors';
import { mockRequest } from '../mock';
import { looksLikeJsonOutput } from './format';

let uid = 0;

function nextId(prefix: string): string {
  uid += 1;
  return `${prefix}${Date.now().toString(36)}${uid}`;
}

/** 读状态时避开 TS 对已赋值属性的窄化（stop() 会在异步里改状态） */
function statusOf(message: AiChatMessage) {
  return message.status;
}

/**
 * 再规划时插进对话的「用户补充」摘要。问题与答案必须取自同一份 Plan，
 * 否则用户看到的问题和输入框会错位。
 */
function buildReplanSummary(payload: AiChatReplanPayload, plan?: PagePlanVO): string {
  const source = plan?.plan || plan;
  const questions = source?.openQuestions || [];
  const lines: string[] = [];
  payload.answers.forEach((answer, index) => {
    const text = answer.trim();
    if (text) lines.push(`${index + 1}. ${questions[index] || '补充'}：${text}`);
  });
  if (payload.feedback.trim()) lines.push(`其他要求：${payload.feedback.trim()}`);
  return lines.length ? `补充说明：\n${lines.join('\n')}` : '';
}

async function consumeStream(
  stream: ReadableStream<Uint8Array>,
  onChunk: (text: string) => void,
  signal: AbortSignal,
): Promise<void> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  const handleAbort = () => {
    reader.cancel().catch(() => {});
  };
  signal.addEventListener('abort', handleAbort, { once: true });
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done || signal.aborted) break;
      onChunk(decoder.decode(value, { stream: true }));
    }
    onChunk(decoder.decode());
  } finally {
    signal.removeEventListener('abort', handleAbort);
    reader.releaseLock();
  }
}

const DEFAULT_WELCOME: AiChatWelcome = {
  title: '用一句话描述你想要的页面',
  description: 'AI 会生成画布结构，确认变更摘要后再应用到当前页面。',
};

export default defineComponent({
  name: 'AiChat',
  props: {
    /** 纯文本 / ReadableStream 回复源 */
    request: { type: Function as PropType<AiChatRequest>, default: undefined },
    /** 真实后端流式事件源，优先于 request */
    streamRequest: { type: Function as PropType<AiChatStreamRequest>, default: undefined },
    /** P1 规划请求：提供后先出规划卡片，确认后才走流式生成 */
    planRequest: { type: Function as PropType<AiChatPlanRequest>, default: undefined },
    /** 补充信息后重新规划；不传则卡片不显示「补充后重新规划」 */
    replanRequest: { type: Function as PropType<AiChatReplanRequest>, default: undefined },
    validateResult: { type: Function as PropType<AiChatValidateResult>, default: undefined },
    applyHandler: { type: Function as PropType<AiChatApplyHandler>, default: undefined },

    placeholder: { type: String, default: '请输入你的问题，回车发送' },
    userAvatar: { type: String, default: '' },
    assistantAvatar: { type: String, default: '' },
    maxHeight: { type: String, default: '' },

    disabled: { type: Boolean, default: false },
    disabledReason: { type: String, default: '' },
    contextHint: { type: String, default: '' },
    applyLabel: { type: String, default: '应用到画布' },

    welcome: { type: Object as PropType<AiChatWelcome>, default: () => DEFAULT_WELCOME },
    prompts: { type: Array as PropType<AiChatPromptItem[]>, default: () => [] },
  },
  emits: [
    'submit',
    'finish',
    'meta',
    'done',
    'error',
    'aborted',
    'apply',
    'plan',
    'planReplan',
    'planConfirm',
    'planReject',
  ],
  setup(props, { emit, expose }) {
    const messages = ref<AiChatMessage[]>([]);
    const senderRef = ref<InstanceType<typeof XSender>>();
    const loading = ref(false);
    // 上下文提示允许手动关闭；提示文案变了（换了选中元素）就重新显示
    const hintDismissed = ref(false);
    watch(
      () => props.contextHint,
      () => {
        hintDismissed.value = false;
      },
    );

    let abortController: AbortController | null = null;
    let activeMessage: AiChatMessage | null = null;

    // 流式增量先入缓冲，50ms 批量刷到消息上，避免每个事件都触发整棵列表响应式更新
    const buffer = { content: '', reasoning: '' };
    let flushTimer: ReturnType<typeof setTimeout> | null = null;

    const flushBuffer = () => {
      if (flushTimer) {
        clearTimeout(flushTimer);
        flushTimer = null;
      }
      const message = activeMessage;
      if (!message) return;
      if (buffer.content) {
        message.content += buffer.content;
        buffer.content = '';
      }
      if (buffer.reasoning) {
        message.reasoning = (message.reasoning || '') + buffer.reasoning;
        message.reasoningChars = (message.reasoningChars || 0) + buffer.reasoning.length;
        buffer.reasoning = '';
      }
    };

    const scheduleFlush = () => {
      if (flushTimer) return;
      flushTimer = setTimeout(() => {
        flushTimer = null;
        flushBuffer();
      }, 50);
    };

    // 自定义 item 插槽要求条目不是默认气泡类型（bubble/message），这里统一标记为 chat
    const list = computed(() =>
      messages.value.map((message) => ({
        id: message.id,
        type: 'chat',
        content: message.content,
        placement: (message.role === 'user' ? 'end' : 'start') as 'start' | 'end',
      })),
    );

    const messageMap = computed(() => {
      const map = new Map<string | number, AiChatMessage>();
      for (const message of messages.value) map.set(message.id, message);
      return map;
    });

    const hasMessages = computed(() => messages.value.length > 0);

    const createAssistantMessage = (): AiChatMessage =>
      reactive<AiChatMessage>({
        id: nextId('a'),
        role: 'assistant',
        content: '',
        avatar: props.assistantAvatar || undefined,
        loading: true,
        status: 'pending',
        reasoning: '',
        reasoningOpen: false,
        reasoningChars: 0,
      });

    /** done 落库：展示解释文案 + 归一化结果，并交给调用方校验 */
    const applyDone = (message: AiChatMessage, done: AiStreamDone, signal: AbortSignal) => {
      flushBuffer();
      const result = done.result;
      message.done = markRaw(done);
      message.status = 'done';
      message.loading = false;
      if (message.plan) message.planState = 'generated';
      message.conversationId = done.conversationId || message.conversationId;
      message.assistantMessageId = done.messageId || message.assistantMessageId;
      if (done.reasoningChars) message.reasoningChars = done.reasoningChars;

      const isRaw = result.parseOk === false || result.type === 'raw';
      if (isRaw) {
        message.rawMode = true;
        message.content = result.content || done.content || message.content;
      } else if (result.explanation) {
        message.content = result.explanation;
      } else if (!message.content.trim() || looksLikeJsonOutput(message.content)) {
        // delta 里攒下的是模型 JSON 原文：说明为空时直接留在气泡里就是一屏未格式化的花括号
        message.content = '已生成页面结构，请查看下方变更摘要。';
      }
      if (result.schema) message.rawSchema = markRaw(result.schema);

      if (!isRaw && props.validateResult) {
        try {
          const validated = props.validateResult(done, { signal });
          message.validation = markRaw(validated.validation);
          if (validated.schema) message.schema = markRaw(validated.schema);
        } catch (error) {
          message.validation = markRaw({
            ok: false,
            errors: [
              {
                level: 'error' as const,
                code: 'validate_failed',
                message: `结果校验失败：${(error as Error)?.message || '未知错误'}`,
              },
            ],
            warnings: [],
          });
        }
      }

      emit('done', done);
    };

    const handleStreamError = (message: AiChatMessage, error: unknown) => {
      flushBuffer();
      const apiError = error instanceof AiStreamApiError ? error : null;
      // 生成失败退回规划态，用户可以调整规划后重试，不用重新规划
      if (message.planState === 'generating') message.planState = 'awaiting';
      if (apiError?.stage === 'aborted' || message.status === 'cancelled') {
        message.status = 'cancelled';
        message.loading = false;
        emit('aborted');
        return;
      }
      message.status = 'error';
      message.loading = false;
      const baseError = apiError?.message || (error as Error)?.message || '请求失败';
      // 流中断时后端可能已推送部分正文，明确告诉用户这些内容不完整
      message.error = apiError?.partial ? `${baseError}（已生成部分内容）` : baseError;
      message.errorRetryable = apiError?.retryable ?? false;
      message.conversationId = apiError?.conversationId || message.conversationId;
      message.assistantMessageId = apiError?.assistantMessageId || message.assistantMessageId;
      emit('error', error);
    };

    /** 统一的流处理：普通页面流与「确认规划后的生成」共用同一套事件处理 */
    const runIterator = async (
      create: (signal: AbortSignal) => AsyncIterable<AiStreamEvent>,
      assistant: AiChatMessage,
    ) => {
      const controller = new AbortController();
      abortController = controller;
      activeMessage = assistant;
      assistant.status = 'streaming';
      try {
        for await (const event of create(controller.signal)) {
          if (statusOf(assistant) === 'cancelled') break;
          switch (event.type) {
            case 'meta': {
              const meta: AiStreamMeta = event.data;
              assistant.conversationId = meta.conversationId;
              assistant.assistantMessageId = meta.assistantMessageId;
              emit('meta', meta);
              break;
            }
            case 'reasoning':
              buffer.reasoning += event.data.content || '';
              scheduleFlush();
              break;
            case 'delta':
              buffer.content += event.data.content || '';
              scheduleFlush();
              break;
            case 'ping':
              break;
            case 'done':
              applyDone(assistant, event.data, controller.signal);
              break;
          }
          if (event.type === 'done') break;
        }
        if (statusOf(assistant) === 'streaming') {
          // 生成器正常结束但没有 done（理论上客户端会抛错，这里兜底）
          flushBuffer();
          assistant.status = 'error';
          assistant.error = 'AI 未返回完整结果，请重试';
          assistant.errorRetryable = true;
        }
      } catch (error) {
        handleStreamError(assistant, error);
      } finally {
        flushBuffer();
        if (assistant.loading && statusOf(assistant) !== 'error' && statusOf(assistant) !== 'cancelled') {
          assistant.loading = false;
        }
        loading.value = false;
        abortController = null;
        activeMessage = null;
        emit('finish', assistant.content);
      }
    };

    const runStream = async (content: string, assistant: AiChatMessage) => {
      const request = props.streamRequest;
      if (!request) return;
      await runIterator((signal) => request(content, { signal, assistantMessageId: String(assistant.id) }), assistant);
    };

    /** P1：先拿规划，用户确认后才开始生成 */
    const runPlan = async (content: string, assistant: AiChatMessage) => {
      const request = props.planRequest;
      if (!request) return;
      const controller = new AbortController();
      abortController = controller;
      assistant.status = 'planning';
      try {
        const session = await request(content, {
          signal: controller.signal,
          assistantMessageId: String(assistant.id),
        });
        if (controller.signal.aborted || statusOf(assistant) === 'cancelled') return;
        if (!session) throw new Error('AI 未返回规划结果，请重试');
        assistant.plan = markRaw(session.plan);
        assistant.planSession = markRaw(session);
        assistant.planState = 'awaiting';
        assistant.status = 'done';
        assistant.loading = false;
        assistant.content = session.plan.summary || '已完成规划，请确认后再生成页面。';
        emit('plan', session.plan);
      } catch (error) {
        if (controller.signal.aborted) {
          assistant.status = 'cancelled';
          assistant.loading = false;
          emit('aborted');
          return;
        }
        handleStreamError(assistant, error);
      } finally {
        loading.value = false;
        abortController = null;
        activeMessage = null;
        emit('finish', assistant.content);
      }
    };

    const confirmPlan = (message: AiChatMessage, plan: PagePlan) => {
      const session = message.planSession;
      if (!session || message.planState !== 'awaiting' || loading.value) return;
      message.planState = 'generating';
      message.content = '';
      message.error = '';
      message.done = undefined;
      message.validation = undefined;
      message.schema = undefined;
      message.rawSchema = undefined;
      message.applied = false;
      message.applyError = '';
      loading.value = true;
      emit('planConfirm', message, plan);
      void runIterator((signal) => session.generate(plan, { signal }), message);
    };

    const rejectPlan = (message: AiChatMessage) => {
      if (message.planState !== 'awaiting') return;
      message.planState = 'rejected';
      message.content = '已放弃本次规划，可以补充需求后重新发送。';
      emit('planReject', message);
      try {
        void Promise.resolve(message.planSession?.reject?.()).catch(() => {
          // 接口失败提示由调用方 requestClient 的拦截器给出
        });
      } catch {
        // 同步抛错同样只影响驳回标记，不影响聊天
      }
    };

    /**
     * 补充信息后重新规划：旧卡片停在 replanning，新 Plan 作为一条新消息出现。
     * 失败 / 中断后旧卡片必须回到 awaiting——否则会永远停在「正在重新规划」。
     */
    const runReplan = async (oldMessage: AiChatMessage, payload: AiChatReplanPayload, retryOf?: AiChatMessage) => {
      const request = props.replanRequest;
      if (!request) return;
      if (oldMessage.planState !== 'awaiting' || loading.value) return;

      const controller = new AbortController();
      abortController = controller;
      oldMessage.planState = 'replanning';
      buffer.content = '';
      buffer.reasoning = '';

      let assistant = retryOf;
      if (assistant) {
        // 重试复用原来那条失败消息，不再插一条重复的「用户补充」
        assistant.status = 'planning';
        assistant.loading = true;
        assistant.error = '';
        assistant.errorRetryable = false;
        assistant.content = '';
      } else {
        const summary = buildReplanSummary(payload, oldMessage.plan);
        if (summary) {
          messages.value.push({
            id: nextId('u'),
            role: 'user',
            content: summary,
            avatar: props.userAvatar || undefined,
            status: 'done',
          });
        }
        assistant = createAssistantMessage();
        assistant.status = 'planning';
        assistant.replan = { source: oldMessage, payload };
        messages.value.push(assistant);
      }
      activeMessage = assistant;
      loading.value = true;

      try {
        const session = await request(payload, {
          signal: controller.signal,
          assistantMessageId: String(assistant.id),
        });
        if (controller.signal.aborted || statusOf(assistant) === 'cancelled') return;
        if (!session) throw new Error('AI 未返回规划结果，请重试');

        oldMessage.planState = 'superseded';
        assistant.plan = markRaw(session.plan);
        assistant.planSession = markRaw(session);
        assistant.planState = 'awaiting';
        assistant.status = 'done';
        assistant.loading = false;
        delete assistant.replan;
        assistant.content = session.plan.summary || '已根据补充信息更新规划，请确认。';
        emit('plan', session.plan);
        emit('planReplan', oldMessage, session.plan);
      } catch (error) {
        if (controller.signal.aborted) {
          assistant.status = 'cancelled';
          assistant.loading = false;
          emit('aborted');
          return;
        }
        handleStreamError(assistant, error);
      } finally {
        if (oldMessage.planState === 'replanning') oldMessage.planState = 'awaiting';
        loading.value = false;
        abortController = null;
        activeMessage = null;
        emit('finish', assistant.content);
      }
    };

    const runLegacy = async (content: string, assistant: AiChatMessage) => {
      const request = props.request || mockRequest;
      const controller = new AbortController();
      abortController = controller;
      assistant.status = 'streaming';
      try {
        const result = await request(content, controller.signal);
        if (typeof result === 'string') {
          assistant.loading = false;
          assistant.content = result;
        } else {
          await consumeStream(
            result,
            (chunk) => {
              assistant.loading = false;
              assistant.content += chunk;
            },
            controller.signal,
          );
        }
        if (controller.signal.aborted) {
          assistant.status = 'cancelled';
        } else {
          assistant.status = 'done';
        }
      } catch (error) {
        if (controller.signal.aborted || (error as Error)?.name === 'AbortError') {
          assistant.status = 'cancelled';
          emit('aborted');
        } else {
          assistant.status = 'error';
          assistant.error = (error as Error)?.message || '请求失败';
          emit('error', error);
        }
      } finally {
        assistant.loading = false;
        loading.value = false;
        abortController = null;
        activeMessage = null;
        emit('finish', assistant.content);
      }
    };

    const send = (text: string) => {
      const content = String(text || '').trim();
      if (!content || loading.value || props.disabled) return;

      messages.value.push({
        id: nextId('u'),
        role: 'user',
        content,
        avatar: props.userAvatar || undefined,
        status: 'done',
      });
      emit('submit', content);

      const assistant = createAssistantMessage();
      messages.value.push(assistant);
      activeMessage = assistant;
      buffer.content = '';
      buffer.reasoning = '';
      loading.value = true;

      if (props.planRequest) void runPlan(content, assistant);
      else if (props.streamRequest) void runStream(content, assistant);
      else void runLegacy(content, assistant);
    };

    const onSubmit = () => {
      if (loading.value || props.disabled) return;
      const model = senderRef.value?.getModelValue();
      const text = model?.text?.trim();
      if (!text) return;
      senderRef.value?.clear();
      send(text);
    };

    const stop = () => {
      const controller = abortController;
      if (!controller) return;
      const message = activeMessage;
      if (message && message.status !== 'done') {
        flushBuffer();
        message.status = 'cancelled';
        message.loading = false;
      }
      abortController = null;
      loading.value = false;
      controller.abort();
    };

    const clear = () => {
      stop();
      messages.value = [];
      buffer.content = '';
      buffer.reasoning = '';
    };

    onBeforeUnmount(() => {
      // 宿主卸载（关弹框 / 切页面）后流仍会继续：既烧生成配额，又往已销毁的消息上写内容
      stop();
      if (flushTimer) {
        clearTimeout(flushTimer);
        flushTimer = null;
      }
    });

    /** 历史会话回填：调用方负责把后端消息映射成 AiChatMessage */
    const replaceMessages = (next: AiChatMessage[]) => {
      stop();
      messages.value = next.map((message) => {
        const normalized = reactive<AiChatMessage>({
          reasoning: '',
          reasoningOpen: false,
          ...message,
        });
        if (!normalized.status) normalized.status = 'done';
        return normalized;
      });
      loading.value = false;
    };

    const getMessages = () => messages.value;

    const fillPrompt = (prompt: AiChatPromptItem) => {
      if (props.disabled) return;
      senderRef.value?.setText(prompt.prompt);
      senderRef.value?.focus('last');
    };

    /** 重试：后端流接口没有幂等键，重试按新的一轮对话处理（会产生一条新的用户消息） */
    const retryMessage = (message: AiChatMessage) => {
      if (loading.value || props.disabled) return;
      // 再规划失败的重试要复放再规划请求；走 send() 会把补充摘要当成一次全新规划
      if (message.replan) {
        void runReplan(message.replan.source, message.replan.payload, message);
        return;
      }
      const index = messages.value.indexOf(message);
      for (let cursor = index - 1; cursor >= 0; cursor -= 1) {
        const candidate = messages.value[cursor];
        if (candidate?.role === 'user') {
          send(candidate.content);
          return;
        }
      }
    };

    const handleApply = async (message: AiChatMessage) => {
      const handler = props.applyHandler;
      if (!handler) return;
      if (message.applied || message.historical) return;
      if (!message.schema || !message.validation?.ok) return;
      if (message.done?.truncated) return;

      message.applyError = '';
      try {
        const payload: AiChatApplyPayload = {
          schema: message.schema,
          rawSchema: message.rawSchema || {},
          truncated: Boolean(message.done?.truncated),
          validation: message.validation,
          done: message.done as AiStreamDone,
        };
        const result = await handler(payload);
        if (result && result.ok === false) {
          message.applyError = result.message || '应用失败';
          return;
        }
        message.applied = true;
        emit('apply', payload);
      } catch (error) {
        message.applyError = (error as Error)?.message || '应用失败';
      }
    };

    expose({ stop, clear, send, replaceMessages, getMessages });

    // applyTo="self" 不能省：默认 applyTo="root"+theme="light" 会对 <html> 执行 classList.toggle('dark', false)
    // 剥掉宿主深色主题，themeState 的 MutationObserver 还会把它当用户切换持久化；self 只挂局部 CSS 变量。
    return () => (
      <ConfigProvider applyTo="self">
        <div class={wrapCss}>
          <div class={bodyCss}>
            {hasMessages.value ? (
              <BubbleList
                class={listCss}
                list={list.value}
                itemKey="id"
                autoScroll
                virtual={false}
                maxHeight={props.maxHeight || undefined}
                btnColor={aiTokens.textPrimary}
                v-slots={{
                  item: ({ item }: { item: { id: string | number } }) => {
                    const message = messageMap.value.get(item.id);
                    if (!message) return null;
                    return (
                      <AiMessageItem
                        message={message}
                        userAvatar={props.userAvatar}
                        assistantAvatar={props.assistantAvatar}
                        showApply={Boolean(props.applyHandler)}
                        applyLabel={props.applyLabel}
                        replanEnabled={Boolean(props.replanRequest)}
                        onApply={() => void handleApply(message)}
                        onRetry={() => retryMessage(message)}
                        onPlanConfirm={(target: AiChatMessage, plan: PagePlan) => confirmPlan(target, plan)}
                        onPlanReject={(target: AiChatMessage) => rejectPlan(target)}
                        onPlanReplan={(target: AiChatMessage, payload: AiChatReplanPayload) =>
                          void runReplan(target, payload)
                        }
                      />
                    );
                  },
                }}
              />
            ) : (
              <div class={listCss}>
                <AiEmptyState
                  welcome={props.welcome}
                  prompts={props.prompts}
                  disabled={props.disabled}
                  onSelect={fillPrompt}
                />
              </div>
            )}
          </div>

          <div class={senderWrapCss}>
            {props.disabled && props.disabledReason ? <div class={disabledCss}>{props.disabledReason}</div> : null}
            {!props.disabled && props.contextHint && !hintDismissed.value ? (
              <div class={hintCss}>
                <span class={hintTextCss}>{props.contextHint}</span>
                <button
                  type="button"
                  class={hintCloseCss}
                  aria-label="关闭提示"
                  onClick={() => {
                    hintDismissed.value = true;
                  }}
                >
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    aria-hidden="true"
                  >
                    <path d="M18 6 6 18M6 6l12 12" />
                  </svg>
                </button>
              </div>
            ) : null}
            <XSender
              ref={senderRef}
              class={senderCss}
              placeholder={props.placeholder}
              loading={loading.value}
              disabled={props.disabled}
              onSubmit={onSubmit}
              onCancel={stop}
            />
          </div>
        </div>
      </ConfigProvider>
    );
  },
});
