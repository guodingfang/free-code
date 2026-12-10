import { defineComponent, ref } from 'vue';
import { ElMessage } from 'element-plus';
import { useTheme } from '../Themes';
import CodeEditorDialog from './CodeEditorDialog';
import ExpandButton from './components/ExpandButton';
import FormatButton from './components/FormatButton';
import { useMonacoEditor } from './composables/useMonacoEditor';
import { editorSizeClass, toolbarClass, wrapClass } from './styles';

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
    /** 是否显示格式化按钮；纯文本 / DSL 没有格式化 provider 时关掉，避免点了只弹提示 */
    showFormat: {
      type: Boolean,
      default: true,
    },
  },
  emits: ['update:modelValue'],
  setup: (props, { emit, expose, slots }) => {
    const editorContainer = ref<HTMLElement>();
    const dialogRef = ref<{ openDialog: () => void }>();
    // 用共享的 isDark 而非 useDark()：后者只在初始化时读 localStorage，同标签页切换主题不触发 storage 事件。
    const { isDark } = useTheme();

    const { insertAtCursor, formatDocument, focus } = useMonacoEditor({
      container: editorContainer,
      modelValue: () => props.modelValue,
      language: () => props.language,
      readOnly: () => props.readOnly,
      isDark: () => isDark.value,
      onChange: (value) => emit('update:modelValue', value),
    });

    const openDialog = () => {
      dialogRef.value?.openDialog();
    };

    /** 格式化没有产生改动 = 内容本就规整，或该语言没有格式化 provider（如 sql） */
    const handleFormat = async () => {
      const changed = await formatDocument();
      // 点按钮会把焦点从编辑器挪走，格式化完还回去，用户可以直接接着写
      focus();
      if (!changed) ElMessage.warning('没有可格式化的改动（该语言可能不支持格式化）');
    };

    expose({ insertAtCursor, formatDocument });

    return () => (
      <div ref={editorContainer} class={[wrapClass, editorSizeClass(props.width, props.height)]}>
        {/* 宿主可通过 toolbar 插槽追加自己的悬浮按钮（如变量弹框的日期工具箱）；有插槽时也要渲染工具条 */}
        {props.expandable || (!props.readOnly && props.showFormat) || slots.toolbar ? (
          <div class={[toolbarClass, 'code-editor-toolbar'].join(' ')}>
            {slots.toolbar?.()}
            {props.readOnly || !props.showFormat ? null : <FormatButton onFormat={handleFormat} />}
            {props.expandable ? <ExpandButton onOpen={openDialog} /> : null}
          </div>
        ) : null}
        {props.expandable ? (
          <CodeEditorDialog
            ref={dialogRef}
            height="70vh"
            contentHeight="74vh"
            title={props.title}
            value={props.modelValue}
            language={props.language}
            readOnly={props.readOnly}
            onEditorChange={(value: any) => emit('update:modelValue', value)}
          />
        ) : null}
      </div>
    );
  },
});
