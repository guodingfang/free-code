import {
  computed,
  defineAsyncComponent,
  defineComponent,
  onBeforeUnmount,
  onMounted,
  PropType,
  ref,
  shallowRef,
} from 'vue';
import { css } from '@emotion/css';
import type { MarkdownLocalePartial } from 'x-markdown-vue';
import { aiTokens } from '../styles';

/**
 * Markdown 渲染（x-markdown-vue 的轻封装）。
 *
 * 解析器 + shiki + mermaid 加起来体积很大，所以组件本身走 `defineAsyncComponent`：
 * 只有真正渲染 Markdown 时才拉取对应的 chunk，纯文本回复不会触发。
 * 样式入口 `x-markdown-vue/style` 也放在同一个 loader 里，跟着异步 chunk 按需加载。
 */

/** 渲染器的 zh-CN 文案随组件异步加载，避免静态 import 把主包拽回来 */
const markdownLocale = shallowRef<MarkdownLocalePartial | undefined>(undefined);

const MarkdownRenderer = defineAsyncComponent(async () => {
  const [module] = await Promise.all([import('x-markdown-vue'), import('x-markdown-vue/style')]);
  markdownLocale.value = module.zhCN;
  return module.MarkdownRenderer;
});

const monoFont = 'var(--font-family-mono, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace)';

/**
 * 渲染器根节点自带内联的背景 / 文字色 / 16px padding，
 * 内联样式只能靠 `!important` 覆盖；这里改用 attrs 透传 `style`（组件把 attrs 展开在内联样式之后），
 * 既不用 !important，也能让暗色主题继续由 token 承担。
 */
const rendererStyle = {
  backgroundColor: 'transparent',
  color: aiTokens.textPrimary,
  padding: '0',
  fontSize: 'inherit',
};

/**
 * 渲染器只负责把 Markdown 转成 HTML 结构，不带正文排版样式。
 * 这里统一接回仓库 token（颜色一律走 CSS 变量，组件不内置深色配色）。
 */
const markdownCss = css({
  fontSize: 14,
  lineHeight: 1.75,
  color: aiTokens.textPrimary,
  wordBreak: 'break-word',
  overflowWrap: 'anywhere',

  '& .x-md-renderer > :last-child': {
    marginBottom: 0,
  },
  '& .x-md-core > :first-child': {
    marginTop: 0,
  },
  '& .x-md-core > :last-child': {
    marginBottom: 0,
  },

  '& p': {
    margin: '0 0 10px',
  },
  '& h1, & h2, & h3, & h4, & h5, & h6': {
    margin: '16px 0 8px',
    fontWeight: 600,
    lineHeight: 1.45,
    color: aiTokens.textEmphasis,
  },
  '& h1': { fontSize: 18 },
  '& h2': { fontSize: 16 },
  '& h3': { fontSize: 15 },
  '& h4, & h5, & h6': { fontSize: 14 },

  '& ul, & ol': {
    margin: '0 0 10px',
    paddingLeft: 22,
  },
  '& li': {
    margin: '2px 0',
  },
  '& li > p': {
    margin: 0,
  },
  '& a': {
    color: aiTokens.primary,
    textDecoration: 'none',
  },
  '& a:hover': {
    textDecoration: 'underline',
  },
  '& strong': {
    fontWeight: 600,
    color: aiTokens.textEmphasis,
  },
  '& hr': {
    margin: '12px 0',
    border: 'none',
    borderTop: `1px solid ${aiTokens.border}`,
  },

  '& blockquote': {
    margin: '0 0 10px',
    padding: '6px 12px',
    borderRadius: 8,
    borderLeft: `3px solid ${aiTokens.borderStrong}`,
    background: aiTokens.subtle,
    color: aiTokens.textSecondary,
  },
  '& blockquote > :last-child': {
    marginBottom: 0,
  },

  '& .x-md-renderer table': {
    display: 'block',
    width: '100%',
    margin: '0 0 10px',
    overflowX: 'auto',
    borderCollapse: 'collapse',
    fontSize: 13,
  },
  '& .x-md-renderer th, & .x-md-renderer td': {
    padding: '6px 10px',
    border: `1px solid ${aiTokens.border}`,
    textAlign: 'left',
  },
  '& .x-md-renderer th': {
    background: aiTokens.subtle,
    fontWeight: 600,
    color: aiTokens.textEmphasis,
  },
  '& img': {
    maxWidth: '100%',
    borderRadius: 8,
  },

  // 代码块：组件自带黑底/白底配色，这里接回 token；标题栏的复制、折叠按钮保留。
  // `--dark` 变体与组件自身的 `.x-md-code-block.x-md-code-block--dark[data-v-*]` 权重相同，
  // 谁后注入谁赢，所以暗色规则再加一层类名稳定压住。
  '& .x-md-renderer .x-md-code-block': {
    margin: '0 0 10px',
    borderRadius: 10,
    border: `1px solid ${aiTokens.border}`,
    background: aiTokens.emphasis,
  },
  '& .x-md-renderer .x-md-code-block.x-md-code-block--dark': {
    background: aiTokens.emphasis,
    borderColor: aiTokens.border,
  },
  '& .x-md-renderer .x-md-code-header': {
    padding: '6px 12px',
    background: 'transparent',
    color: aiTokens.textSecondary,
    borderBottom: `1px solid ${aiTokens.border}`,
  },
  '& .x-md-renderer .x-md-code-block--dark .x-md-code-header': {
    background: 'transparent',
    color: aiTokens.textSecondary,
  },
  '& .x-md-renderer .x-md-code-header-wrapper--sticky': {
    background: aiTokens.emphasis,
  },
  '& .x-md-renderer .x-md-code-block--dark .x-md-code-header-wrapper--sticky': {
    background: aiTokens.emphasis,
  },
  '& .x-md-renderer .x-md-code-header-wrapper--sticky .x-md-code-header': {
    background: aiTokens.emphasis,
  },
  '& .x-md-renderer .x-md-plain-pre, & .x-md-renderer .x-md-syntax-code-block pre': {
    fontSize: 12,
    lineHeight: 1.65,
  },
  '& .x-md-renderer .x-md-inline-code': {
    borderRadius: 5,
    background: aiTokens.subtle,
    fontSize: '0.92em',
    verticalAlign: 'baseline',
  },
  '& .x-md-renderer .x-md-inline-code code': {
    padding: '1px 5px',
    fontFamily: monoFont,
    color: aiTokens.textEmphasis,
  },
});

