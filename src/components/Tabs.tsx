import { defineComponent, h, PropType } from 'vue';
import { ElIcon, ElTabPane, ElTabs } from 'element-plus';
import type { TabsInstance } from 'element-plus';
import { map, omit } from 'lodash';
import { css } from '@emotion/css';
import { cs } from '@/utils/style';

interface TabPane {
  label: string;
  name: string;
  icon?: any;
  component: any;
}
interface Props extends Partial<TabsInstance['$props']> {
  options: TabPane[];
}

export const TabCss = (tabPosition = 'top') => {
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

export default defineComponent<Props>({
  props: {
    ...ElTabs.props,
    options: {
      type: Array as PropType<TabPane[]>,
      default: () => [],
    },
  },
  emits: ['update:modelValue'],
  setup(props, { slots, attrs, emit }) {
    return () => (
      <ElTabs
        {...omit(props, ['options'])}
        {...attrs}
        class={TabCss(props.tabPosition)}
        onUpdate:modelValue={(val) => {
          emit('update:modelValue', val);
        }}
      >
        {map(props.options, (item: TabPane) => (
          <ElTabPane
            key={item.name}
            {...omit(item, ['icon', 'component'])}
            v-slots={{
              label: () => (item.icon ? <ElIcon size="16">{h(item.icon)}</ElIcon> : item.label),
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
