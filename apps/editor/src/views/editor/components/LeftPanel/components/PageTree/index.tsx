import { computed, defineComponent, ref, watch } from 'vue';
import { ElMessage, ElScrollbar, ElTree } from 'element-plus';
import type Node from 'element-plus/es/components/tree/src/model/node';
import { usePageStore, useEditorStore } from '@free-code/store';
import { ArrowRightBold } from '@element-plus/icons-vue';
import { RenderIcon } from '@free-code/icons';
import { ComItemType } from '@free-code/types';
import { Button, PanelEmpty, PanelHeader } from '@free-code/ui';
import { AiInlineAssistant } from '@free-code/ai/assistant';
import { buildCopyContext, collectCopyTargets, formatCopyPreview, parseCopyDraft } from '@free-code/ai/drafts';
import type { CopyDraft, CopyTarget } from '@free-code/ai/drafts';
import { COPY_SCENE } from '@free-code/ai/scenes';
import { moduleHeaderClass } from '../../../../styles/editorUi';

/** 可以接受子元素的容器组件类型 */
const CONTAINER_TYPES = new Set([
  'Flex',
  'CardPro',
  'Form',
  'Grid',
  'Div',
  'Tabs',
  'Tab',
  'SearchForm',
  'Page',
  'PageContainer',
  'TabPanelPage',
]);

/** 插槽名中文映射 */
function getSlotLabel(slotName: string): string {
  const labelMap: Record<string, string> = {
    header: 'slot头部',
    footer: 'slot底部',
  };
  return labelMap[slotName] || slotName;
}

/** 递归转换单个树节点：将该节点的 elements + slots 子元素合并，slot 子组件 name 加前缀 */
function transformTree(node: ComItemType): any {
  const merged: any[] = [];

  // default 插槽子组件
  if (node.elements?.length) {
    merged.push(...node.elements.map((child) => transformTree(child)));
  }

  // 非 default 插槽子组件 — name 加 [头部]/[底部] 前缀
  if (node.slots?.length) {
    node.slots.forEach((slot) => {
      if (slot.elements?.length) {
        merged.push(
          ...slot.elements.map((child) => ({
            ...transformTree(child),
            name: `[${getSlotLabel(slot.name)}] ${child.name}`,
            _slotName: slot.name,
            _slotParentId: node.id,
          })),
        );
      }
    });
  }

  return {
    ...node,
    elements: merged,
  };
}

/** 检查 targetId 是否是 ancestorId 的后代（防止循环引用，含 slots 搜索） */
const isDescendant = (elements: ComItemType[], ancestorId: string, targetId: string): boolean => {
  const find = (list: ComItemType[] | undefined, target: string): boolean => {
    if (!list) return false;
    for (const item of list) {
      if (item.id === target) return true;
      if (find(item.elements, target)) return true;
      if (item.slots) {
        for (const slot of item.slots) {
          if (find(slot.elements, target)) return true;
        }
      }
    }
    return false;
  };
  for (const item of elements) {
    if (item.id === ancestorId) return find(item.elements, targetId);
    if (item.elements?.length && isDescendant(item.elements, ancestorId, targetId)) return true;
    if (item.slots) {
      for (const slot of item.slots) {
        if (slot.elements?.length && isDescendant(slot.elements, ancestorId, targetId)) return true;
      }
    }
  }
  return false;
};

