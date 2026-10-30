import { computed, defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { ElScrollbar } from 'element-plus';
import { useContentHeight } from './composables/useContentHeight';
import { headerCss, tabPanelPageCss } from './styles';

export default defineComponent<ComponentType & { componentRef: any }>({
  props: {
    ...BaseComponent.props,
  },
  setup(props, { slots, expose }) {
    const pageProps = computed(() => (props.config?.props || {}) as Record<string, any>);
    const view = useContentHeight({
      pageProps: () => pageProps.value,
      hasHeaderSlot: () => !!slots.header,
    });

    expose({
      getContentHeight: () => view.contentHeight.value,
    });

    return () => {
      const { id, type, config } = props;
      return (
        // 根节点要吃 config.style：样式面板的背景色 / 内外边距都落在这里，
        // 漏掉的话面板里改了也看不出来（其余容器组件同样把 style 挂在根上）
        <div ref={view.tabPanelPageRef} class={tabPanelPageCss} style={config?.style} data-id={id} data-type={type}>
          {view.showSlotHeader.value && view.showHeader.value && (
            <div ref={view.headerRef} class={headerCss}>
              {slots.header ? slots.header() : <span>{pageProps.value.title}</span>}
            </div>
          )}
          <ElScrollbar style={view.contentStyle.value}>
            <div style={{ height: view.contentHeight.value }}>{slots?.default?.()}</div>
          </ElScrollbar>
        </div>
      );
    };
  },
});
