import { defineComponent, h, PropType } from 'vue';
import { ElTabPane, ElTabs } from 'element-plus';
import type { TabPaneName } from 'element-plus';
import { map } from 'lodash-es';
import { css } from '@emotion/css';

export interface PageTabsItem {
  label: string;
  value: string;
  component: any;
  props?: Record<string, any>;
  /** 页签名旁的数字徽标，0 / 空值不渲染 */
  badge?: number | string;
}

/** 页签头高度：优先取主题 --tabs-header-height，未定义时回退 56px */
const tabsHeaderHeight = 'var(--tabs-header-height, 56px)';

const containerClass = css({
  height: '100%',
  display: 'flex',
  flexDirection: 'column',
});

/** 选择器都指向 Element Plus 生成的 DOM（.el-tabs__header 等），不需要 scoped 的 :deep() */
const pageTabsClass = css({
  flex: '1 1 0',
  minHeight: 0,
  display: 'flex',
  flexDirection: 'column',
  '.el-tabs__header': {
    height: tabsHeaderHeight,
    marginBottom: 0,
    background: 'var(--background-color)',
    borderRadius: '10px 10px 0 0',
    border: '1px solid var(--border-color)',
    borderBottom: 'none',
    '.el-tabs__item': {
      fontSize: '16px',
      color: 'var(--foreground-color)',
      height: tabsHeaderHeight,
      fontWeight: 400,
      '.page-tabs-item': {
        margin: '0 20px',
      },
      '&.is-active': {
        color: 'var(--foreground-color-active)',
        fontWeight: 500,
      },
    },
    '.el-tabs__nav-wrap::after': {
      backgroundColor: 'var(--border-color)',
      height: '1px',
    },
    '.el-tabs__nav-prev, .el-tabs__nav-next': {
      height: '100%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
    },
  },
  '.el-tabs__content': {
    flex: 1,
    minHeight: 0,
    overflow: 'visible',
    '.el-tab-pane': {
      height: '100%',
    },
  },
});

/** 页签徽标：用警告色提醒有需要处理的新内容，数量为 0 时不渲染 */
const tabBadgeClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  minWidth: 18,
  height: 18,
  marginLeft: 6,
  padding: '0 5px',
  borderRadius: 9,
  background: 'var(--warning-color, #e6a23c)',
  color: 'var(--warning-color-foreground, #fff)',
  fontSize: 11,
  fontWeight: 500,
  lineHeight: 1,
  verticalAlign: '1px',
});

/**
 * 页签式页面容器：切换前调用子组件的 handleActivated / handleDeactivated；
 * 子组件实例额外收到 component-name（值为页签 value）。
 */
export default defineComponent({
  name: 'PageTabs',
  props: {
    pageList: { type: Array as PropType<PageTabsItem[]>, default: () => [] },
    modelValue: { type: String, default: '' },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    /** 动态组件实例按页签 value 建索引，供 beforeLeave 通知激活/失活 */
    const componentRefs = new Map<string, any>();

    const setComponentRef = (name: string, instance: any) => {
      if (instance) {
        componentRefs.set(name, instance);
      } else {
        componentRefs.delete(name);
      }
    };

    const beforeLeave = (activeName: TabPaneName, oldActiveName: TabPaneName) => {
      componentRefs.forEach((instance, name) => {
        if (name === activeName) {
          instance?.handleActivated?.();
        } else if (name === oldActiveName) {
          instance?.handleDeactivated?.();
        }
      });
      return true;
    };

    return () => (
      <div class={containerClass}>
        <ElTabs
          modelValue={props.modelValue}
          beforeLeave={beforeLeave}
          class={pageTabsClass}
          onUpdate:modelValue={(value: TabPaneName) => emit('update:modelValue', value as string)}
        >
          {map(props.pageList, (item: PageTabsItem) => (
            <ElTabPane
              key={item.value}
              name={item.value}
              lazy
              v-slots={{
                label: () => (
                  <span class="page-tabs-item">
                    {item.label}
                    {item.badge ? <span class={tabBadgeClass}>{item.badge}</span> : null}
                  </span>
                ),
                default: () =>
                  item.component
                    ? h(item.component, {
                        'component-name': item.value,
                        ...(item.props || {}),
                        ref: (instance: any) => setComponentRef(item.value, instance),
                      })
                    : null,
              }}
            />
          ))}
        </ElTabs>
      </div>
    );
  },
});
