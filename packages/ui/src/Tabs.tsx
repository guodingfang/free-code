import { defineComponent, h, PropType, Component } from 'vue';
import { ElTabPane, ElTabs } from 'element-plus';
import type { TabsInstance } from 'element-plus';
import { map, omit } from 'lodash-es';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import { RenderIcon } from '@free-code/icons';

export interface TabPaneProps {
  label: string;
  name: string;
  lazy?: boolean;
  icon?: string | Component;
  component: any;
}
interface Props extends Partial<TabsInstance['$props']> {
  options: TabPaneProps[];
}

export const TabsCss = (tabPosition = 'top') => {
  if (tabPosition === 'top') {
    return css({
      '.el-tabs__header': {
        marginBottom: '0',
      },
      '.el-tabs__nav-wrap::after': {
        height: '1px',
      },
    });
  } else if (tabPosition === 'left') {
    return css({
      '.el-tabs__header.is-left': {
        marginRight: 0,
      },
      '.el-tabs__nav-wrap.is-left::after': {
        width: '1px',
      },
      '.el-tab-pane': {
        height: '100%',
      },
    });
  }
};

export const Tabs = defineComponent<Props>({
  props: {
    ...ElTabs.props,
    options: {
      type: Array as PropType<TabPaneProps[]>,
      default: () => [],
    },
  },
  emits: ['update:modelValue'],
  setup(props, { slots, attrs, emit }) {
    return () => (
      <ElTabs
        {...omit(props, ['options'])}
        {...attrs}
        class={TabsCss(props.tabPosition)}
        onUpdate:modelValue={(val) => {
          emit('update:modelValue', val);
        }}
      >
        {map(props.options, (item: TabPaneProps) => (
          <ElTabPane
            key={item.name}
            {...omit(item, ['icon', 'component'])}
            v-slots={{
              label: () => (item.icon ? <RenderIcon icon={item.icon} size={16} /> : item.label),
              default: () => (
                <div class={css(cs.hei_100, cs.flex, cs.fd_c)}>
                  {slots?.paneHeader?.()}
                  <div class={css(cs.flex_1, cs.of_h)}>{item.component ? h(item.component) : null}</div>
                </div>
              ),
            }}
          />
        ))}
      </ElTabs>
    );
  },
});
