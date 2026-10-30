import { defineComponent, ref, watch } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { ElTabs } from 'element-plus';
import { css } from '@emotion/css';

const TabsCss = () =>
  css({
    '.el-tabs__header': {
      marginBottom: '0',
      background: 'var(--background-color)',
    },
    '.el-tabs__item': {
      margin: '0 20px',
      padding: '0',
    },
    '.el-tabs__header.is-left': {
      marginRight: 0,
    },
    '.el-tabs__header.is-right': {
      marginLeft: 0,
    },
    '.el-tabs__header.is-bottom': {
      marginTop: 0,
    },
  });

export default defineComponent<ComponentType & { componentRef: any }>({
  props: {
    ...BaseComponent.props,
  },
  setup(props, { slots }) {
    const activeName = ref('');
    // 面板改了「初始值」要立即切过去，不能只认首次挂载
    watch(
      () => props.config?.props?.defaultActiveKey,
      (value) => {
        activeName.value = value || '';
      },
      { immediate: true },
    );
    return () => {
      const { id, type, config } = props;
      const configProps: any = { ...(config?.props || {}) };
      // 存量页面存的是旧键 tab-position，新面板写 tabPosition
      const tabPosition = configProps.tabPosition ?? configProps['tab-position'] ?? 'top';
      delete configProps.tabPosition;
      delete configProps['tab-position'];
      delete configProps.defaultActiveKey;
      return (
        <ElTabs
          class={TabsCss()}
          v-model={activeName.value}
          {...configProps}
          tabPosition={tabPosition}
          style={config?.style}
          data-id={id}
          data-type={type}
        >
          {slots?.default?.()}
        </ElTabs>
      );
    };
  },
});
