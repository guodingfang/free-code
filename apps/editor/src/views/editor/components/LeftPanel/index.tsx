import { computed, defineComponent, ref } from 'vue';
import { ElIcon } from 'element-plus';
import { Fold, SetUp, Memo, DataAnalysis, MessageBox, Link, Operation, Setting } from '@element-plus/icons-vue';
import { css } from '@emotion/css';
import { Tabs, TabPaneProps } from '@free-code/ui/src/Tabs';
import { ElementStore, PageList, PageTree, PageData, PageInterface, PageVar } from './components';
import { cs } from '@free-code/utils/style';

export default defineComponent({
  props: {
    isOpen: Boolean,
  },
  emits: ['toggleOpen'],
  setup(props, { emit }) {
    const currentTabIndex = ref<string>('1');
    const currentTabLabel = computed(() => {
      return tabList.find((tab) => tab.name === currentTabIndex.value)?.label;
    });
    const tabList: TabPaneProps[] = [
      { label: '组件仓库', lazy: true, name: '1', icon: SetUp, component: ElementStore },
      // { label: '页面列表', lazy: true, name: '20', icon: Memo, component: PageList },
      { label: '页面大纲', lazy: true, name: '2', icon: DataAnalysis, component: PageTree },
      { label: '页面JSON', lazy: true, name: '3', icon: MessageBox, component: PageData },
      { label: '页面接口', lazy: true, name: '4', icon: Link, component: PageInterface },
      { label: '页面变量', lazy: true, name: '15', icon: Operation, component: PageVar },
      { label: '设置', lazy: true, name: '13', icon: Setting, component: <div>设置</div> },
    ];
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
        })}
        v-model={currentTabIndex.value}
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
