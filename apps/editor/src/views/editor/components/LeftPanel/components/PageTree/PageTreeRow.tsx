import { computed, defineComponent, nextTick, PropType, ref } from 'vue';
import { ElMessage } from 'element-plus';
import { ArrowDown, ArrowUp, Copy, RenderIcon, Trash2, componentIconMap } from '@free-code/icons';
import { useEditorStore, usePageStore } from '@free-code/store';
import { IconButton } from '@free-code/ui';
import { cn } from '@/utils/cn';
import { confirmDelete } from '@/utils/confirm';
import type { TreeRowData } from './transformTree';

/**
 * 页面大纲的一行。
 *
 * ElTree 自己渲染 `.el-tree-node__content`（固定 32px 高），这里只提供内部内容；
 * 根节点必须 `flex-1 min-w-0 h-full`，少了 `min-w-0` 会让 `truncate` 失效、长名字撑破行。
 * 工具条与行内输入框必须吞掉 click / dblclick / dragstart：冒泡会触发选中、改名，
 * 或把「按在按钮上拖」变成拖动整个节点。
 */
const PageTreeRow = defineComponent({
  name: 'PageTreeRow',
  props: {
    node: { type: Object as PropType<any>, required: true },
    data: { type: Object as PropType<TreeRowData>, required: true },
  },
  setup(props) {
    const pageStore = usePageStore();
    const editorStore = useEditorStore();

    const isRoot = computed(() => props.data.id === pageStore.pageId);
    const isVirtual = computed(() => Boolean(props.data._virtual));
    /** 根节点与虚拟分组不是真实组件：不可改名、不可操作 */
    const interactive = computed(() => !isRoot.value && !isVirtual.value);

    const icon = computed(() => {
      if (isVirtual.value) {
        const slotName = props.data._slotName;
        if (slotName === 'header') return 'lucide:panel-top';
        if (slotName === 'footer') return 'lucide:panel-bottom';
        return 'lucide:panel-right';
      }
      if (isRoot.value) return 'lucide:file';
      return componentIconMap[props.data.type] ?? 'lucide:box';
    });

    // 兄弟是否可换位：相邻是虚拟分组时不算（分组不在真实列表里，上移会跨过它）
    const previous = computed<TreeRowData | undefined>(() => props.node?.previousSibling?.data);
    const next = computed<TreeRowData | undefined>(() => props.node?.nextSibling?.data);
    const canMoveUp = computed(() => interactive.value && Boolean(previous.value) && !previous.value?._virtual);
    const canMoveDown = computed(() => interactive.value && Boolean(next.value) && !next.value?._virtual);

    const editing = ref(false);
    const draft = ref('');

    const startEdit = () => {
      if (!interactive.value) return;
      draft.value = String(props.data.name ?? '');
      editing.value = true;
      nextTick(() => {
        const input = document.getElementById(`page-tree-rename-${props.data.id}`) as HTMLInputElement | null;
        input?.focus();
        input?.select();
      });
    };

    const commit = () => {
      if (!editing.value) return;
      editing.value = false;
      const next = draft.value.trim();
      if (!next) {
        ElMessage.warning('名称不能为空');
        return;
      }
      editorStore.renameElement(props.data.id, next);
    };

    const cancel = () => {
      editing.value = false;
    };

    const handleInputKeydown = (event: KeyboardEvent) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        commit();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        cancel();
      }
    };

    const moveUp = () => editorStore.moveElement(-1, props.data.id);
    const moveDown = () => editorStore.moveElement(1, props.data.id);

    const duplicate = () => {
      const newId = editorStore.copyElement(props.data.id);
      if (newId) editorStore.setSelectedElement({ id: newId, type: props.data.type });
    };

    const remove = async () => {
      const ok = await confirmDelete(`确定删除「${props.data.name}」吗？删除后可 Ctrl+Z 撤销。`);
      if (!ok) return;
      editorStore.removeElement(props.data.id);
      // 选中的可能是被删节点本身，也可能在它的子树里：表里查不到就说明已经跟着一起删了
      const selectedId = editorStore.selectedElement?.id;
      if (selectedId && !pageStore.elementsMap[selectedId]) editorStore.setSelectedElement(null);
    };

    /** 工具条 / 输入框吞掉会冒泡到树节点上的事件 */
    const swallow = (event: Event) => event.stopPropagation();
    const blockDrag = (event: DragEvent) => {
      event.preventDefault();
      event.stopPropagation();
    };

    return () => (
      <div
        class={cn(
          'group/row relative flex h-full min-w-0 flex-1 items-center gap-1.5 select-none',
          isVirtual.value ? 'text-foreground-secondary' : '',
        )}
        onDblclick={(event: MouseEvent) => {
          event.stopPropagation();
          startEdit();
        }}
      >
        <RenderIcon icon={icon.value} size={13} class="shrink-0" />

        {editing.value ? (
          <input
            id={`page-tree-rename-${props.data.id}`}
            class="min-w-0 flex-1 rounded border border-primary bg-transparent px-1 py-0 text-[12px] leading-[18px] text-foreground outline-none select-text"
            value={draft.value}
            draggable={false}
            onInput={(event: Event) => (draft.value = (event.target as HTMLInputElement).value)}
            onKeydown={handleInputKeydown}
            onBlur={commit}
            onClick={swallow}
            onDblclick={swallow}
            onDragstart={blockDrag}
          />
        ) : (
          <span class={cn('min-w-0 flex-1 truncate text-[12px] leading-none', isVirtual.value ? 'italic' : '')}>
            {props.data.name}
          </span>
        )}

        {interactive.value ? (
          <span
            class="absolute right-0.5 top-1/2 hidden -translate-y-1/2 items-center gap-0.5 rounded bg-background-hover px-0.5 group-hover/row:flex"
            draggable={false}
            onClick={swallow}
            onDblclick={swallow}
            onDragstart={blockDrag}
          >
            <IconButton size={20} tip="上移" disabled={!canMoveUp.value} onClick={moveUp}>
              <ArrowUp size={12} />
            </IconButton>
            <IconButton size={20} tip="下移" disabled={!canMoveDown.value} onClick={moveDown}>
              <ArrowDown size={12} />
            </IconButton>
            <IconButton size={20} tip="复制" onClick={duplicate}>
              <Copy size={12} />
            </IconButton>
            <IconButton size={20} tip="删除" onClick={remove}>
              <Trash2 size={12} />
            </IconButton>
          </span>
        ) : null}
      </div>
    );
  },
});

export default PageTreeRow;
