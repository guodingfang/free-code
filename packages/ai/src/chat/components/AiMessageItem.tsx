import { computed, defineComponent, PropType } from 'vue';
import { Bubble, Thinking } from 'vue-element-plus-x';
import type { ThinkingStatus } from 'vue-element-plus-x/types/Thinking';
import AiResultCard from './AiResultCard';
import AiPlanCard from './AiPlanCard';
import AiMarkdown, { looksLikeMarkdown, toCodeFence } from './AiMarkdown';
import SparklesIcon from './SparklesIcon';
import { formatRawOutput } from '../format';
import type { AiChatMessage, AiChatReplanPayload } from '../../types';
import type { PagePlan } from '../../plan/types';
import {
  assistantAvatarCss,
  assistantBodyCss,
  assistantRowCss,
  contentCss,
  rawBadgeCss,
  rawBlockCss,
  rawCss,
  rawHeaderCss,
  rawNoteCss,
  reasoningHintCss,
  statusDotCss,
  statusErrorCss,
  statusLineCss,
  statusSpinnerCss,
  thinkingCss,
  userRowCss,
} from '../styles';

/**
 * 单条消息：用户右侧气泡；助手为「规划卡片 → 阶段提示 → 思考过程 → 正文 → 结果卡片」。
 * 规划卡片放在最上面：确认规划后卡片才是主内容，思考过程不该压在它前面。
 */

