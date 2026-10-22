import { computed, defineComponent } from 'vue';
import { SetUp, DataAnalysis, MessageBox, Link, Operation, Coin, Setting } from '@element-plus/icons-vue';
import { PanelLeftClose } from '@free-code/icons';
import { IconButton, PanelHeader } from '@free-code/ui';
import { Tabs, TabPaneProps } from '@free-code/ui/src/Tabs';
import { useEditorStore } from '@free-code/store';
import { ElementStore, PageTree, PageData, PageInterface, PageVar, PageDicts, PageSetting } from './components';
import { cn } from '@/utils/cn';
import { LEFT_PANEL_TABS } from '@/config/leftPanel';
import { leftRailClass } from '../../styles/editorUi';

export default defineComponent({
  props: {
    isOpen: Boolean,
  },
  emits: ['toggleOpen'],
  setup(props, { emit }) {
    const editorStore = useEditorStore();
    const tabList: TabPaneProps[] = [
      { label: '组件仓库', lazy: true, name: LEFT_PANEL_TABS.elements, icon: SetUp, component: ElementStore },
      // { label: '页面列表', lazy: true, name: '20', icon: Memo, component: PageList },
      { label: '页面大纲', lazy: true, name: LEFT_PANEL_TABS.outline, icon: DataAnalysis, component: PageTree },
      { label: '页面JSON', lazy: true, name: LEFT_PANEL_TABS.pageJson, icon: MessageBox, component: PageData },
      { label: '页面接口', lazy: true, name: LEFT_PANEL_TABS.interfaces, icon: Link, component: PageInterface },
      { label: '页面变量', lazy: true, name: LEFT_PANEL_TABS.variables, icon: Operation, component: PageVar },
      { label: '页面字典', lazy: true, name: LEFT_PANEL_TABS.dicts, icon: Coin, component: PageDicts },
      { label: '设置', lazy: true, name: LEFT_PANEL_TABS.settings, icon: Setting, component: PageSetting },
    ];
    const currentTabLabel = computed(() => {
      return tabList.find((tab) => tab.name === editorStore.leftPanelTab)?.label;
    });
    const handleShowOpen = () => {
      emit('toggleOpen', true);
    };
    const handleHideOpen = () => {
      emit('toggleOpen', false);
    };
    return () => (
      <Tabs
        class={cn(
          leftRailClass,
          '[&>.el-tabs__content]:transition-opacity [&>.el-tabs__content]:duration-150',
          props.isOpen
            ? '[&>.el-tabs__content]:opacity-100'
            : '[&>.el-tabs__content]:opacity-0 [&>.el-tabs__content]:pointer-events-none',
        )}
        v-model={editorStore.leftPanelTab}
        onTabClick={handleShowOpen}
        tabPosition="left"
        options={tabList}
        v-slots={{
          paneHeader: () => (
            <PanelHeader title={currentTabLabel.value}>
              {{
                extra: () => (
                  <IconButton tip="收起面板" placement="left" label="收起左侧面板" onClick={handleHideOpen}>
                    <PanelLeftClose size={15} />
                  </IconButton>
                ),
              }}
            </PanelHeader>
          ),
        }}
      />
    );
  },
});
