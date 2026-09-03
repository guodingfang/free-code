import { computed, defineComponent, ref, watch } from 'vue';
import { css } from '@emotion/css';
import { Tabs, TabPaneProps } from '@free-code/ui/src/Tabs';
import { useEditorStore } from '@free-code/store';
import { PropsConfig, StyleConfig, EventConfig, ApiConfig, PageInfo } from './components';

const pageTabs: TabPaneProps[] = [
  { label: '页面信息', name: 'pageInfo', component: PageInfo },
  { label: '页面样式', name: 'pageStyle', component: StyleConfig },
];

export default defineComponent({
  setup() {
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
      ];
      if (hasEvents.value) {
        tabs.push({ label: '事件', name: 'event', component: EventConfig });
      }
      tabs.push({ label: '数据', name: 'api', component: ApiConfig });
      return tabs;
    });

    // 切换 Tab 列表时，如果当前 Tab 不在新列表中，回到第一个
    watch(tabList, (list) => {
      if (!list.some((t) => t.name === currentTabIndex.value)) {
        currentTabIndex.value = list[0]?.name || '';
      }
    });

    return () => (
      <Tabs
        v-model={currentTabIndex.value}
        class={css({
          '.el-tabs__nav-scroll': {
            display: 'flex',
          },
          '.el-tabs__nav': {
            margin: 'auto',
          },
          '.el-tab-pane': {
            height: '100%',
          },
        })}
        options={tabList.value}
      />
    );
  },
});
