import { computed, defineComponent } from 'vue';
import { ElTooltip } from 'element-plus';
import { css } from '@emotion/css';
import { BookOpen, FileText, LayoutGrid, Link, Variable } from '@free-code/icons';
import { useEditorStore, usePageStore } from '@free-code/store';
import { LEFT_PANEL_TABS } from '@/config/leftPanel';
import { countElements } from '../countElements';

/** 页面统计条：平时是中性底，hover 才浮起，点击可跳到左栏对应 Tab */
const statsClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '2px',
  padding: '3px',
  borderRadius: '8px',
  background: 'var(--background-color-subtle)',
  border: '1px solid var(--border-color-light)',
});

const statClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
  height: '26px',
  padding: '0 10px',
  border: 'none',
  borderRadius: '6px',
  background: 'transparent',
  color: 'var(--foreground-color-secondary)',
  fontFamily: 'inherit',
  fontSize: '12px',
  whiteSpace: 'nowrap',
  cursor: 'pointer',
  transition: 'background-color .15s, color .15s',
  '&:hover': { background: 'var(--background-color-white)', color: 'var(--primary-color)' },
});

const statValueClass = css({
  fontWeight: 600,
  color: 'var(--foreground-color-emphasis)',
  fontVariantNumeric: 'tabular-nums',
});

/** 当前处于「页面」态（未选中任何组件）时的选中样式 */
const statActiveClass = css({
  background: 'var(--background-color-white)',
  color: 'var(--primary-color)',
  boxShadow: '0 1px 2px rgba(0, 0, 0, 0.08)',
  '&:hover': { color: 'var(--primary-color)' },
});

/** 顶栏中部：页面资产计数（页面 / 组件 / 接口 / 变量 / 字典） */
export default defineComponent({
  name: 'HeaderPageStats',
  setup() {
    const pageStore = usePageStore();
    const editorStore = useEditorStore();

    interface StatItem {
      key: string;
      label: string;
      value: number | null;
      icon: any;
      tip: string;
      /** 点击后切到左栏对应 Tab；为空时走 onClick */
      tab?: string;
      active?: boolean;
      onClick?: () => void;
    }

    const statItems = computed<StatItem[]>(() => [
      {
        key: 'page',
        label: '页面',
        value: null,
        icon: FileText,
        tip: '选中页面：右侧查看页面信息与页面样式',
        // 未选中组件即「页面」态，右侧面板展示页面信息 / 页面样式
        active: !editorStore.selectedElement,
        onClick: () => editorStore.setSelectedElement(null),
      },
      {
        key: 'elements',
        label: '组件',
        value: countElements(pageStore.elements),
        tab: LEFT_PANEL_TABS.outline,
        icon: LayoutGrid,
        tip: '查看页面大纲（组件结构）',
      },
      {
        key: 'interfaces',
        label: '接口',
        value: Object.keys(pageStore.apis || {}).length,
        tab: LEFT_PANEL_TABS.interfaces,
        icon: Link,
        tip: '查看页面接口',
      },
      {
        key: 'variables',
        label: '变量',
        value: (pageStore.variables || []).length,
        tab: LEFT_PANEL_TABS.variables,
        icon: Variable,
        tip: '查看页面变量',
      },
      {
        key: 'dicts',
        label: '字典',
        value: (pageStore.dicts || []).length,
        tab: LEFT_PANEL_TABS.dicts,
        icon: BookOpen,
        tip: '查看页面字典',
      },
    ]);

    return () => (
      <div class={statsClass}>
        {statItems.value.map((item) => {
          const Icon = item.icon;
          return (
            <ElTooltip key={item.key} content={item.tip} placement="bottom" show-after={200}>
              <button
                type="button"
                class={`${statClass} ${item.active ? statActiveClass : ''}`}
                onClick={() => (item.tab ? editorStore.openLeftPanel(item.tab) : item.onClick?.())}
              >
                <Icon size={14} />
                <span>{item.label}</span>
                {item.value != null ? <span class={statValueClass}>{item.value}</span> : null}
              </button>
            </ElTooltip>
          );
        })}
      </div>
    );
  },
});
