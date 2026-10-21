import { defineComponent, h, PropType, Component } from 'vue';
import { ElTabPane, ElTabs, ElTooltip } from 'element-plus';
import type { TabsInstance } from 'element-plus';
import { map, omit } from 'lodash-es';
import { css } from '@emotion/css';
import { RenderIcon } from '@free-code/icons';

export interface TabPaneProps {
  label: string;
  name: string;
  lazy?: boolean;
  icon?: string | Component;
  component: any;
}
interface Props extends Partial<TabsInstance['$props']> {
  /** 声明式页签；不传时可用默认插槽直接放 ElTabPane */
  options?: TabPaneProps[];
}

/**
 * 容器底色：Tabs 自己承担背景，不依赖父级容器。
 * editor / renderer / admin 的语义 token 都提供 `--background-color`（admin 见 src/style/tokens.scss），
 * 所以这里不需要各端再单独补背景；否则放在灰色底（如 admin 的 .main-container #f0f2f5）上会透出灰底。
 */
const tabsContainerClass = css({
  background: 'var(--background-color)',
});

/** 图标页签的标签插槽：对齐与点击热区交给页签自身，这里只保证图标居中 */
const tabIconClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
});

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

export default defineComponent<Props>({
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
        class={[tabsContainerClass, TabsCss(props.tabPosition)]}
        onUpdate:modelValue={(value) => {
          emit('update:modelValue', value);
        }}
      >
        {map(props.options, (item: TabPaneProps) => (
          <ElTabPane
            key={item.name}
            {...omit(item, ['icon', 'component'])}
            v-slots={{
              label: () =>
                item.icon ? (
                  // 只有图标的页签（如编辑器左侧图标栏）补 tooltip，避免用户猜图标含义
                  <ElTooltip
                    content={item.label}
                    placement={props.tabPosition === 'left' ? 'right' : 'top'}
                    showAfter={300}
                  >
                    <span class={tabIconClass}>
                      <RenderIcon icon={item.icon} size={16} />
                    </span>
                  </ElTooltip>
                ) : (
                  item.label
                ),
              default: () => (
                <div class={css({ height: '100%', display: 'flex', flexDirection: 'column' })}>
                  {slots?.paneHeader?.()}
                  <div class={css({ flex: 1, overflow: 'hidden' })}>{item.component ? h(item.component) : null}</div>
                </div>
              ),
            }}
          />
        ))}
        {/* 非 options 场景（如 admin 详情页、通知下拉）：直接用 ElTabPane 作为默认插槽，样式仍由本组件统一 */}
        {slots.default?.()}
      </ElTabs>
    );
  },
});
