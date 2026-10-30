import { onMounted, onUnmounted, watch, type Ref } from 'vue';
import * as monaco from 'monaco-editor';
import { editor } from 'monaco-editor';

export interface MonacoEditorOptions {
  container: Ref<HTMLElement | undefined>;
  modelValue: () => string;
  language: () => string;
  readOnly: () => boolean;
  isDark: () => boolean;
  onChange: (value: string) => void;
}

export interface MonacoEditorApi {
  insertAtCursor: (text: string) => void;
  /** 格式化整篇文档，返回内容是否真的发生了变化（没有 provider 的语言不会变） */
  formatDocument: () => Promise<boolean>;
  /** 把焦点交还编辑器：工具条按钮点击后会抢走焦点，不还回去用户接着打字会打空 */
  focus: () => void;
}

// monaco 实例的创建、外部值/模式同步与销毁；宿主只负责布局与「展开」入口。
export function useMonacoEditor(options: MonacoEditorOptions): MonacoEditorApi {
  let editorInstance: editor.IStandaloneCodeEditor | null = null;
  let contentDisposable: monaco.IDisposable | null = null;

  const getTheme = () => (options.isDark() ? 'vs-dark' : 'vs-light');

  const createEditor = () => {
    editorInstance = monaco.editor.create(options.container.value!, {
      value: options.modelValue(),
      language: options.language(),
      minimap: {
        enabled: false,
      },
      formatOnType: !options.readOnly(),
      formatOnPaste: !options.readOnly(),
      colorDecorators: true,
      readOnly: options.readOnly(),
      theme: getTheme(),
      automaticLayout: true,
    });
  };

  const changeEditor = () => {
    contentDisposable =
      editorInstance?.onDidChangeModelContent(() => {
        const updatedValue = editorInstance?.getValue();
        options.onChange(updatedValue ?? '');
      }) ?? null;
  };

  onMounted(() => {
    createEditor();
    changeEditor();
  });
  watch(options.modelValue, (newValue) => {
    if (editorInstance && newValue !== editorInstance.getValue()) {
      editorInstance.setValue(newValue);
    }
  });
  watch(options.readOnly, (isReadOnly) => {
    editorInstance?.updateOptions({ readOnly: isReadOnly, formatOnType: !isReadOnly, formatOnPaste: !isReadOnly });
  });
  // language 只在 create 时传给 monaco，运行期切换必须显式改 model，否则高亮与诊断不会跟着变（仍按 json 报错）。
  watch(options.language, (language) => {
    const model = editorInstance?.getModel();
    if (model) monaco.editor.setModelLanguage(model, language);
  });
  watch(options.isDark, () => {
    monaco.editor.setTheme(getTheme());
  });
  onUnmounted(() => {
    contentDisposable?.dispose();
    contentDisposable = null;
    if (editorInstance) {
      editorInstance.dispose();
    }
  });

  // 在光标处插入文本：走 monaco 的 'type' 触发器而非直接改 model，
  // 撤销栈、自动闭合括号、onDidChangeModelContent → emit 都保持自然行为。
  const insertAtCursor = (text: string) => {
    if (!editorInstance || options.readOnly()) return;
    editorInstance.focus();
    editorInstance.trigger('insert-variable', 'type', { text });
  };

  // 格式化走 editor.action.formatDocument：json/css/html 有整文档 provider，javascript/typescript 由 monaco
  // 包一层 synthetic formatter；sql 等无 provider 的语言内容不变，返回 false 让宿主决定是否提示。
  const formatDocument = async () => {
    if (!editorInstance || options.readOnly()) return false;
    const action = editorInstance.getAction('editor.action.formatDocument');
    if (!action) return false;
    const before = editorInstance.getValue();
    await action.run();
    return editorInstance.getValue() !== before;
  };

  const focus = () => {
    editorInstance?.focus();
  };

  return { insertAtCursor, formatDocument, focus };
}
