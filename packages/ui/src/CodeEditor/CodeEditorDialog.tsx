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
          modelValue={visible.value}
          onClose={() => {
            visible.value = false;
          }}
        >
          <CodeEditor modelValue={props.value} language={props.language} onUpdate:modelValue={props.onEditorChange as any} />
        </ElDialog>
      );
    };
  },
});
