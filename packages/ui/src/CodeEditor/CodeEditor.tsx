import { defineComponent, ref, watch, onMounted, onUnmounted } from 'vue';
import * as monaco from 'monaco-editor';
import { editor } from 'monaco-editor';
import { css } from '@emotion/css';
import { useDark } from '@vueuse/core';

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
        formatOnType: true,
        formatOnPaste: true,
        colorDecorators: true,
        readOnly: false,
        theme: getTheme(),
        automaticLayout: true,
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
    return () => {
      return <div class={css({ width: props.width, height: props.height })} ref={editorContainer}></div>;
    };
  },
});
