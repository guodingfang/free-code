import { computed, defineComponent, nextTick, ref, watch } from 'vue';
import { css, keyframes } from '@emotion/css';
import { aiTokens } from '../../styles/tokens';
import SparklesIcon from './SparklesIcon';

export type AiThinkingStatus = 'start' | 'thinking' | 'end' | 'error' | 'cancel';

const pulse = keyframes({
  '0%, 100%': { opacity: 0.45, transform: 'scale(0.92)' },
  '50%': { opacity: 1, transform: 'scale(1)' },
});

const blink = keyframes({
  '0%, 49%': { opacity: 1 },
  '50%, 100%': { opacity: 0 },
});

const fadeIn = keyframes({
  from: { opacity: 0, transform: 'translateY(-2px)' },
  to: { opacity: 1, transform: 'none' },
});

const triggerCss = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  maxWidth: '100%',
  margin: '0 0 0 -5px',
  padding: '2px 6px',
  border: 'none',
  borderRadius: 6,
  background: 'transparent',
  cursor: 'pointer',
  fontFamily: 'inherit',
  fontSize: 12,
  lineHeight: '18px',
  color: aiTokens.textSecondary,
  transition: 'background-color 0.15s ease, color 0.15s ease',
  '&:hover': {
    background: aiTokens.subtle,
    color: aiTokens.textPrimary,
  },
  '&:disabled': {
    cursor: 'default',
    '&:hover': {
      background: 'transparent',
      color: aiTokens.textSecondary,
    },
  },
  '&:focus-visible': {
    outline: `2px solid ${aiTokens.primary}`,
    outlineOffset: 1,
  },
});

const iconCss = css({
  display: 'inline-flex',
  flexShrink: 0,
  color: aiTokens.textDisabled,
});

const iconActiveCss = css({
  color: aiTokens.primary,
  animation: `${pulse} 1.8s ease-in-out infinite`,
});

