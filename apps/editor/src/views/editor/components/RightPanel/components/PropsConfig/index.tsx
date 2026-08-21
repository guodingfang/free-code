import { ElForm, ElScrollbar } from 'element-plus';
import { defineComponent, reactive, ref, watch } from 'vue';
import { useEditorStore, usePageStore } from '@free-code/store';
import * as Components from '@free-code/components';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import PropsRender from './Render';
import { pick } from 'lodash-es';

export default defineComponent({
  setup() {
    const editorStore = useEditorStore();
    const pageStore = usePageStore();
    const componentProps = reactive<{
      formData: any;
      componentConfig: any;
    }>({
      formData: {},
      componentConfig: {},
    });

    watch(
      () => [editorStore.selectedElement, editorStore.isUpdateToolbar],
      () => {
        if (editorStore.selectedElement?.id) {
          componentProps.componentConfig =
            Components[(editorStore.selectedElement.type + 'Config') as keyof typeof Components];
          componentProps.formData = editorStore.selectElementMap?.config.props || {};
          console.log('🚀 ~ componentProps.formData:', componentProps.formData);
        } else {
          componentProps.componentConfig = Components['PageConfig' as keyof typeof Components];
          componentProps.formData = pageStore.config.props || {};
        }
      },
    );

    return () => (
      <ElScrollbar class={css(cs.flex, cs.fd_c, cs.hei_100)}>
        <div class={css(cs.wid_100, cs.h_x10, cs.flex, cs.center, cs.fs_14, cs.co_Black2)}>
          {editorStore.selectedElement?.id ? (
            <span>组件ID：{editorStore.selectedElement?.id}</span>
          ) : (
            <span>页面：{pageStore.pageName}</span>
          )}
        </div>
        <div class={css(cs.flex_1)}>
          <ElForm model={componentProps.formData} label-width="auto" label-position="left">
            <PropsRender {...pick(componentProps.componentConfig, ['attrs'])} formData={componentProps.formData} />
          </ElForm>
        </div>
      </ElScrollbar>
    );
  },
});
