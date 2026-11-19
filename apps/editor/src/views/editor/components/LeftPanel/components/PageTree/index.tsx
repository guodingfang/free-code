import { computed, defineComponent, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { ElInput, ElMessage, ElScrollbar, ElTree } from 'element-plus';
import type Node from 'element-plus/es/components/tree/src/model/node';
import { ArrowRightBold } from '@element-plus/icons-vue';
import { ChevronsDownUp, ChevronsUpDown, RenderIcon } from '@free-code/icons';
import { collectDescendantIds, useEditorStore, usePageStore } from '@free-code/store';
import type { ComItemType } from '@free-code/types';
import { Button, IconButton, PanelEmpty, PanelHeader } from '@free-code/ui';
import { AiInlineAssistant } from '@free-code/ai/assistant';
import { buildCopyContext, collectCopyTargets, formatCopyPreview, parseCopyDraft } from '@free-code/ai/drafts';
import type { CopyDraft, CopyTarget } from '@free-code/ai/drafts';
import { COPY_SCENE } from '@free-code/ai/scenes';
import componentsConfig from '@/config/components';
import { moduleHeaderClass } from '../../../../styles/editorUi';
import PageTreeRow from './PageTreeRow';
import { hasVisibleExpandedNode } from './expansion';
import { transformTree } from './transformTree';
import type { TreeRowData } from './transformTree';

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

/** 组件类型 → 中文名，搜索时能按「业务卡片」这类中文类型命中 */
const typeTitleMap: Record<string, string> = {};
(componentsConfig as Array<{ data?: Array<{ name: string; type: string }> }>).forEach((group) => {
  (group.data || []).forEach((item) => {
    typeTitleMap[item.type] = item.name;
  });
});

/** 页面里的真实组件数量（不含根节点与虚拟插槽分组） */
function countNodes(list: ComItemType[]): number {
  let count = list.length;
  list.forEach((item) => {
    if (item.elements?.length) count += countNodes(item.elements);
    (item.slots || []).forEach((slot) => {
      if (slot.elements?.length) count += countNodes(slot.elements);
    });
  });
  return count;
}

interface ExpandableNode {
  id: string;
  elements?: ExpandableNode[];
}

function collectExpandableKeys(list: ExpandableNode[]): string[] {
  return list.flatMap((item) => (item.elements?.length ? [item.id, ...collectExpandableKeys(item.elements)] : []));
}

export default defineComponent({
  setup() {
    const pageStore = usePageStore();
    const editorStore = useEditorStore();
    const treeRef = ref<any>(null);

    const rootId = computed(() => pageStore.activeLayerId || pageStore.pageId);
    const activeOverlay = computed(
      () => pageStore.overlays.find((overlay) => overlay.id === pageStore.activeLayerId) ?? null,
    );
    const treeData = computed<TreeRowData[]>(() => {
      const root = {
        id: rootId.value,
        name: activeOverlay.value ? `弹层【${activeOverlay.value.name}】` : `页面【${pageStore.pageName}】`,
        type: 'Page',
        elements: pageStore.elements,
      } as ComItemType;
      return [transformTree(root, true)];
    });

    const nodeCount = computed(() => countNodes(pageStore.elements));

    // 展开态外置的原因：ElTree 收到新 data 时会重建全部内部 Node（`root.setData`），
    // 组件自己的展开状态随之清空，只留下我们这份 key 列表可以补回去。
    const expandedKeys = ref<string[]>(nodeCount.value ? collectExpandableKeys(treeData.value) : []);
    let expansionReady = nodeCount.value > 0;

    /** 模板 ref 可能已解包也可能还是 Ref，两种都兜住 */
    const getTreeStore = () => {
      const instance = treeRef.value as any;
      if (!instance) return null;
      return instance.store?.value ?? instance.store ?? null;
    };

    const expandKeys = (keys: string[]) => {
      const treeStore = getTreeStore();
      if (!treeStore?.getNode) return;
      keys.forEach((key) => treeStore.getNode(key)?.expand());
    };

    const collapseAll = () => {
      const treeStore = getTreeStore();
      const nodes = (treeStore?._getAllNodes?.() ?? []) as Array<{ level: number; collapse: () => void }>;
      nodes.forEach((node) => {
        if (node.level > 0) node.collapse();
      });
      expandedKeys.value = [];
    };

    const handleNodeExpand = (data: TreeRowData) => {
      if (!expandedKeys.value.includes(data.id)) expandedKeys.value = [...expandedKeys.value, data.id];
    };

    const handleNodeCollapse = (data: TreeRowData) => {
      expandedKeys.value = expandedKeys.value.filter((key) => key !== data.id);
    };

    // 收起父节点后子节点的 key 会留在清单里（保住状态），但它不可见，不能算「已展开」
    const hasExpanded = computed(() => hasVisibleExpandedNode(treeData.value, expandedKeys.value));

    const toggleExpansion = () => {
      // 收起只能逐个节点做：`default-expanded-keys` 是「展开」清单，清空它并不会收起已展开的节点
      if (expandedKeys.value.length) collapseAll();
      else expandedKeys.value = collectExpandableKeys(treeData.value);
    };

    const searchText = ref('');
    let searchTimer: ReturnType<typeof setTimeout> | null = null;

    const matchesKeyword = (data: TreeRowData, keyword: string) =>
      [data.name, data.type, data._slotName, typeTitleMap[data.type]].some(
        (value) => value != null && String(value).toLowerCase().includes(keyword),
      );

    const filterNodeMethod = (value: string, data: TreeRowData, node: Node) => {
      const keyword = String(value ?? '')
        .trim()
        .toLowerCase();
      if (!keyword) return true;
      if (matchesKeyword(data, keyword)) return true;
      // 命中虚拟分组时放出它的全部子元素；只沿虚拟分组向上看，
      // 否则「外层卡片」一命中就把整棵子树都放出来，搜索等于没筛。
      for (let parent = node?.parent; parent; parent = parent.parent) {
        const parentData = parent.data as TreeRowData | undefined;
        if (parentData?._virtual && matchesKeyword(parentData, keyword)) return true;
      }
      return false;
    };

    const applyFilter = () => {
      treeRef.value?.filter(searchText.value.trim());
    };

    watch(searchText, () => {
      if (searchTimer) clearTimeout(searchTimer);
      searchTimer = setTimeout(applyFilter, 150);
    });

    onBeforeUnmount(() => {
      if (searchTimer) clearTimeout(searchTimer);
    });

    // 拖拽子树在 dragstart 时算一次：allowDrop 会在每次 dragover 调用，不能每次都走一遍树
    let draggingSubtree = new Set<string>();

    const allowDrag = (node: Node) => {
      const data = node.data as TreeRowData;
      return !data._virtual && data.id !== rootId.value;
    };

    const allowDrop = (draggingNode: Node, dropNode: Node, type: 'prev' | 'inner' | 'next') => {
      const dragData = draggingNode.data as TreeRowData;
      const dropData = dropNode.data as TreeRowData;
      if (!dragData || !dropData || dragData._virtual) return false;

      if (type === 'inner') {
        // 落进虚拟分组 = 落进它所属的插槽
        const hostId = dropData._virtual ? dropData._slotParentId : dropData.id;
        if (!hostId) return false;
        // 页面根节点不在 elements 里，`moveNode(…, pageId, 'inner')` 会空转，
        // 而 ElTree 已经改了自己的内部树 —— 必须在这里拦住，否则两边状态会分叉
        if (!dropData._virtual && dropData.id === rootId.value) return false;
        if (draggingSubtree.has(hostId)) return false;
        return dropData._virtual ? true : CONTAINER_TYPES.has(dropData.type);
      }

      // before / after：根节点与虚拟分组都不接受（分组 id 是合成的，传给 moveNode 会丢节点）
      if (dropData._virtual || dropData.id === rootId.value) return false;
      return !draggingSubtree.has(dropData.id);
    };

    const handleDragStart = (node: Node) => {
      draggingSubtree = new Set(collectDescendantIds(pageStore.elements, node.data.id));
    };

    const handleDragEnd = (draggingNode: Node, dropNode: Node | null, dropType: string) => {
      if (!dropNode || dropType === 'none') return;
      const dragData = draggingNode.data as TreeRowData;
      const dropData = dropNode.data as TreeRowData;
      if (!dragData || !dropData || dragData._virtual) return;

      if (dropData._virtual) {
        if (dropType !== 'inner' || !dropData._slotParentId || !dropData._slotName) return;
        editorStore.moveNode(dragData.id, dropData._slotParentId, 'inner', dropData._slotName);
      } else {
        const type =
          dropType === 'inner' ? ('inner' as const) : dropType === 'before' ? ('before' as const) : ('after' as const);
        editorStore.moveNode(dragData.id, dropData.id, type);
        if (type !== 'inner') return;
      }

      // 落点若是折叠着的容器 / 插槽分组，新子项会藏在里面、看起来像拖丢了：展开落点。
      // 虚拟分组的 key 就是分组自己的 id，真实容器就是节点 id。
      if (!expandedKeys.value.includes(dropData.id)) {
        expandedKeys.value = [...expandedKeys.value, dropData.id];
      }
    };

    const currentKey = computed(() => editorStore.selectedElement?.id || rootId.value);

    // 画布选中 → 大纲高亮，并把祖先（含虚拟分组）展开
    watch(
      currentKey,
      (key) => {
        nextTick(() => treeRef.value?.setCurrentKey(key, true));
      },
      { flush: 'post' },
    );

    // 每次页面数据变化，ElTree 都会重建内部 Node：展开态与选中项都要按 key 重新落回去，
    // 搜索中的过滤态也一样（否则改一处结构，搜索结果就全放出来了）。
    let lastPageId = rootId.value;
    watch(treeData, async () => {
      await nextTick();
      // 换页面时旧 key 全部失效：重新按「全展开」初始化
      const pageChanged = lastPageId !== rootId.value;
      lastPageId = rootId.value;
      if (pageChanged) {
        expansionReady = false;
        expandedKeys.value = [];
      }
      if (!expansionReady) {
        if (!nodeCount.value) return;
        expansionReady = true;
        expandedKeys.value = collectExpandableKeys(treeData.value);
      } else {
        expandKeys(expandedKeys.value);
      }
      treeRef.value?.setCurrentKey(currentKey.value, true);
      if (searchText.value.trim()) applyFilter();
    });

    const handleNodeClick = (data: TreeRowData, node: Node, _instance: unknown, event: MouseEvent) => {
      if (data._virtual) {
        // 分组只切展开，不改选中；EP 在 emit 之后才把分组标成 current，这里下一拍重置回去
        node.expanded ? node.collapse() : node.expand();
        nextTick(() => treeRef.value?.setCurrentKey(currentKey.value));
        return;
      }

      if (data.id === rootId.value) {
        editorStore.setSelectedElement(null);
        return;
      }

      editorStore.setSelectedElement({ id: data.id, type: data.type });
      // 双击的第二次 click 也会走到这里：改名过程中不要再定位一次
      if (event?.detail > 1) return;
      // 交给画布做平移定位：舞台是 overflow-hidden，scrollIntoView 会滚动舞台本身，
      // 那层滚动不在平移模型里，滚过之后画布就再也滚不到底了
      editorStore.requestReveal(data.id);
    };

    /** 树 props 只建一次：内联字面量会让 ElTree 每次渲染都当成新配置 */
    const treeProps = {
      label: 'name',
      children: 'elements',
      class: (data: Record<string, any>) => (data._virtual ? 'page-tree-slot-group' : ''),
    };

    // AI 批量文案：目标清单在打开时冻结，避免流进行中页面变化后定位漂移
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
            title={`${nodeCount.value} 个节点`}
            meta="拖拽调整层级"
            v-slots={{
              extra: () => (
                <span class="flex items-center gap-1">
                  <IconButton
                    size={22}
                    tip={hasExpanded.value ? '全部收起' : '全部展开'}
                    disabled={!nodeCount.value}
                    onClick={toggleExpansion}
                  >
                    {hasExpanded.value ? <ChevronsDownUp size={14} /> : <ChevronsUpDown size={14} />}
                  </IconButton>
                  <Button
                    size="small"
                    text
                    type="primary"
                    title="AI 批量文案"
                    disabled={!nodeCount.value}
                    onClick={openCopyDraft}
                  >
                    <RenderIcon icon="lucide:sparkles" size={13} />
                  </Button>
                </span>
              ),
            }}
          />
          <div class="px-2 pb-1 pt-2">
            <ElInput
              size="small"
              clearable
              modelValue={searchText.value}
              placeholder="搜索名称 / 类型 / 插槽"
              onUpdate:modelValue={(value: string) => (searchText.value = value)}
              v-slots={{ prefix: () => <RenderIcon icon="lucide:search" size={13} /> }}
            />
          </div>
          <ElScrollbar class="flex-1 min-h-0 px-2 pb-3">
            {/* auto-expand-parent 缺省 true：子节点 key 还在展开清单里时，
                回填展开态会把父节点一起展开，父节点就永远收不起来。 */}
            <ElTree
              ref={treeRef}
              icon={<ArrowRightBold />}
              data={treeData.value}
              node-key="id"
              highlight-current
              current-node-key={currentKey.value}
              expand-on-click-node={false}
              draggable={true}
              props={treeProps}
              default-expanded-keys={expandedKeys.value}
              auto-expand-parent={false}
              filter-node-method={filterNodeMethod}
              allow-drag={allowDrag}
              allow-drop={allowDrop}
              onNode-click={handleNodeClick}
              onNode-drag-start={handleDragStart}
              onNode-drag-end={handleDragEnd}
              onNode-expand={handleNodeExpand}
              onNode-collapse={handleNodeCollapse}
              v-slots={{
                default: ({ node, data }: { node: Node; data: TreeRowData }) => <PageTreeRow node={node} data={data} />,
              }}
            />
            {nodeCount.value === 0 ? (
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
