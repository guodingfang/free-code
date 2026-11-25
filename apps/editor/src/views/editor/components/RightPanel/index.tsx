import { computed, defineComponent, PropType, ref, watch, watchEffect } from 'vue';
import { Tabs, TabPaneProps } from '@free-code/ui/src/Tabs';
import { useEditorStore, usePageStore } from '@free-code/store';
import {
  PropsConfig,
  StyleConfig,
  EventConfig,
  ApiConfig,
  PageInfo,
  OverlaySetting,
  CompositeAssetInfo,
} from './components';
import { PanelHeader } from './components/common';
import { panelTabsClass } from '../../styles/editorUi';
import { resolveCapabilityEvents } from '@/utils/componentEvents';
import { isCompositeEditing } from '@/composables/compositeEditing';

const pageTabs: TabPaneProps[] = [
  { label: '页面信息', name: 'pageInfo', component: PageInfo },
  { label: '页面样式', name: 'pageStyle', component: StyleConfig },
];

const overlayTabs: TabPaneProps[] = [
  { label: '弹框设置', name: 'overlay', component: OverlaySetting },
  { label: '弹框事件', name: 'overlayEvent', component: EventConfig },
];

export default defineComponent({
  props: {
    /** 仅全屏悬浮坞传入：头部多一个「收起面板」按钮（三栏布局下面板常驻，不需要） */
    onClose: { type: Function as PropType<() => void>, default: null },
  },
  setup(props) {
    const editorStore = useEditorStore();
    const pageStore = usePageStore();
    const currentTabIndex = ref('props');

    // 弹框层激活时，未选中任何内部组件也要回到层设置，不能落回主页面页签
    watchEffect(() => {
      if (pageStore.activeLayerId && !editorStore.selectedElement) {
        editorStore.setSelectedElement({ id: pageStore.activeLayerId, type: 'Overlay' });
      }
    });

    // 能力事件以 Schema 声明为准：存量组件条目里的 events 是添加时的快照，
    // 组件新增事件后仍要能配置（见 resolveCapabilityEvents）
    const hasEvents = computed(() => resolveCapabilityEvents(editorStore.selectElementMap).length > 0);

    // 组合组件 content 不含页面样式：没选中组件时只给资产信息，写了也不会落库
    const compositeTabs: TabPaneProps[] = [{ label: '组件信息', name: 'composite', component: CompositeAssetInfo }];

    const tabList = computed(() => {
      if (editorStore.selectedElement?.type === 'Overlay') return overlayTabs;
      if (!editorStore.selectedElement) {
        if (isCompositeEditing()) return compositeTabs;
        return pageStore.activeLayerId ? overlayTabs : pageTabs;
      }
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
