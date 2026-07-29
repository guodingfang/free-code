import { computed, defineComponent } from 'vue';
import { ElTree } from 'element-plus';
import { usePageStore, useEditorStore } from '@free-code/store';
import { ArrowRightBold } from '@element-plus/icons-vue';
import { css } from '@emotion/css';
import { ComItemType } from '@free-code/types';

export default defineComponent({
  setup() {
    const pageStore = usePageStore();
    const editorStore = useEditorStore();
    const treeData = computed(() => {
      return [
        {
          id: pageStore.pageId,
          name: `页面【${pageStore.pageName}】`,
          elements: pageStore.elements,
        },
      ];
    });
    const handleSelectNode = (selectNode: ComItemType) => {
      if (selectNode.id !== pageStore.pageId) {
        editorStore.setSelectedElement({
          id: selectNode.id,
          type: selectNode.type,
        });
      } else {
        editorStore.setSelectedElement(null);
      }
    };
    return () => {
      return (
        <div>
          <ElTree
            class={css({
              '.el-tree-node__content': {
                height: '32px',
              },
            })}
            icon={<ArrowRightBold />}
            data={treeData.value}
            default-expand-all={true}
            node-key="id"
            expand-on-click-node={false}
            props={{ label: 'name', children: 'elements' }}
            onNode-click={handleSelectNode}
          />
        </div>
      );
    };
  },
});