const labelCss = css({
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

const labelActiveCss = css({
  color: aiTokens.textPrimary,
  fontWeight: 500,
});

const dotsCss = css({
  '&::after': {
    content: '"…"',
    display: 'inline-block',
    width: '1em',
    textAlign: 'left',
    animation: `${pulse} 1.4s ease-in-out infinite`,
  },
});

const metaCss = css({
  flexShrink: 0,
  color: aiTokens.textDisabled,
  fontVariantNumeric: 'tabular-nums',
});

const arrowCss = css({
  display: 'inline-flex',
  flexShrink: 0,
  marginLeft: 1,
  color: aiTokens.textDisabled,
  transition: 'transform 0.18s ease',
});

const arrowOpenCss = css({
  transform: 'rotate(180deg)',
});

/** grid 0fr → 1fr 让展开/收起有动画，同时保留内容挂载（滚动位置与自动跟随都不丢） */
const bodyWrapCss = css({
  display: 'grid',
  gridTemplateRows: '0fr',
  transition: 'grid-template-rows 0.22s ease',
});

const bodyInnerCss = css({
  position: 'relative',
  minHeight: 0,
  overflow: 'hidden',
  marginLeft: 8,
  paddingLeft: 12,
  borderLeft: `2px solid ${aiTokens.border}`,
});

const contentCss = css({
  maxHeight: 240,
  overflowY: 'auto',
  paddingRight: 6,
  fontSize: 12,
  lineHeight: 1.75,
  color: aiTokens.textSecondary,
  whiteSpace: 'pre-wrap',
  wordBreak: 'break-word',
  scrollbarWidth: 'thin',
  animation: `${fadeIn} 0.18s ease`,
});

const fadeCss = css({
  position: 'absolute',
  left: 2,
  right: 2,
  bottom: 0,
  height: 22,
  pointerEvents: 'none',
  background: `linear-gradient(to bottom, transparent, ${aiTokens.surface})`,
});

const caretCss = css({
  display: 'inline-block',
  width: 6,
  height: 12,
  marginLeft: 2,
  verticalAlign: '-1px',
  borderRadius: 1,
  background: aiTokens.primary,
  animation: `${blink} 1s step-end infinite`,
});

const ChevronIcon = () => (
  <svg
    viewBox="0 0 16 16"
    width="12"
    height="12"
    fill="none"
    stroke="currentColor"
    stroke-width="1.6"
    aria-hidden="true"
  >
    <path d="M4 6l4 4 4-4" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
);

/**
 * 思考过程：默认收起，流式期间实时显示字数，完成后自动收起。
 * 展开时自动跟随滚动到底部；用户手动滚动后不再抢滚动位置。
 */
export default defineComponent({
  name: 'AiThinking',
  props: {
    content: { type: String, default: '' },
    status: { type: String as () => AiThinkingStatus, default: 'thinking' },
    /** 历史消息只保留字数、没有正文时使用 */
    chars: { type: Number, default: 0 },
    modelValue: { type: Boolean, default: false },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const contentRef = ref<HTMLElement>();
    const atBottom = ref(true);
    const userToggled = ref(false);

    const expanded = computed(() => props.modelValue);
    const active = computed(() => props.status === 'thinking' || props.status === 'start');
    const hasContent = computed(() => Boolean(props.content.trim()));
    const charCount = computed(() => (hasContent.value ? props.content.length : props.chars));
    const formattedChars = computed(() => charCount.value.toLocaleString('zh-CN'));

    const statusLabel = computed(() => {
      switch (props.status) {
        case 'start':
          return '开始思考';
        case 'error':
          return '思考遇到问题';
        case 'cancel':
          return '思考已中断';
        case 'end':
          return '已深度思考';
        default:
          return '思考中';
      }
    });

    const scrollToBottom = async () => {
      await nextTick();
      const element = contentRef.value;
      if (element) element.scrollTop = element.scrollHeight;
    };

    const onScroll = () => {
      const element = contentRef.value;
      if (!element) return;
      atBottom.value = element.scrollHeight - element.scrollTop - element.clientHeight < 24;
    };

    watch(
      () => props.content,
      () => {
        if (props.modelValue && atBottom.value) void scrollToBottom();
      },
    );

    watch(
      () => props.modelValue,
      (value) => {
        if (value && atBottom.value) void scrollToBottom();
      },
    );

    // 用户主动展开过的，结束时保持展开；没动过的自动收起，避免正文前堆一大段思考
    watch(
      () => props.status,
      (next, previous) => {
        if (next === 'end' && previous !== 'end' && props.modelValue && !userToggled.value) {
          emit('update:modelValue', false);
        }
      },
    );

    const toggle = () => {
      if (!hasContent.value) return;
      userToggled.value = true;
      emit('update:modelValue', !props.modelValue);
    };

    return () => (
      <div>
        <button
          type="button"
          class={triggerCss}
          aria-expanded={expanded.value}
          disabled={!hasContent.value}
          onClick={toggle}
        >
          <span class={[iconCss, active.value ? iconActiveCss : '']}>
            <SparklesIcon size={13} />
          </span>
          <span class={[labelCss, active.value ? labelActiveCss : '', active.value ? dotsCss : '']}>
            {statusLabel.value}
          </span>
          {charCount.value > 0 ? <span class={metaCss}>· {formattedChars.value} 字</span> : null}
          {hasContent.value ? (
            <span class={[arrowCss, expanded.value ? arrowOpenCss : '']}>
              <ChevronIcon />
            </span>
          ) : null}
        </button>

        <div
          class={bodyWrapCss}
          style={{ gridTemplateRows: expanded.value ? '1fr' : '0fr' }}
          aria-hidden={!expanded.value}
        >
          <div class={bodyInnerCss}>
            <div ref={contentRef} class={contentCss} onScroll={onScroll}>
              {props.content}
              {active.value && props.content ? <span class={caretCss} aria-hidden="true" /> : null}
            </div>
            {active.value && !atBottom.value ? <div class={fadeCss} /> : null}
          </div>
        </div>
      </div>
    );
  },
});
