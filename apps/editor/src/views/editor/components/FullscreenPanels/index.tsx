import { defineComponent } from 'vue';
import { useEditorStore } from '@free-code/store';
import FullscreenDock from '../FullscreenDock';
import LeftPanel from '../LeftPanel';
import RightPanel from '../RightPanel';

/**
 * 全屏面板包装：只接线 —— 左侧面板收起信号转成关坞，右坞 close 透传给头部按钮，
 * 右坞角标跟随是否有选中组件。布局与坞的样式留在各自组件里。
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
