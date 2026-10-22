import { defineComponent, ref } from 'vue';
import { ElDrawer } from 'element-plus';
import CodeEditor from './CodeEditor';
import { css } from '@emotion/css';

export default defineComponent({
  props: {
    language: {
      type: String,
      default: 'json',
    },
    onEditorChange: {
      type: Function,
      default: null,
    },
    onClose: {
      type: Function,
      default: null,
    },
  },
  setup: (props, { expose }) => {
    const visible = ref(false);
    const codeValue = ref('');
    const openDialog = (value: any) => {
      visible.value = true;
      codeValue.value = value;
    };
    expose({
      openDialog,
    });

    return () => {
      return (
        <>
          <ElDrawer
            class={css({
              '.el-drawer__body': {
                padding: 0,
              },
            })}
            title="代码编辑"
            size="50%"
            append-to-body
            modelValue={visible.value}
            onClose={() => {
              visible.value = false;
              props?.onClose();
            }}
          >
            {visible.value ? (
              <CodeEditor
                height="100%"
                modelValue={codeValue.value}
                language={props.language}
                onUpdate:modelValue={props.onEditorChange as any}
              />
            ) : null}
          </ElDrawer>
        </>
      );
    };
  },
});
