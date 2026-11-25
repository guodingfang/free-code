import { computed, defineComponent, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import { SetUp, DataAnalysis, MessageBox, Link, Operation, Coin, Setting, Files } from '@element-plus/icons-vue';
import { PanelLeftClose, RefreshCw, BookOpen } from '@free-code/icons';
import { IconButton, PanelHeader } from '@free-code/ui';
import { Tabs, TabPaneProps } from '@free-code/ui/src/Tabs';
import { useEditorStore, usePageStore } from '@free-code/store';
import {
  ElementStore,
  PageTree,
  PageData,
  PageInterface,
  PageVar,
  PageDicts,
  PageSetting,
  PageLayers,
} from './components';
import { cn } from '@/utils/cn';
import { LEFT_PANEL_TABS } from '@/config/leftPanel';
import { HANDBOOK_URL } from '@/config/appUrls';
import { ensureStyleSetCatalog } from '@/composables/useStyleSetCatalog';
import { isCompositeEditing } from '@/composables/compositeEditing';
import { leftRailClass } from '../../styles/editorUi';

export default defineComponent({
  props: {
    isOpen: Boolean,
  },
  emits: ['toggleOpen'],
  setup(props, { emit }) {
    const editorStore = useEditorStore();
    const pageStore = usePageStore();
    const pageTabs: TabPaneProps[] = [
      { label: '组件仓库', lazy: true, name: LEFT_PANEL_TABS.elements, icon: SetUp, component: ElementStore },
      { label: '页面大纲', lazy: true, name: LEFT_PANEL_TABS.outline, icon: DataAnalysis, component: PageTree },
      { label: '页面层', lazy: true, name: LEFT_PANEL_TABS.layers, icon: Files, component: PageLayers },
      { label: '页面JSON', lazy: true, name: LEFT_PANEL_TABS.pageJson, icon: MessageBox, component: PageData },
      { label: '页面接口', lazy: true, name: LEFT_PANEL_TABS.interfaces, icon: Link, component: PageInterface },
      { label: '页面变量', lazy: true, name: LEFT_PANEL_TABS.variables, icon: Operation, component: PageVar },
      { label: '页面字典', lazy: true, name: LEFT_PANEL_TABS.dicts, icon: Coin, component: PageDicts },
      { label: '设置', lazy: true, name: LEFT_PANEL_TABS.settings, icon: Setting, component: PageSetting },
    ];
    /** 组合组件 content 只存结构：接口 / 变量 / 字典 / 页面层 / 设置写了也不落库，不展示 */
    const compositeTabNames = new Set<string>([
      LEFT_PANEL_TABS.elements,
      LEFT_PANEL_TABS.outline,
      LEFT_PANEL_TABS.pageJson,
    ]);
    const tabList = computed(() =>
      isCompositeEditing() ? pageTabs.filter((tab) => compositeTabNames.has(String(tab.name))) : pageTabs,
    );
    const currentTabLabel = computed(() => {
      return tabList.value.find((tab) => tab.name === editorStore.leftPanelTab)?.label;
    });
    const handleShowOpen = () => {
      emit('toggleOpen', true);
    };
    const handleHideOpen = () => {
      emit('toggleOpen', false);
    };
    const refreshing = ref(false);

    /** 重拉模块侧数据源 / 变量 / 字典，并强制刷新样式集目录（模块关联可能同时变了） */
    const handleRefresh = async () => {
      if (refreshing.value) return;
      refreshing.value = true;
      try {
        await Promise.all([pageStore.refreshModuleData(), ensureStyleSetCatalog(true)]);
        ElMessage.success('已刷新模块数据');
      } catch {
        ElMessage.error('刷新失败，稍后重试');
      } finally {
        refreshing.value = false;
      }
    };

    // 资产编辑模式只有三个 Tab：从页面带过来的接口 / 变量页签要回到组件仓库
    watch(
      tabList,
      (list) => {
        if (!list.some((tab) => tab.name === editorStore.leftPanelTab)) {
          editorStore.leftPanelTab = list[0]?.name as string;
        }
      },
      { immediate: true },
    );

    const openHandbook = () => {
      window.open(HANDBOOK_URL, '_blank', 'noopener');
    };
    return () => (
      <div class="relative h-full">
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
          options={tabList.value}
          v-slots={{
            paneHeader: () => (
              <PanelHeader title={currentTabLabel.value}>
                {{
                  extra: () => (
                    <>
                      {editorStore.leftPanelTab === LEFT_PANEL_TABS.elements ? (
                        <IconButton
                          tip="打开组件手册"
                          placement="left"
                          label="在新窗口打开组件手册"
                          onClick={openHandbook}
                        >
                          <BookOpen size={15} />
                        </IconButton>
                      ) : null}
                      <IconButton tip="收起面板" placement="left" label="收起左侧面板" onClick={handleHideOpen}>
                        <PanelLeftClose size={15} />
                      </IconButton>
                    </>
                  ),
                }}
              </PanelHeader>
            ),
          }}
        />
        {/* 刷新对所有面板生效（一次重拉三个模块的引用数据），放轨道底部而不是各面板头 */}
        <div class="absolute bottom-2 left-0 z-10 flex w-10 justify-center">
          <IconButton
            tip="刷新模块数据"
            placement="right"
            label="重新拉取模块侧的数据源 / 变量 / 字典 / 样式集"
            disabled={refreshing.value}
            onClick={handleRefresh}
          >
            <RefreshCw size={15} class={refreshing.value ? 'animate-spin' : ''} />
          </IconButton>
        </div>
      </div>
    );
  },
});
