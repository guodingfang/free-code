import { ElForm } from 'element-plus';
import { CSSProperties, defineComponent, reactive, watch } from 'vue';
import { useEditorStore, usePageStore } from '@free-code/store';
import { parseStyle } from '@free-code/utils';
import StyleRender from './Render';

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
            editorStore.selectElementMap?.config.scopeCss || '/* 请在此处添加样式*/\n.freeCode {\n\n}';
          componentStyle.formData = editorStore.selectElementMap?.config.scopeStyle || {};
        } else {
          componentStyle.scopeCss = pageStore.config.scopeCss || '/* 请在此处添加样式*/\n.freeCode {\n\n}';
          componentStyle.formData = pageStore.config.scopeStyle || {};
        }
      },
    );

    watch(
      () => [componentStyle.formData],
      () => {
        if (editorStore.selectedElement?.id) {
          const cssObject = parseStyle(componentStyle.scopeCss);
          editorStore.editElementStyle({
            scopeCss: componentStyle.scopeCss,
            scopeStyle: componentStyle.formData,
            style: { ...componentStyle.formData, ...cssObject },
          });
        }
      },
      {
        deep: true,
      },
    );

    return () => (
      <div>
        <ElForm model={componentStyle.formData} labelWidth={'auto'}>
          <StyleRender scopeCss={componentStyle.scopeCss} formData={componentStyle.formData} />
        </ElForm>
      </div>
    );
  },
});
