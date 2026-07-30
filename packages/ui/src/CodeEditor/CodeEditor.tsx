import { defineComponent, ref, watch, onMounted, onUnmounted } from 'vue';
import * as monaco from 'monaco-editor';
import { editor } from 'monaco-editor';
import { css } from '@emotion/css';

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
  },
  emits: ['update:modelValue'],
  setup: (props, { emit }) => {
    const editorContainer = ref();
    let editor: editor.IStandaloneCodeEditor | null = null;
    let contentDisposable: monaco.IDisposable | null = null;

    const createEditor = () => {
      editor = monaco.editor.create(editorContainer.value, {
        value: props.modelValue,
        language: props.language,
        minimap: {
          enabled: false,
        },
        formatOnType: true, // 开启类型时格式化
        formatOnPaste: true, // 开启粘贴时格式化
        colorDecorators: true, //颜色装饰器
        readOnly: false, //是否开启已读功能
        theme: 'vs-light', //主题
        // theme: 'vs-dark', //主题
        automaticLayout: true, // 辑器大小自适应
      });
    };

    const changeEditor = () => {
      contentDisposable = editor?.onDidChangeModelContent(() => {
        const updatedValue = editor?.getValue();
        console.log('🔵 CodeEditor emit update:modelValue', updatedValue?.substring(0, 50));
        emit('update:modelValue', updatedValue);
      }) ?? null;
    };

    onMounted(() => {
      createEditor();
      changeEditor();
    });
    watch(
      () => props.modelValue,
      (newVal) => {
        if (editor && newVal !== editor.getValue()) {
          editor.setValue(newVal);
        }
      },
    );
    onUnmounted(() => {
      contentDisposable?.dispose();
      contentDisposable = null;
      if (editor) {
        editor.dispose();
      }
    });
    return () => {
      return <div class={css({ width: props.width, height: props.height })} ref={editorContainer}></div>;
    };
  },
});
