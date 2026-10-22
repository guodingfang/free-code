import { ElForm, ElScrollbar } from 'element-plus';
import { defineComponent, reactive, watch } from 'vue';
import { useEditorStore, usePageStore } from '@free-code/store';
import * as Components from '@free-code/components';
import { PanelEmpty } from '@free-code/ui';
import PropsRender from './Render';
import { pick } from 'lodash-es';

const summaryClass = 'flex items-center justify-between gap-2 shrink-0 px-4 py-2.5 border-b border-border-light';

const summaryMainClass = 'flex flex-col gap-0.5 min-w-0';

const nameClass =
  'overflow-hidden text-[13px] font-semibold leading-[18px] text-foreground-emphasis text-ellipsis whitespace-nowrap';

const metaClass =
  'overflow-hidden font-mono text-[11px] leading-[15px] text-foreground-secondary text-ellipsis whitespace-nowrap';

const typeChipClass =
  'shrink-0 h-5 px-2 rounded-full bg-[color-mix(in_srgb,var(--primary-color)_10%,transparent)] text-primary font-mono text-[11px] leading-5';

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
        } else {
          componentProps.componentConfig = Components['PageConfig' as keyof typeof Components];
          componentProps.formData = pageStore.config.props || {};
        }
      },
    );

    return () => {
      const selected = editorStore.selectedElement;
      const elementEntry = editorStore.selectElementMap;
      return (
        <div class="flex flex-col h-full">
          <div class={summaryClass}>
            <div class={summaryMainClass}>
              <span class={nameClass} title={selected ? elementEntry?.name : pageStore.pageName}>
                {selected ? elementEntry?.name || selected.type : `页面 · ${pageStore.pageName}`}
              </span>
              <span class={metaClass} title={selected ? selected.id : '未选中组件，正在编辑页面配置'}>
                {selected ? selected.id : '未选中组件，正在编辑页面配置'}
              </span>
            </div>
            <span class={typeChipClass}>{selected ? selected.type : 'Page'}</span>
          </div>
          <ElScrollbar class="flex-1 min-h-0">
            {componentProps.componentConfig?.attrs?.length ? (
              <ElForm model={componentProps.formData} label-width="auto" label-position="left">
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
    };
  },
});
