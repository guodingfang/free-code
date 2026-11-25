import { computed, defineComponent, useId } from 'vue';
import type { CSSProperties } from 'vue';
import { MdEditor, type Themes, type ToolbarNames } from 'md-editor-v3';
import { useTheme } from '@free-code/ui';
import 'md-editor-v3/lib/style.css';
import '../../components/markdown-editor.css';

// 工具栏不含 fullscreen：它会在点击时从 CDN 拉 screenfull；pageFullscreen 用组件自身的页面内全屏。
const TOOLBARS: ToolbarNames[] = [
  'title',
  'bold',
  'italic',
  'strikeThrough',
  'quote',
  'unorderedList',
  'orderedList',
  'task',
  'code',
  'codeRow',
  'link',
  'table',
  '-',
  'revoke',
  'next',
  '-',
  'preview',
  'pageFullscreen',
];

/**
 * 文档正文 Markdown 编辑器；只在弹框打开时经 defineAsyncComponent 加载，JS 与 CSS 都不进列表首屏。
 */
export default defineComponent({
  name: 'MarkdownBodyEditor',
  props: {
    modelValue: { type: String, default: '' },
    placeholder: { type: String, default: '' },
    disabled: { type: Boolean, default: false },
    height: { type: String, default: 'clamp(280px, 42vh, 420px)' },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const { isDark } = useTheme();
    const editorId = `md-body-${useId()}`;

    const theme = computed<Themes>(() => (isDark.value ? 'dark' : 'light'));
    const codeTheme = computed(() => (isDark.value ? 'atom' : 'github'));

    const editorStyle = computed(
      () =>
        ({
          height: props.height,
          borderRadius: 'var(--border-radius)',
          '--md-color': 'var(--foreground-color)',
          '--md-hover-color': 'var(--foreground-color-emphasis)',
          '--md-bk-color': 'var(--background-color)',
          '--md-bk-color-outstand': 'var(--background-color-subtle)',
          '--md-bk-hover-color': 'var(--background-color-hover)',
          '--md-border-color': 'var(--border-color-light)',
          '--md-border-hover-color': 'var(--border-color-strong)',
          '--md-border-active-color': 'var(--border-color-focus)',
          '--md-modal-mask': 'var(--overlay-color)',
          '--md-scrollbar-bg-color': 'var(--background-color-subtle)',
          '--md-scrollbar-thumb-color': 'var(--border-color)',
          '--md-scrollbar-thumb-hover-color': 'var(--border-color-strong)',
          '--md-scrollbar-thumb-active-color': 'var(--border-color-strong)',
        }) as CSSProperties,
    );

    return () => (
      <MdEditor
        id={editorId}
        class="fc-markdown-editor"
        modelValue={props.modelValue}
        onChange={(value: string) => emit('update:modelValue', value)}
        language="zh-CN"
        theme={theme.value}
        preview={false}
        previewTheme="default"
        codeTheme={codeTheme.value}
        toolbars={TOOLBARS}
        footers={[]}
        disabled={props.disabled}
        placeholder={props.placeholder}
        noMermaid
        noKatex
        noEcharts
        noUploadImg
        noPrettier
        style={editorStyle.value}
      />
    );
  },
});
