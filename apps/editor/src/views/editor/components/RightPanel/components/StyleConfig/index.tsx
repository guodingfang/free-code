import { ElForm, ElScrollbar } from 'element-plus';
import { CSSProperties, defineComponent, reactive, watch } from 'vue';
import { useEditorStore, usePageStore } from '@free-code/store';
import { cs, parseStyle } from '@free-code/utils';
import StyleRender from './Render';
import StyleSetSelector from './StyleSetSelector';
import EffectConfig from './EffectConfig';
import { css } from '@emotion/css';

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
  } else {
    pageStore.setPageStyle({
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
      {
        immediate: true,
      },
    );

    // watch(
    //   () => componentStyle.scopeCss,
    //   () => syncStyle(editorStore, pageStore, componentStyle.scopeCss, componentStyle.formData),
    // );

    watch(
      () => componentStyle.formData,
      () => syncStyle(editorStore, pageStore, componentStyle.scopeCss, componentStyle.formData),
      { deep: true },
    );

    return () => (
      <ElScrollbar class={css(cs.flex, cs.fd_c, cs.hei_100)}>
        <ElForm model={componentStyle.formData} labelWidth={'auto'}>
          {editorStore.selectedElement?.id && <StyleSetSelector />}
          <StyleRender
            scopeCss={componentStyle.scopeCss}
            onUpdateScopeCss={(value: string) => {
              componentStyle.scopeCss = value;
            }}
            formData={componentStyle.formData}
          />
          {editorStore.selectedElement?.id && <EffectConfig />}
        </ElForm>
      </ElScrollbar>
    );
  },
});
