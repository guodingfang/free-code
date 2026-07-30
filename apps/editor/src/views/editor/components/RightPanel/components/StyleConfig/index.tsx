import { ElForm } from 'element-plus';
import { CSSProperties, defineComponent, reactive, watch } from 'vue';
import { useEditorStore, usePageStore } from '@free-code/store';
import { parseStyle } from '@free-code/utils';
import StyleRender from './Render';

const syncStyle = (
  editorStore: ReturnType<typeof useEditorStore>,
  pageStore: ReturnType<typeof usePageStore>,
  scopeCss: string,
  formData: CSSProperties,
) => {
  const targetId = editorStore.selectedElement?.id;
  const cssObject = parseStyle(scopeCss);
  if (targetId) {
    editorStore.editElementStyle({
      scopeCss,
      scopeStyle: { ...formData },
      style: { ...formData, ...cssObject },
    });
  }
};

export default defineComponent({
  setup() {
    const editorStore = useEditorStore();
    const pageStore = usePageStore();
    const componentStyle = reactive<{
      scopeCss: string;
      formData: CSSProperties;
    }>({
      scopeCss: '/* 请在此处添加样式*/\n.freeCode{\n\n}',
      formData: {},
    });

    watch(
      () => editorStore.selectedElement,
      () => {
        if (editorStore.selectedElement?.id) {
          componentStyle.scopeCss =
            editorStore.selectElementMap?.config.scopeCss ||
            `/* 请在此处添加样式*/\n.${editorStore.selectedElement?.id} {\n\n}`;
          componentStyle.formData = editorStore.selectElementMap?.config.scopeStyle || {};
        } else {
          componentStyle.scopeCss = pageStore.config.scopeCss || '/* 请在此处添加样式*/\n.freeCode {\n\n}';
          componentStyle.formData = pageStore.config.scopeStyle || {};
        }
      },
    );

    watch(
      () => componentStyle.scopeCss,
      () => syncStyle(editorStore, pageStore, componentStyle.scopeCss, componentStyle.formData),
    );

    watch(
      () => ({ ...componentStyle.formData }),
      () => syncStyle(editorStore, pageStore, componentStyle.scopeCss, componentStyle.formData),
    );

    return () => (
      <div>
        <ElForm model={componentStyle.formData} labelWidth={'auto'}>
          <StyleRender
            scopeCss={componentStyle.scopeCss}
            onUpdateScopeCss={(val: string) => {
              componentStyle.scopeCss = val;
            }}
            formData={componentStyle.formData}
          />
        </ElForm>
      </div>
    );
  },
});
