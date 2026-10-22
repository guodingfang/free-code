import { defineComponent } from 'vue';
import { useEditorStore } from '@free-code/store';
import FullscreenDock from '../FullscreenDock';
import LeftPanel from '../LeftPanel';
import RightPanel from '../RightPanel';

/**
 * 全屏编辑的左右面板包装。
 *
 * 只负责把「坞」和真实面板接起来：
 * - 左侧面板的收起信号（toggleOpen(false)）转成关坞；
 * - 右侧面板没有内置收起入口，把坞的 close 透传给头部按钮；
 * - 右坞角标跟随当前是否有选中组件。
 *
 * 布局（全屏分支本身）和坞的视觉/动画留在各自组件里，这里不碰样式。
 */
export default defineComponent({
  name: 'FullscreenPanels',
  setup() {
    const editorStore = useEditorStore();

    return () => (
      <>
        <FullscreenDock
          side="left"
          label="页面与组件"
          width={350}
          v-slots={{
            default: ({ close }: { close: () => void }) => (
              <LeftPanel
                class="w-full h-full"
                isOpen
                onToggleOpen={(value: boolean) => {
                  if (!value) close();
                }}
              />
            ),
          }}
        />
        <FullscreenDock
          side="right"
          label="属性与样式"
          width={360}
          badge={!!editorStore.selectedElement}
          v-slots={{
            default: ({ close }: { close: () => void }) => <RightPanel class="w-full h-full" onClose={close} />,
          }}
        />
      </>
    );
  },
});
