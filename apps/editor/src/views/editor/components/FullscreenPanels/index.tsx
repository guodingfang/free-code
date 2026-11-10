import { defineComponent } from 'vue';
import { useEditorStore } from '@free-code/store';
import FullscreenDock from '../FullscreenDock';
import LeftPanel from '../LeftPanel';
import RightPanel from '../RightPanel';

/**
 * 全屏面板接线：左栏收起关坞，右坞 close 透传，角标跟随选中状态。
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
