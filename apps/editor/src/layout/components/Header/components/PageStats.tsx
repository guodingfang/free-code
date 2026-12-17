import { computed, defineComponent } from 'vue';
import { ElTooltip } from 'element-plus';
import { BookOpen, FileText, LayoutGrid, Link, Variable } from '@free-code/icons';
import { useEditorStore, usePageStore } from '@free-code/store';
import { cn } from '@/utils/cn';
import { LEFT_PANEL_TABS } from '@/config/leftPanel';
import { countElements } from '../countElements';

/** 页面统计条：平时是中性底，hover 才浮起，点击可跳到左栏对应 Tab */
const statsClass = 'flex items-center gap-0.5 p-0.75 rounded-lg bg-background-subtle border border-border-light';

const statClass =
  'inline-flex items-center gap-1.5 h-6.5 px-2.5 border-none rounded-md font-[inherit] text-[12px] whitespace-nowrap cursor-pointer transition-[background-color,color,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus';

/** 未选中态显式透明：去掉按钮 UA 默认底色（深色 color-scheme 下会变成灰色块） */
const statIdleClass = 'bg-transparent text-foreground-secondary hover:bg-background-white hover:text-primary';

/** 数值定宽：计数变化（主页面 ⇄ 空弹框层）不能改变统计条宽度 */
const statValueClass = 'inline-block min-w-3.5 text-left font-semibold text-foreground-emphasis tabular-nums';

/** 选中态只用表面色：浅色是白底，深色比统计条更沉一档；不要主色底，会变成紫色标签 */
const statActiveClass = 'bg-background-white text-primary shadow-token-sm hover:text-primary';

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
        active: editorStore.leftPanelOpen && editorStore.leftPanelTab === LEFT_PANEL_TABS.outline,
      },
      {
        key: 'interfaces',
        label: '接口',
        value: Object.keys(pageStore.apis || {}).length,
        tab: LEFT_PANEL_TABS.interfaces,
        icon: Link,
        tip: '查看页面接口',
        active: editorStore.leftPanelOpen && editorStore.leftPanelTab === LEFT_PANEL_TABS.interfaces,
      },
      {
        key: 'variables',
        label: '变量',
        value: (pageStore.variables || []).length,
        tab: LEFT_PANEL_TABS.variables,
        icon: Variable,
        tip: '查看页面变量',
        active: editorStore.leftPanelOpen && editorStore.leftPanelTab === LEFT_PANEL_TABS.variables,
      },
      {
        key: 'dicts',
        label: '字典',
        value: (pageStore.dicts || []).length,
        tab: LEFT_PANEL_TABS.dicts,
        icon: BookOpen,
        tip: '查看页面字典',
        active: editorStore.leftPanelOpen && editorStore.leftPanelTab === LEFT_PANEL_TABS.dicts,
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
                class={cn(statClass, item.active ? statActiveClass : statIdleClass)}
                aria-pressed={item.active}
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
