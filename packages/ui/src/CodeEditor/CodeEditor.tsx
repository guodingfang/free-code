import { defineComponent, ref } from 'vue';
import { useTheme } from '../Themes';
import CodeEditorDialog from './CodeEditorDialog';
import ExpandButton from './components/ExpandButton';
import { useMonacoEditor } from './composables/useMonacoEditor';
import { editorSizeClass, wrapClass } from './styles';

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
    const editorContainer = ref<HTMLElement>();
    const dialogRef = ref<{ openDialog: () => void }>();
    // 主题用共享的 isDark，不用 vueuse 的 useDark()：
    // 后者只在初始化时读 localStorage，主题切换是同标签页写入，
    // useStorage 监听不到（storage 事件只在其它标签页触发），表现就是必须刷新才换主题。
    const { isDark } = useTheme();

    const { insertAtCursor } = useMonacoEditor({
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

    expose({ insertAtCursor });

    return () => (
      <div ref={editorContainer} class={[wrapClass, editorSizeClass(props.width, props.height)]}>
        {props.expandable ? (
          <>
            <ExpandButton onOpen={openDialog} />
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
  },
});
