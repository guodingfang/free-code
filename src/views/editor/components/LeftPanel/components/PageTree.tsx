import { computed, defineComponent } from 'vue';
import { ElTree } from 'element-plus';
import { useEditorStore } from '@/store/modules/editor';
import { ArrowRightBold } from '@element-plus/icons-vue';
import { css } from '@emotion/css';

export default defineComponent({
  setup() {
    const editorStore = useEditorStore();
    const treeData = computed(() => {
      return [
        {
          id: editorStore.pageId,
          name: `页面【${editorStore.pageName}】`,
          elements: editorStore.elements,
        },
      ];
    });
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
            props={{ label: 'name', children: 'elements' }}
          />
        </div>
      );
    };
  },
});
