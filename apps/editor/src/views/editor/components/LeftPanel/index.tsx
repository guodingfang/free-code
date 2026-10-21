import { computed, defineComponent } from 'vue';
import { ElIcon } from 'element-plus';
import { Fold, SetUp, DataAnalysis, MessageBox, Link, Operation, Coin, Setting } from '@element-plus/icons-vue';
import { css } from '@emotion/css';
import { Tabs, TabPaneProps } from '@free-code/ui/src/Tabs';
import { useEditorStore } from '@free-code/store';
import { ElementStore, PageTree, PageData, PageInterface, PageVar, PageDicts, PageSetting } from './components';
import { LEFT_PANEL_TABS } from '@/config/leftPanel';
import { cs } from '@free-code/utils/style';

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
        class={css({
          '.el-tabs__content': {
            opacity: props.isOpen ? 1 : 0,
            transition: 'opacity .1s',
          },
          '.is-left': {
            marginRight: '0 !important',
          },
        })}
        v-model={editorStore.leftPanelTab}
        onTabClick={handleShowOpen}
        tabPosition="left"
        options={tabList}
        v-slots={{
          paneHeader: () => (
            <div class={css(cs.h_x5, cs.pa_x2, cs.flex, cs.ai_c, cs.jc_sb)}>
              <h4 class={css(cs.fs_15)}>{currentTabLabel.value}</h4>
              <div onClick={handleHideOpen}>
                <ElIcon>
                  <Fold />
                </ElIcon>
              </div>
            </div>
          ),
        }}
      />
    );
  },
});
