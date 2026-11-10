import { ElForm, ElScrollbar } from 'element-plus';
import { defineComponent, reactive, watch } from 'vue';
import { useEditorStore, usePageStore } from '@free-code/store';
// 只取 Schema 注册表（纯数据）；不要 `import * as Components` —— 桶入口的 import * 语义
// 不能静态裁剪，会把 vxe / echarts 一起拽进首屏。
import { configRegistry, PageConfig } from '@free-code/components/core';
import { PanelEmpty } from '@free-code/ui';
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
          componentProps.componentConfig = configRegistry[editorStore.selectedElement.type];
          componentProps.formData = editorStore.selectElementMap?.config.props || {};
        } else {
          componentProps.componentConfig = PageConfig;
          componentProps.formData = pageStore.config.props || {};
        }
      },
      { immediate: true },
    );

    return () => (
      <div class="flex flex-col h-full min-h-0">
        <ElScrollbar class="flex-1 min-h-0">
          {componentProps.componentConfig?.attrs?.length ? (
            <ElForm
              model={componentProps.formData}
              labelPosition="left"
              labelWidth="84px"
              class="editor-panel-form pt-3 pb-3"
            >
              <PropsRender {...pick(componentProps.componentConfig, ['attrs'])} formData={componentProps.formData} />
            </ElForm>
          ) : (
            <PanelEmpty
              icon="lucide:sliders-horizontal"
              title="无可配置属性"
              hint="当前对象没有可在属性面板编辑的字段"
            />
          )}
        </ElScrollbar>
      </div>
    );
  },
});
