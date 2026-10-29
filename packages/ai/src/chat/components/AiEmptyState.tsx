import { computed, defineComponent, PropType } from 'vue';
import { Prompts, Welcome } from 'vue-element-plus-x';
import { css } from '@emotion/css';
import SparklesIcon from './SparklesIcon';
import { aiTokens } from '../styles';
import type { AiChatPromptItem, AiChatWelcome } from '../../types';

// 空会话内容可能比可视区高（窄屏 / 多组示例）：外层只负责滚动，
// 内层用上下 auto margin 在放得下时居中、放不下时从顶部开始
const emptyCss = css({
  display: 'flex',
  flexDirection: 'column',
  height: '100%',
  padding: '32px 28px',
  overflowY: 'auto',
  boxSizing: 'border-box',
  '@media (max-width: 560px)': {
    padding: '24px 16px',
  },
});

const emptyInnerCss = css({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 28,
  width: '100%',
  margin: 'auto 0',
});

const welcomeIconCss = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 46,
  height: 46,
  borderRadius: 14,
  color: aiTokens.primaryForeground,
  background: `linear-gradient(135deg, ${aiTokens.primary} 0%, var(--el-color-primary-light-3, ${aiTokens.primary}) 100%)`,
  boxShadow: aiTokens.shadowSm,
});

/**
 * Welcome 的变量和间距都写在 `.elx-welcome[data-v-*]` 里（比单个类多一层属性选择器），
 * 所以这里用 `&&.elx-welcome` 抬到同元素 3 类权重，浅色蓝底和 24px 内边距才会让位。
 */
const welcomeCss = css({
  '&&.elx-welcome': {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 14,
    padding: 0,
    maxWidth: 520,
    textAlign: 'center',
    '--elx-welcome-filled-bg': 'transparent',
    '--elx-welcome-title-color': aiTokens.textEmphasis,
    '--elx-welcome-description-color': aiTokens.textSecondary,
  },
  '&&.elx-welcome.elx-welcome--borderless': {
    background: 'transparent',
    border: 'none',
  },
  '&& .elx-welcome__content': {
    alignItems: 'center',
    gap: 8,
  },
  '&& .elx-welcome__header': {
    justifyContent: 'center',
  },
  '&& .elx-welcome__title': {
    fontSize: 18,
    fontWeight: 600,
    lineHeight: '26px',
  },
  '&& .elx-welcome__description': {
    fontSize: 13,
    lineHeight: '21px',
  },
});

const promptsCss = css({
  width: '100%',
  maxWidth: 640,
  '&&.elx-prompts .elx-prompts__title': {
    marginBottom: 10,
    fontSize: 12,
    fontWeight: 500,
    lineHeight: '18px',
    color: aiTokens.textSecondary,
  },
  '&&.elx-prompts .elx-prompts__items': {
    gap: 10,
    alignItems: 'stretch',
    alignContent: 'flex-start',
    overflow: 'visible',
  },
  // 组件给每个卡片写了 height: 100%（基准容器高度不定，实测拉到 170+），这里改回内容高度。
  // box-sizing 用 border-box：flex-basis 默认是内容盒，加上 24px 内边距后两列就排不下了
  '&&.elx-prompts .elx-prompts__item': {
    flex: '1 1 220px',
    height: 'auto',
    minWidth: 0,
    boxSizing: 'border-box',
    padding: '12px 14px',
    borderRadius: 12,
    border: `1px solid ${aiTokens.border}`,
    background: aiTokens.surface,
    transition: 'border-color 0.15s ease, background-color 0.15s ease',
  },
  '&&.elx-prompts .elx-prompts__item--hovered': {
    borderColor: aiTokens.primary,
    background: 'var(--background-color-hover, rgba(0, 0, 0, 0.04))',
  },
  '&&.elx-prompts .elx-prompts__item--disabled': {
    pointerEvents: 'none',
    opacity: 0.6,
  },
  '&&.elx-prompts .elx-prompts__item-content .elx-prompts__item-label': {
    fontSize: 13,
    fontWeight: 500,
    lineHeight: '20px',
    color: aiTokens.textEmphasis,
  },
  '&&.elx-prompts .elx-prompts__item-content .elx-prompts__item-description': {
    fontSize: 12,
    lineHeight: '18px',
    color: aiTokens.textSecondary,
  },
  // 窄弹框里 220px 的基准宽度会让示例排成四行把内容撑出滚动，改小基准宽度放两列
  '@media (max-width: 560px)': {
    '&&.elx-prompts .elx-prompts__items': {
      gap: 8,
    },
    '&&.elx-prompts .elx-prompts__item': {
      flex: '1 1 140px',
      padding: '10px 12px',
    },
  },
});

/**
 * 空会话引导：Welcome + 示例问题。
 * 点击示例只回填输入框（由外层决定），不直接发送。
 */
export default defineComponent({
  name: 'AiEmptyState',
  props: {
    welcome: { type: Object as PropType<AiChatWelcome>, default: () => ({}) },
    prompts: { type: Array as PropType<AiChatPromptItem[]>, default: () => [] },
    disabled: { type: Boolean, default: false },
  },
  emits: ['select'],
  setup(props, { emit }) {
    const promptItems = computed(() =>
      props.prompts.map((item) => ({
        key: item.key,
        label: item.label,
        description: item.description,
        disabled: props.disabled,
      })),
    );

    const handleItemClick = (instance: { key: string | number }) => {
      const matched = props.prompts.find((item) => item.key === instance.key);
      if (matched) emit('select', matched);
    };

    return () => (
      <div class={emptyCss}>
        <div class={emptyInnerCss}>
          <Welcome
            class={welcomeCss}
            variant="borderless"
            title={props.welcome.title}
            description={props.welcome.description}
            v-slots={{
              image: () => (
                <span class={welcomeIconCss}>
                  <SparklesIcon size={22} />
                </span>
              ),
            }}
          />
          {promptItems.value.length ? (
            <Prompts
              class={promptsCss}
              wrap
              title="试试这样问"
              items={promptItems.value}
              onItemClick={handleItemClick}
            />
          ) : null}
        </div>
      </div>
    );
  },
});