export default defineComponent({
  setup() {
    const pageStore = usePageStore();
    const editorStore = useEditorStore();

    const treeData = computed(() => {
      const root = {
        id: pageStore.pageId,
        name: `页面【${pageStore.pageName}】`,
        type: 'Page',
        elements: pageStore.elements,
      } as ComItemType;
      return [transformTree(root)];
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
    const handleDragEnd = (draggingNode: Node, dropNode: Node | null, dropType: string, _evt: DragEvent) => {
      if (!dropNode || dropType === 'none') return;

      const type =
        dropType === 'inner' ? ('inner' as const) : dropType === 'before' ? ('before' as const) : ('after' as const);

      editorStore.moveNode(draggingNode.data.id, dropNode.data.id, type);
    };

    // 计算树节点总数，作为 key 强制 ElTree 在结构变化时重渲染
    const countNodes = (list: ComItemType[]): number => {
      let count = list.length;
      for (const item of list) {
        if (item.elements?.length) count += countNodes(item.elements);
        if (item.slots) {
          for (const slot of item.slots) {
            if (slot.elements?.length) count += countNodes(slot.elements);
          }
        }
      }
      return count;
    };
    const treeKey = computed(() => countNodes(pageStore.elements));

    const treeRef = ref<any>(null);
    // 画布选中 → 大纲同步高亮；结构变化（key 重建）后也要重新落一次
    watch(
      () => [editorStore.selectedElement?.id, treeKey.value] as const,
      ([selectedId]) => {
        treeRef.value?.setCurrentKey(selectedId || pageStore.pageId);
      },
      { flush: 'post', immediate: true },
    );

    // —— AI 批量文案：目标清单在打开时冻结，避免流进行中页面变化后定位漂移 ——
    const aiVisible = ref(false);
    const aiAnchor = ref<HTMLElement | null>(null);
    const copyTargets = ref<CopyTarget[]>([]);

    const openCopyDraft = (event: MouseEvent) => {
      copyTargets.value = collectCopyTargets(pageStore.elementsMap);
      if (!copyTargets.value.length) {
        ElMessage.info('当前页面没有可改写的文案');
        return;
      }
      aiAnchor.value = event.currentTarget as HTMLElement;
      aiVisible.value = true;
    };

    const applyCopyDraft = (value: unknown) => {
      const draft = value as CopyDraft;
      const count = editorStore.applyElementCopyValues(draft?.items || []);
      if (count) ElMessage.success(`已应用 ${count} 处文案`);
      else ElMessage.info('没有可应用的文案');
    };

    return () => {
      return (
        <div class="flex flex-col h-full">
          <PanelHeader
            class={moduleHeaderClass}
            title={`${treeKey.value} 个节点`}
            meta="拖拽调整层级"
            v-slots={{
              extra: () => (
                <Button
                  size="small"
                  text
                  type="primary"
                  title="AI 批量文案"
                  disabled={!treeKey.value}
                  onClick={openCopyDraft}
                >
                  <RenderIcon icon="lucide:sparkles" size={13} />
                </Button>
              ),
            }}
          />
          <ElScrollbar class="flex-1 min-h-0 px-2 pb-3">
            <ElTree
              ref={treeRef}
              key={treeKey.value}
              icon={<ArrowRightBold />}
              data={treeData.value}
              default-expand-all={true}
              node-key="id"
              highlight-current
              current-node-key={editorStore.selectedElement?.id || pageStore.pageId}
              expand-on-click-node={false}
              draggable={true}
              allow-drag={allowDrag}
              allow-drop={allowDrop}
              props={{ label: 'name', children: 'elements' }}
              onNode-click={handleSelectNode}
              onNode-drag-end={handleDragEnd}
            />
            {treeKey.value === 0 ? (
              <PanelEmpty icon="lucide:layout-grid" title="页面还没有组件" hint="从左侧「组件仓库」拖入组件开始搭建" />
            ) : null}
          </ElScrollbar>
          <AiInlineAssistant
            modelValue={aiVisible.value}
            onUpdate:modelValue={(visible: boolean) => (aiVisible.value = visible)}
            anchor={aiAnchor.value}
            title="AI 批量文案"
            description="按页面结构与当前文案生成更贴切的标题、标签与表头；确认预览后再整批应用。"
            hint="只改写表单标签、占位符、标题/正文与表格列标题，其他配置不会被修改。"
            promptPlaceholder="描述文案风格或业务语境（如：面向运维人员，设备域统一用「设备」）"
            applyLabel="应用文案"
            sceneRule={COPY_SCENE}
            buildContext={() => buildCopyContext({ pageName: pageStore.pageName, targets: copyTargets.value })}
            parse={(done) => parseCopyDraft(done, copyTargets.value)}
            formatPreview={formatCopyPreview}
            onApply={applyCopyDraft}
            examples={[
              '面向运维人员，统一使用简洁专业的设备域术语',
              '把表单标签改写成 2–6 个字的名词，表头与标签保持一致',
              '现有标题太笼统，按页面用途改写得更具体',
            ]}
          />
        </div>
      );
    };
  },
});
