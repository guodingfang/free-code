import { ElForm, ElScrollbar } from 'element-plus';
import { defineComponent, reactive, watch } from 'vue';
import { useEditorStore, usePageStore } from '@free-code/store';
import * as Components from '@free-code/components';
import { css } from '@emotion/css';
import PropsRender from './Render';
import { pick } from 'lodash-es';

const summaryClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '8px',
  flexShrink: 0,
  padding: '10px 16px',
  borderBottom: '1px solid var(--border-color-light)',
});

const summaryMainClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '2px',
  minWidth: 0,
});

const nameClass = css({
  overflow: 'hidden',
  fontSize: '13px',
  fontWeight: 600,
  lineHeight: '18px',
  color: 'var(--foreground-color-emphasis)',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

const metaClass = css({
  overflow: 'hidden',
  fontFamily: 'var(--font-family-mono)',
  fontSize: '11px',
  lineHeight: '15px',
  color: 'var(--foreground-color-secondary)',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

const typeChipClass = css({
  flexShrink: 0,
  height: '20px',
  padding: '0 8px',
  borderRadius: '999px',
  background: 'color-mix(in srgb, var(--primary-color) 10%, transparent)',
  color: 'var(--primary-color)',
  fontFamily: 'var(--font-family-mono)',
  fontSize: '11px',
  lineHeight: '20px',
});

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
        <div class={css({ display: 'flex', flexDirection: 'column', height: '100%' })}>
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
          <ElScrollbar class={css({ flex: 1, minHeight: 0 })}>
            <ElForm model={componentProps.formData} label-width="auto" label-position="left">
              <PropsRender {...pick(componentProps.componentConfig, ['attrs'])} formData={componentProps.formData} />
            </ElForm>
          </ElScrollbar>
        </div>
      );
    };
  },
});