/** 只有内容里出现 Markdown 记号时才值得加载解析器，纯文本回复保持原样 */
const markdownHintPattern =
  /(^|\n)\s{0,3}(#{1,6}\s|[-*+]\s|\d+\.\s|>\s|```|~~~|\|)|`[^`\n]+`|\*\*[^*\n]+\*\*|\[[^\]\n]+\]\([^)\n]+\)/;

export function looksLikeMarkdown(text: string): boolean {
  return Boolean(text) && markdownHintPattern.test(text);
}

/** 用足够长的围栏包住代码，避免内容里自带的反引号提前收尾 */
export function toCodeFence(text: string, language = ''): string {
  let longest = 0;
  for (const match of text.matchAll(/`+/g)) {
    longest = Math.max(longest, match[0].length);
  }
  const fence = '`'.repeat(Math.max(3, longest + 1));
  return `${fence}${language}\n${text}\n${fence}`;
}

/** 跟随 `html.dark`（token 主题的挂载点）切换 shiki 的明暗主题 */
function useDarkClass() {
  const isDark = ref(false);
  let observer: MutationObserver | null = null;

  onMounted(() => {
    const element = document.documentElement;
    const read = () => {
      isDark.value = element.classList.contains('dark');
    };
    read();
    observer = new MutationObserver(read);
    observer.observe(element, { attributes: true, attributeFilter: ['class'] });
  });

  onBeforeUnmount(() => {
    observer?.disconnect();
    observer = null;
  });

  return isDark;
}

export default defineComponent({
  name: 'AiMarkdown',
  props: {
    markdown: { type: String, required: true },
    /** 代码块最大高度，超出后内部滚动 */
    codeMaxHeight: { type: String, default: '320px' },
    showCodeBlockHeader: { type: Boolean, default: true },
    stickyCodeBlockHeader: { type: Boolean, default: false },
    enableCodeLineNumber: { type: Boolean, default: false },
    enableShiki: { type: Boolean, default: true },
    enableMermaid: { type: Boolean, default: true },
    enableLatex: { type: Boolean, default: false },
    /** 模型输出当不可信内容处理：允许的 HTML 会被清洗，脚本类节点直接丢弃 */
    sanitize: { type: Boolean, default: true },
    /** 不传则跟随 html.dark */
    isDark: { type: Boolean as PropType<boolean | undefined>, default: undefined },
  },
  setup(props) {
    const detectedDark = useDarkClass();
    const isDark = computed(() => (typeof props.isDark === 'boolean' ? props.isDark : detectedDark.value));

    return () => (
      <div class={markdownCss}>
        <MarkdownRenderer
          markdown={props.markdown}
          isDark={isDark.value}
          locale={markdownLocale.value}
          style={rendererStyle}
          codeMaxHeight={props.codeMaxHeight}
          showCodeBlockHeader={props.showCodeBlockHeader}
          stickyCodeBlockHeader={props.stickyCodeBlockHeader}
          enableCodeLineNumber={props.enableCodeLineNumber}
          enableShiki={props.enableShiki}
          enableMermaid={props.enableMermaid}
          enableLatex={props.enableLatex}
          sanitize={props.sanitize}
        />
      </div>
    );
  },
});
