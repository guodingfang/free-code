import { computed, defineComponent, PropType, ref, watch } from 'vue';
import { Tabs, TabPaneProps } from '@free-code/ui/src/Tabs';
import { useEditorStore } from '@free-code/store';
import { PropsConfig, StyleConfig, EventConfig, ApiConfig, PageInfo } from './components';
import { PanelHeader } from './components/common';
import { panelTabsClass } from '../../styles/editorUi';

const pageTabs: TabPaneProps[] = [
  { label: '页面信息', name: 'pageInfo', component: PageInfo },
  { label: '页面样式', name: 'pageStyle', component: StyleConfig },
];

export default defineComponent({
  props: {
    /** 仅全屏悬浮坞传入：头部多一个「收起面板」按钮（三栏布局下面板常驻，不需要） */
    onClose: { type: Function as PropType<() => void>, default: null },
  },
  setup(props) {
    const editorStore = useEditorStore();
    const currentTabIndex = ref('props');

    const hasEvents = computed(() => {
      const events = editorStore.selectElementMap?.events;
      return Array.isArray(events) && events.length > 0;
    });

    const tabList = computed(() => {
      if (!editorStore.selectedElement) return pageTabs;
      const tabs: TabPaneProps[] = [
        { label: '属性', name: 'props', component: PropsConfig },
        { label: '样式', name: 'style', component: StyleConfig },
        { label: '数据', name: 'api', component: ApiConfig },
      ];
      if (hasEvents.value) {
        tabs.push({ label: '事件', name: 'event', component: EventConfig });
      }
      return tabs;
    });

    // 切换 Tab 列表时，如果当前 Tab 不在新列表中，回到第一个
    watch(tabList, (list) => {
      if (!list.some((tab) => tab.name === currentTabIndex.value)) {
        currentTabIndex.value = list[0]?.name || '';
      }
    });

    return () => (
      <div class="flex flex-col h-full min-h-0">
        {/* 身份栏常驻：三个页签共用同一选中对象，切换页签时上下文不跳 */}
        <PanelHeader onClose={props.onClose} />
        <Tabs v-model={currentTabIndex.value} class={[panelTabsClass, 'flex-1 min-h-0']} options={tabList.value} />
      </div>
    );
  },
});
