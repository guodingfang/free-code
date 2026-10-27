import { defineComponent, ref, watch, onMounted, onUnmounted } from 'vue';
import * as monaco from 'monaco-editor';
import { editor } from 'monaco-editor';
import { css } from '@emotion/css';
import { Maximize2 } from '@free-code/icons';
import { useTheme } from '../Themes';
import CodeEditorDialog from './CodeEditorDialog';

const wrapClass = css({
  position: 'relative',
  '&:hover .code-editor-expand, &:focus-within .code-editor-expand': {
    opacity: 1,
    pointerEvents: 'auto',
  },
});

const expandBtnClass = css({
  position: 'absolute',
  right: '12px',
  bottom: '12px',
  zIndex: 10,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '26px',
  height: '26px',
  padding: '4px',
  border: 'none',
  borderRadius: '6px',
  background: 'var(--primary-color)',
  color: 'var(--primary-color-foreground)',
  cursor: 'pointer',
  boxShadow: 'var(--shadow-md)',
  opacity: 0,
  pointerEvents: 'none',
  transition: 'opacity 0.2s',
  '&:hover': {
    background: 'var(--primary-color-hover)',
  },
  '&:focus-visible': {
    opacity: 1,
    pointerEvents: 'auto',
    outline: '2px solid var(--border-color-focus)',
    outlineOffset: '2px',
  },
});

export default defineComponent({
  props: {
    modelValue: {
      type: String,
      default: '',
    },
    language: {
      type: String,
      default: 'json',
    },
    width: {
      type: String,
      default: '100%',
    },
    height: {
      type: String,
      default: '100%',
    },
    title: {
      type: String,
      default: '编辑数据',
    },
    /** 是否显示右下角「展开」悬浮按钮，false 时不渲染按钮与弹窗（用于弹窗内的编辑器） */
    expandable: {
      type: Boolean,
      default: true,
    },
    /** 只读模式：禁止编辑（同时作用于展开弹窗编辑器） */
    readOnly: {
      type: Boolean,
      default: false,
    },
  },
  emits: ['update:modelValue'],
  setup: (props, { emit, expose }) => {
    const editorContainer = ref();
    const dialogRef = ref<{ openDialog: () => void }>();
    // 主题用共享的 isDark，不用 vueuse 的 useDark()：
    // 后者只在初始化时读 localStorage，主题切换是同标签页写入，
    // useStorage 监听不到（storage 事件只在其它标签页触发），表现就是必须刷新才换主题。
    const { isDark } = useTheme();
    let editor: editor.IStandaloneCodeEditor | null = null;
    let contentDisposable: monaco.IDisposable | null = null;

    const getTheme = () => (isDark.value ? 'vs-dark' : 'vs-light');

    const createEditor = () => {
      editor = monaco.editor.create(editorContainer.value, {
        value: props.modelValue,
        language: props.language,
        minimap: {
          enabled: false,
        },
        formatOnType: !props.readOnly,
        formatOnPaste: !props.readOnly,
        colorDecorators: true,
        readOnly: props.readOnly,
        theme: getTheme(),
        automaticLayout: true,
      });
    };

    const changeEditor = () => {
      contentDisposable =
        editor?.onDidChangeModelContent(() => {
          const updatedValue = editor?.getValue();
          emit('update:modelValue', updatedValue);
        }) ?? null;
    };

    onMounted(() => {
      createEditor();
      changeEditor();
    });
    watch(
      () => props.modelValue,
      (newValue) => {
        if (editor && newValue !== editor.getValue()) {
          editor.setValue(newValue);
        }
      },
    );
    watch(
      () => props.readOnly,
      (isReadOnly) => {
        editor?.updateOptions({ readOnly: isReadOnly, formatOnType: !isReadOnly, formatOnPaste: !isReadOnly });
      },
    );
    // language 只在 create 时传给 monaco，运行期切换必须显式改 model —— 否则宿主切「常量/表达式」
    // 时高亮与诊断不会跟着变（仍按 json 报错）。
    watch(
      () => props.language,
      (language) => {
        const model = editor?.getModel();
        if (model) monaco.editor.setModelLanguage(model, language);
      },
    );
    watch(isDark, () => {
      monaco.editor.setTheme(getTheme());
    });
    onUnmounted(() => {
      contentDisposable?.dispose();
      contentDisposable = null;
      if (editor) {
        editor.dispose();
      }
    });

    const openDialog = () => {
      dialogRef.value?.openDialog();
    };

    /**
     * 在光标处插入文本（供「可用变量」面板点击插入用）。
     * 用 monaco 的 'type' 触发器而非直接改 model：走编辑器自身的输入路径，
     * 撤销栈、自动闭合括号、onDidChangeModelContent → emit('update:modelValue') 都是自然行为。
     */
    const insertAtCursor = (text: string) => {
      if (!editor || props.readOnly) return;
      editor.focus();
      editor.trigger('insert-variable', 'type', { text });
    };

    expose({ insertAtCursor });

    return () => {
      return (
        <div ref={editorContainer} class={[wrapClass, css({ width: props.width, height: props.height })]}>
          {props.expandable ? (
            <>
              <button
                type="button"
                class={[expandBtnClass, 'code-editor-expand']}
                title="编辑 / 查看"
                onClick={openDialog}
              >
                <Maximize2 size={14} />
              </button>
              <CodeEditorDialog
                ref={dialogRef}
                height="60vh"
                title={props.title}
                value={props.modelValue}
                language={props.language}
                readOnly={props.readOnly}
                onEditorChange={(value: any) => emit('update:modelValue', value)}
              />
            </>
          ) : null}
        </div>
      );
    };
  },
});
