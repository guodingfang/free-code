import { defineComponent, ref } from 'vue';
import { Dialog } from '../Dialog';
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
      default: 'min(1080px, 88vw)',
    },
    height: {
      type: String,
      default: '70vh',
    },
    contentHeight: {
      type: String,
      default: '74vh',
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
        <Dialog
          title={props.title}
          width={props.width}
          modelValue={visible.value}
          onUpdate:modelValue={(value: boolean) => (visible.value = value)}
          appendToBody
          autoHeight
          contentHeight={props.contentHeight}
          contentPadding="4px 10px 8px 0"
        >
          <CodeEditor
            height={props.height}
            modelValue={props.value}
            language={props.language}
            expandable={false}
            readOnly={props.readOnly}
            onUpdate:modelValue={props.onEditorChange as any}
          />
        </Dialog>
      );
    };
  },
});
