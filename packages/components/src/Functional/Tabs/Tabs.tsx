import { defineComponent, ref } from 'vue';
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
    const { id, type, config } = props;
    const activeName = ref(config.props.defaultActiveKey || '');
    return () => (
      <ElTabs
        class={TabsCss()}
        v-model={activeName.value}
        {...config.props}
        style={config?.style}
        data-id={id}
        data-type={type}
      >
        {slots?.default?.()}
      </ElTabs>
    );
  },
});
