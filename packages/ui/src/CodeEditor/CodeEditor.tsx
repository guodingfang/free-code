import { defineComponent, ref, onMounted, onUnmounted } from 'vue';
import * as monaco from 'monaco-editor';
import { editor } from 'monaco-editor';
import { css } from '@emotion/css';

export default defineComponent({
  props: {
    value: {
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
    onChange: {
      type: Function,
      default: null,
    },
  },
  setup: (props) => {
    const editorContainer = ref();
    let editor: editor.IStandaloneCodeEditor | null = null;
    let contentDisposable: monaco.IDisposable | null = null;

    const createEditor = () => {
      editor = monaco.editor.create(editorContainer.value, {
        value: props.value,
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
        if (props?.onChange) {
          const updatedValue = editor?.getValue();
          props.onChange(updatedValue);
        }
      }) ?? null;
    };

    onMounted(() => {
      createEditor();
      changeEditor();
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
