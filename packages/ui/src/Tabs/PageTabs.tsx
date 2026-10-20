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
}

/** 页签头高度：优先用主题里的 --tabs-header-height，未定义时与参考实现保持一致取 56px */
const tabsHeaderHeight = 'var(--tabs-header-height, 56px)';

const containerClass = css({
  height: '100%',
  display: 'flex',
  flexDirection: 'column',
});

/**
 * 页签容器自身承担背景与边框：放在内容区顶部，下方内容至少一屏高。
 * 这里的选择器都指向 Element Plus 生成的 DOM（.el-tabs__header 等），
 * 不需要 scoped 的 :deep()。
 */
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

/**
 * 页签式页面容器：每个页签对应一个业务组件，切换时通过 v-model 同步当前页签。
 * 业务组件可实现 handleActivated / handleDeactivated，在切换前被调用（如刷新数据、暂停轮询）。
 * 组件实例额外收到 component-name 属性（值为页签 value），便于组件内部识别自己。
 * 页签内的业务组件通常再包一层 TabPanelPage，把查询区放进它的 header 插槽。
 */
export default defineComponent({
  name: 'PageTabs',
  props: {
    pageList: { type: Array as PropType<PageTabsItem[]>, default: () => [] },
    modelValue: { type: String, default: '' },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    /**
     * 动态组件实例按页签 value 建索引，供 beforeLeave 通知激活/失活。
     * 参考实现用模板 ref 数组 + 实例 $el 上的 component-name 反查，这里直接按 value 取。
     */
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
                label: () => <span class="page-tabs-item">{item.label}</span>,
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
