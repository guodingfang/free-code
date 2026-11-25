import { computed, defineComponent, useId } from 'vue';
import type { CSSProperties } from 'vue';
import { MdPreview, type Themes } from 'md-editor-v3';
import { useTheme } from '@free-code/ui';
import 'md-editor-v3/lib/style.css';
import './markdown-editor.css';

/**
 * 知识库通用 Markdown 预览：md-editor 体积大，调用方一律用 `defineAsyncComponent` 加载，
 * 与正文编辑器共用同一个异步 chunk。
 */
export default defineComponent({
  name: 'KnowledgeMarkdownPreview',
  props: {
    modelValue: { type: String, default: '' },
  },
  setup(props) {
    const { isDark } = useTheme();
    const previewId = `md-preview-${useId()}`;

    const theme = computed<Themes>(() => (isDark.value ? 'dark' : 'light'));
    const codeTheme = computed(() => (isDark.value ? 'atom' : 'github'));

    const previewStyle = computed(
      () =>
        ({
          background: 'transparent',
          '--md-color': 'var(--foreground-color)',
          '--md-hover-color': 'var(--foreground-color-emphasis)',
          '--md-bk-color': 'transparent',
          '--md-bk-color-outstand': 'var(--background-color-subtle)',
          '--md-border-color': 'var(--border-color-light)',
          '--md-scrollbar-bg-color': 'var(--background-color-subtle)',
          '--md-scrollbar-thumb-color': 'var(--border-color)',
          '--md-scrollbar-thumb-hover-color': 'var(--border-color-strong)',
          '--md-scrollbar-thumb-active-color': 'var(--border-color-strong)',
        }) as CSSProperties,
    );

    return () => (
      <MdPreview
        id={previewId}
        class="fc-markdown-editor"
        modelValue={props.modelValue}
        language="zh-CN"
        theme={theme.value}
        previewTheme="default"
        codeTheme={codeTheme.value}
        noMermaid
        noKatex
        noEcharts
        style={previewStyle.value}
      />
    );
  },
});