const MAX_RAW_CHARS = 120_000;
export default defineComponent({
  name: 'AiMessageItem',
  props: {
    message: { type: Object as PropType<AiChatMessage>, required: true },
    userAvatar: { type: String, default: '' },
    assistantAvatar: { type: String, default: '' },
    showApply: { type: Boolean, default: true },
    applyLabel: { type: String, default: '应用到画布' },
    /** 结果卡片默认展开结构代码（预览页用） */
    defaultStructureOpen: { type: Boolean, default: false },
    /** 宿主提供再规划请求时才显示入口 */
    replanEnabled: { type: Boolean, default: false },
  },
  emits: ['apply', 'retry', 'planConfirm', 'planReject', 'planReplan'],
  setup(props, { emit }) {
    const isUser = computed(() => props.message.role === 'user');

    const thinkingStatus = computed<ThinkingStatus>(() => {
      switch (props.message.status) {
        case 'planning':
        case 'streaming':
        case 'pending':
          return 'thinking';
        case 'error':
          return 'error';
        case 'cancelled':
          return 'cancel';
        default:
          return 'end';
      }
    });

    const hasReasoning = computed(() => Boolean(props.message.reasoning) || (props.message.reasoningChars ?? 0) > 0);

    // 历史消息不保留思考内容，只提示字数，避免用户以为漏渲染
    const historicalReasoningHint = computed(() => {
      if (!props.message.historical || props.message.reasoning) return '';
      const chars = props.message.reasoningChars ?? 0;
      return chars ? `本次思考 ${chars} 字（历史记录不保留思考内容）` : '';
    });

    const showThinking = computed(() => !isUser.value && !props.message.rawMode && hasReasoning.value);

    /** 规划卡片自己展示摘要与进度，等待确认 / 重新规划 / 生成中不再重复渲染气泡 */
    const planHidesContent = computed(() => {
      const state = props.message.planState;
      if (!props.message.plan || !state) return false;
      return state === 'awaiting' || state === 'replanning' || state === 'generating';
    });

    const showContentBubble = computed(() => !planHidesContent.value && Boolean(props.message.content.trim()));

    /** 阶段提示：流式期间给人一个明确的「正在做什么」，不再只靠气泡里的点 */
    const phase = computed(() => {
      const message = props.message;
      if (isUser.value) return null;
      if (message.status === 'error') return { text: '生成失败', kind: 'error' as const };
      if (message.status === 'cancelled') return { text: '已停止生成', kind: 'muted' as const };
      if (message.planState === 'replanning') return { text: '正在根据补充信息重新规划…', kind: 'active' as const };
      if (message.planState === 'generating') return { text: '正在按规划生成页面…', kind: 'active' as const };
      if (message.status === 'planning') return { text: '正在理解需求，制定实现规划…', kind: 'active' as const };
      if (message.status === 'pending') return { text: '准备中…', kind: 'active' as const };
      if (message.status === 'streaming') return { text: '正在生成页面结构…', kind: 'active' as const };
      return null;
    });

    /**
     * 生成结束后才交给 Markdown 渲染：流式中是纯文本（解析器体积大，逐帧重排无意义）；
     * 内容里没有 Markdown 记号时也保持纯文本，避免为一句普通回复加载解析器。
     */
    const renderMarkdown = computed(() => {
      const message = props.message;
      if (isUser.value || message.rawMode) return false;
      if (message.status !== 'done') return false;
      return looksLikeMarkdown(message.content);
    });

    const rawOutput = computed(() => formatRawOutput(props.message.content));
    /** 裸 JSON / 带语言的围栏交给 XMarkdown 的代码块，能高亮、能复制、带行号 */
    const rawUsesCodeBlock = computed(
      () => Boolean(rawOutput.value.text) && (rawOutput.value.isJson || Boolean(rawOutput.value.language)),
    );
    /** shiki 一次性吃下超大 JSON 会明显卡顿，超出后只展示前一段 */
    const rawTruncated = computed(() => rawOutput.value.text.length > MAX_RAW_CHARS);
    const rawFence = computed(() =>
      toCodeFence(rawOutput.value.text.slice(0, MAX_RAW_CHARS), rawOutput.value.language || 'text'),
    );

    const showResultCard = computed(() => {
      if (isUser.value || props.message.rawMode) return false;
      return Boolean(
        props.message.validation ||
        props.message.done ||
        props.message.error ||
        props.message.applyError ||
        props.message.applied,
      );
    });

    return () => {
      const message = props.message;

      if (isUser.value) {
        return (
          <div class={userRowCss}>
            <Bubble placement="end" avatar={props.userAvatar} shape="corner" maxWidth="100%" variant="filled">
              {{
                content: () => <div class={contentCss}>{message.content}</div>,
              }}
            </Bubble>
          </div>
        );
      }

      const renderContent = () => {
        if (message.rawMode) {
          if (!rawUsesCodeBlock.value) return <pre class={rawCss}>{message.content}</pre>;
          return (
            <div class={rawBlockCss}>
              <div class={rawHeaderCss}>
                <span class={rawBadgeCss}>原始输出</span>
                <span>{rawOutput.value.isJson ? 'JSON 已格式化，但结构解析失败' : '模型未按约定格式返回'}</span>
              </div>
              <AiMarkdown
                markdown={rawFence.value}
                codeMaxHeight="420px"
                enableCodeLineNumber={rawOutput.value.isJson}
              />
              <div class={rawNoteCss}>
                {rawTruncated.value ? `输出较大，仅展示前 ${MAX_RAW_CHARS} 个字符；` : ''}
                这份输出无法应用到画布，可以重试或补充描述后重新发送。
              </div>
            </div>
          );
        }
        if (renderMarkdown.value) return <AiMarkdown markdown={message.content} codeMaxHeight="360px" />;
        return <div class={contentCss}>{message.content}</div>;
      };

      return (
        <div class={assistantRowCss}>
          <span class={assistantAvatarCss} aria-hidden="true">
            <SparklesIcon />
          </span>
          <div class={assistantBodyCss}>
            {message.plan ? (
              <AiPlanCard
                plan={message.plan}
                state={message.planState || 'awaiting'}
                disabled={Boolean(message.historical)}
                replanEnabled={props.replanEnabled}
                onConfirm={(plan: PagePlan) => emit('planConfirm', message, plan)}
                onReject={() => emit('planReject', message)}
                onReplan={(payload: AiChatReplanPayload) => emit('planReplan', message, payload)}
              />
            ) : null}

            {phase.value ? (
              <div class={`${statusLineCss} ${phase.value.kind === 'error' ? statusErrorCss : ''}`}>
                {phase.value.kind === 'active' ? (
                  <span class={statusSpinnerCss} aria-hidden="true" />
                ) : (
                  <span class={statusDotCss} aria-hidden="true" />
                )}
                <span>{phase.value.text}</span>
              </div>
            ) : null}

            {showThinking.value ? (
              <Thinking
                class={thinkingCss}
                content={message.reasoning || ''}
                status={thinkingStatus.value}
                modelValue={message.reasoningOpen ?? false}
                autoCollapse
                onUpdate:modelValue={(value: boolean) => {
                  message.reasoningOpen = value;
                }}
              />
            ) : null}

            {historicalReasoningHint.value ? <div class={reasoningHintCss}>{historicalReasoningHint.value}</div> : null}

            {showContentBubble.value ? (
              <Bubble placement="start" avatar={props.assistantAvatar} shape="corner" maxWidth="100%" noStyle>
                {{
                  content: renderContent,
                }}
              </Bubble>
            ) : null}

            {showResultCard.value ? (
              <AiResultCard
                message={message}
                applyLabel={props.applyLabel}
                showApply={props.showApply}
                defaultStructureOpen={props.defaultStructureOpen}
                onApply={() => emit('apply')}
                onRetry={() => emit('retry')}
              />
            ) : null}
          </div>
        </div>
      );
    };
  },
});
