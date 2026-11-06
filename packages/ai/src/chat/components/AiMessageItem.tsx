import { computed, defineComponent, PropType } from 'vue';
import { Bubble, Thinking } from 'vue-element-plus-x';
import type { ThinkingStatus } from 'vue-element-plus-x/types/Thinking';
import AiResultCard from './AiResultCard';
import AiPlanCard from './AiPlanCard';
import AiMarkdown, { looksLikeMarkdown } from './AiMarkdown';
import SparklesIcon from './SparklesIcon';
import type { AiChatMessage, AiChatReplanPayload } from '../../types';
import type { PagePlan } from '../../plan/types';
import {
  assistantAvatarCss,
  assistantBodyCss,
  assistantRowCss,
  contentCss,
  rawCss,
  reasoningHintCss,
  thinkingCss,
  userRowCss,
} from '../styles';

/**
 * 单条消息：用户右侧气泡；助手为思考过程 + 气泡 + 结果卡片。
 * 只做展示，思考块展开状态通过 update:modelValue 回写，流式结束后仍可手动展开查看。
 */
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
    const showLoading = computed(
      () =>
        (props.message.status === 'streaming' ||
          props.message.status === 'pending' ||
          props.message.status === 'planning') &&
        !props.message.content &&
        !props.message.reasoning,
    );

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

      return (
        <div class={assistantRowCss}>
          <span class={assistantAvatarCss} aria-hidden="true">
            <SparklesIcon />
          </span>
          <div class={assistantBodyCss}>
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

            <Bubble
              placement="start"
              avatar={props.assistantAvatar}
              shape="corner"
              maxWidth="100%"
              noStyle
              loading={showLoading.value}
            >
              {{
                content: () =>
                  message.rawMode ? (
                    <pre class={rawCss}>{message.content}</pre>
                  ) : renderMarkdown.value ? (
                    <AiMarkdown markdown={message.content} codeMaxHeight="360px" />
                  ) : (
                    <div class={contentCss}>{message.content}</div>
                  ),
              }}
            </Bubble>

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
