import { defineComponent, ref } from 'vue';
import { ElDialog } from 'element-plus';
import CodeEditor from './CodeEditor';

export default defineComponent({
  props: {
    title: {
      type: String,
      default: '代码',
    },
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
      default: '60%',
    },
    height: {
      type: String,
      default: '420px',
    },
    readOnly: {
      type: Boolean,
      default: false,
    },
    onEditorChange: {
      type: Function,
      default: null,
    },
  },
  setup(props, { expose }) {
    const visible = ref(false);
    const openDialog = () => {
      visible.value = true;
    };
    expose({
      openDialog,
    });

    return () => {
      return (
        <ElDialog
          title={props.title}
          width={props.width}
          modelValue={visible.value}
          onClose={() => {
            visible.value = false;
          }}
        >
          <CodeEditor
            height={props.height}
            modelValue={props.value}
            language={props.language}
            expandable={false}
            readOnly={props.readOnly}
            onUpdate:modelValue={props.onEditorChange as any}
          />
        </ElDialog>
      );
    };
  },
});
