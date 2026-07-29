import { computed, defineComponent } from 'vue';
import { ElTree } from 'element-plus';
import type Node from 'element-plus/es/components/tree/src/model/node';
import { usePageStore, useEditorStore } from '@free-code/store';
import { ArrowRightBold } from '@element-plus/icons-vue';
import { css } from '@emotion/css';
import { ComItemType } from '@free-code/types';

/** 可以接受子元素的容器组件类型 */
const CONTAINER_TYPES = new Set([
  'Flex', 'Card', 'Form', 'Grid', 'Div',
  'Tabs', 'Tab',
  'SearchForm',
  'Page', // 页面根节点也可以放子元素
]);

/** 检查 targetId 是否是 ancestorId 的后代（防止循环引用） */
const isDescendant = (elements: ComItemType[], ancestorId: string, targetId: string): boolean => {
  const find = (list: ComItemType[], target: string): boolean => {
    for (const item of list) {
      if (item.id === target) return true;
      if (item.elements?.length && find(item.elements, target)) return true;
    }
    return false;
  };
  for (const item of elements) {
    if (item.id === ancestorId) return find(item.elements || [], targetId);
    if (item.elements?.length && isDescendant(item.elements, ancestorId, targetId)) return true;
  }
  return false;
};

export default defineComponent({
  setup() {
    const pageStore = usePageStore();
    const editorStore = useEditorStore();

    const treeData = computed(() => {
      return [
        {
          id: pageStore.pageId,
          name: `页面【${pageStore.pageName}】`,
          type: 'Page',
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

    /** 根节点不可拖拽 */
    const allowDrag = (node: Node) => {
      return node.data.id !== pageStore.pageId;
    };

    /** 控制拖放目标位置 */
    const allowDrop = (draggingNode: Node, dropNode: Node, type: string) => {
      const dragId = draggingNode.data.id;
      const dropId = dropNode.data.id;

      // 不能拖到自身上
      if (dragId === dropId) return false;

      // inner 类型：检查目标是否为容器 & 无循环引用
      if (type === 'inner') {
        if (!CONTAINER_TYPES.has(dropNode.data.type)) return false;
        if (isDescendant(pageStore.elements, dragId, dropId)) return false;
        return true;
      }

      // before/after：不能放到根节点前后
      if (dropId === pageStore.pageId) return false;

      return true;
    };

    /** 拖拽结束处理 */
    const handleDragEnd = (
      draggingNode: Node,
      dropNode: Node | null,
      dropType: string,
      _evt: DragEvent,
    ) => {
      if (!dropNode || dropType === 'none') return;
      const type = dropType === 'inner' ? 'inner' as const : dropType === 'before' ? 'before' as const : 'after' as const;
      editorStore.moveNode(draggingNode.data.id, dropNode.data.id, type);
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
            draggable={true}
            allow-drag={allowDrag}
            allow-drop={allowDrop}
            props={{ label: 'name', children: 'elements' }}
            onNode-click={handleSelectNode}
            onNode-drag-end={handleDragEnd}
          />
        </div>
      );
    };
  },
});
