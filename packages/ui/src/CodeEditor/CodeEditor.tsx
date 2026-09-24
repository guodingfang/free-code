import { defineComponent, ref, watch, onMounted, onUnmounted } from 'vue';
import * as monaco from 'monaco-editor';
import { editor } from 'monaco-editor';
import { css } from '@emotion/css';
import { useDark } from '@vueuse/core';
import { Maximize2 } from '@free-code/icons';
import CodeEditorDialog from './CodeEditorDialog';

const wrapClass = css({
  position: 'relative',
  '&:hover .code-editor-expand': {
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
  // background: 'rgba(64, 158, 255, 0.9)',
  color: '#fff',
  cursor: 'pointer',
  boxShadow: '0 2px 6px rgba(0, 0, 0, 0.2)',
  opacity: 0,
  pointerEvents: 'none',
  transition: 'opacity 0.2s',
  '&:hover': {
    background: '#409eff',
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
  setup: (props, { emit }) => {
    const editorContainer = ref();
    const dialogRef = ref<{ openDialog: () => void }>();
    const isDark = useDark();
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
