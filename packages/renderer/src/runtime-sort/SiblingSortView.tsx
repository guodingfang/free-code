import { computed, defineComponent, ref, watch, type PropType } from 'vue';
import { cx } from '@emotion/css';
import { ArrowDown, ArrowUp, ChevronRight, GripVertical } from '@free-code/icons';
import {
  finalDropIndex,
  listKeyOf,
  type RuntimeSortMoveTarget,
  type SortOutline,
  type SortOutlineItem,
} from './layout';
import {
  badgeClass,
  breadcrumbButtonClass,
  breadcrumbClass,
  countClass,
  emptyClass,
  hintClass,
  listClass,
  rowClass,
  rowDropAfterClass,
  rowDropBeforeClass,
  rowLabelClass,
  smallIconButtonClass,
  gripClass,
  switchButtonClass,
  switchClass,
} from './styles';

interface DropIndicator {
  id: string;
  position: 'before' | 'after';
}

interface Crumb {
  label: string;
  parentId: string | null;
  slot: string | null;
}

interface ViewList {
  slot: string | null;
  label: string;
  count: number;
}

/**
 * 同层级范围：只在一个列表内部换顺序。
 * 用「进入容器」代替跨容器拖拽，从结构上就杜绝了改变组件归属。
 */
export default defineComponent({
  name: 'SiblingSortView',
  props: {
    outline: { type: Object as PropType<SortOutline>, required: true },
    moveElement: {
      type: Function as PropType<(id: string, target: RuntimeSortMoveTarget) => boolean>,
      required: true,
    },
    moveByOffset: { type: Function as PropType<(id: string, direction: -1 | 1) => boolean>, required: true },
  },
  setup(props) {
    const currentParentId = ref<string | null>(null);
    const currentSlot = ref<string | null>(null);
    const draggingId = ref<string | null>(null);
    const dropIndicator = ref<DropIndicator | null>(null);

    const currentListKey = computed(() => listKeyOf(currentParentId.value, currentSlot.value));
    const currentIds = computed(() => props.outline.lists[currentListKey.value] ?? []);
    const currentHost = computed<SortOutlineItem | null>(() =>
      currentParentId.value ? (props.outline.items[currentParentId.value] ?? null) : null,
    );

    const viewLists = computed<ViewList[]>(() => {
      const host = currentHost.value;
      if (!host) return [];
      const lists: ViewList[] = [{ slot: null, label: '默认内容', count: host.childIds.length }];
      for (const slot of host.slots) lists.push({ slot: slot.name, label: slot.label, count: slot.ids.length });
      return lists;
    });

    const crumbs = computed<Crumb[]>(() => {
      const list: Crumb[] = [{ label: '页面', parentId: null, slot: null }];
      const parentId = currentParentId.value;
      if (!parentId) return list;
      const chain: SortOutlineItem[] = [];
      let cursor: SortOutlineItem | undefined = props.outline.items[parentId];
      let guard = 0;
      while (cursor && guard < 100) {
        chain.unshift(cursor);
        cursor = cursor.parentId ? props.outline.items[cursor.parentId] : undefined;
        guard += 1;
      }
      for (const item of chain) list.push({ label: item.name, parentId: item.id, slot: null });
      if (currentSlot.value !== null) {
        const slot = currentHost.value?.slots.find((entry) => entry.name === currentSlot.value);
        list.push({ label: slot?.label ?? currentSlot.value, parentId, slot: currentSlot.value });
      }
      return list;
    });

    // 页面结构变了（切换页面 / 作者删了容器），当前位置可能已经不存在
    watch(
      () => props.outline,
      (outline) => {
        const parentId = currentParentId.value;
        if (!parentId) return;
        if (!outline.items[parentId]) {
          currentParentId.value = null;
          currentSlot.value = null;
          return;
        }
        if (currentSlot.value !== null && !outline.lists[listKeyOf(parentId, currentSlot.value)]) {
          currentSlot.value = null;
        }
      },
    );

    const goTo = (parentId: string | null, slot: string | null) => {
      currentParentId.value = parentId;
      currentSlot.value = slot;
      draggingId.value = null;
      dropIndicator.value = null;
    };

    const enter = (id: string) => goTo(id, null);

    const startDrag = (event: DragEvent, id: string) => {
      draggingId.value = id;
      dropIndicator.value = null;
      if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', id);
      }
    };

    const endDrag = () => {
      draggingId.value = null;
      dropIndicator.value = null;
    };

    const onRowDragOver = (event: DragEvent, id: string) => {
      if (!draggingId.value || draggingId.value === id) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
      const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
      const position = event.clientY - rect.top > rect.height / 2 ? 'after' : 'before';
      dropIndicator.value = { id, position };
    };

    const onRowDrop = (event: DragEvent, id: string) => {
      event.preventDefault();
      const sourceId = draggingId.value;
      const indicator = dropIndicator.value;
      const ids = currentIds.value;
      endDrag();
      if (!sourceId || !indicator || indicator.id !== id || sourceId === id) return;
      const targetIndex = ids.indexOf(id);
      const sourceIndex = ids.indexOf(sourceId);
      if (targetIndex < 0 || sourceIndex < 0) return;
      const beforeIndex = indicator.position === 'before' ? targetIndex : targetIndex + 1;
      const finalIndex = finalDropIndex(currentListKey.value, sourceIndex, currentListKey.value, beforeIndex);
      props.moveElement(sourceId, {
        parentId: currentParentId.value,
        slot: currentSlot.value,
        index: finalIndex,
      });
    };

    return () => {
      const ids = currentIds.value;
      const host = currentHost.value;
      const rows = ids.map((id, index) => {
        const item = props.outline.items[id];
        if (!item) return null;
        const indicator = dropIndicator.value;
        const dropClass =
          indicator && indicator.id === id
            ? indicator.position === 'before'
              ? rowDropBeforeClass
              : rowDropAfterClass
            : '';
        return (
          <div
            key={id}
            class={cx(rowClass, dropClass)}
            data-dragging={draggingId.value === id ? 'true' : 'false'}
            draggable
            onDragstart={(event) => startDrag(event as DragEvent, id)}
            onDragend={endDrag}
            onDragover={(event) => onRowDragOver(event as DragEvent, id)}
            onDrop={(event) => onRowDrop(event as DragEvent, id)}
          >
            <span class={gripClass} aria-hidden="true">
              <GripVertical size={14} />
            </span>
            <span class={rowLabelClass} title={item.name}>
              {item.name}
            </span>
            {item.isContainer ? <span class={badgeClass}>{item.childIds.length} 项</span> : null}
            {item.isContainer ? (
              <button
                type="button"
                class={smallIconButtonClass}
                title="进入该容器调整子组件"
                aria-label={`进入 ${item.name}`}
                onClick={() => enter(item.id)}
              >
                <ChevronRight size={14} />
              </button>
            ) : null}
            <button
              type="button"
              class={smallIconButtonClass}
              title="上移"
              aria-label={`上移 ${item.name}`}
              disabled={index === 0}
              onClick={() => props.moveByOffset(id, -1)}
            >
              <ArrowUp size={14} />
            </button>
            <button
              type="button"
              class={smallIconButtonClass}
              title="下移"
              aria-label={`下移 ${item.name}`}
              disabled={index === ids.length - 1}
              onClick={() => props.moveByOffset(id, 1)}
            >
              <ArrowDown size={14} />
            </button>
          </div>
        );
      });

      return (
        <div>
          <div class={hintClass}>拖动组件或使用上/下按钮调整同一容器内的顺序，不改变组件所在位置。</div>

          <div class={breadcrumbClass}>
            {crumbs.value.map((crumb, index) => {
              const isCurrent = index === crumbs.value.length - 1;
              return (
                <span key={`${crumb.parentId ?? 'root'}:${crumb.slot ?? ''}`}>
                  {index > 0 ? <span aria-hidden="true">/</span> : null}
                  <button
                    type="button"
                    class={breadcrumbButtonClass}
                    data-current={isCurrent ? 'true' : 'false'}
                    disabled={isCurrent}
                    onClick={() => goTo(crumb.parentId, crumb.slot)}
                  >
                    {crumb.label}
                  </button>
                </span>
              );
            })}
          </div>

          {viewLists.value.length > 1 ? (
            <div class={switchClass}>
              {viewLists.value.map((entry) => (
                <button
                  key={entry.slot ?? 'default'}
                  type="button"
                  class={switchButtonClass}
                  data-active={entry.slot === currentSlot.value ? 'true' : 'false'}
                  onClick={() => goTo(currentParentId.value, entry.slot)}
                >
                  {entry.label}
                  <span class={countClass}>{entry.count}</span>
                </button>
              ))}
            </div>
          ) : null}

          {host && !host.isContainer ? (
            <div class={emptyClass}>该组件不是容器，无法进入。</div>
          ) : rows.length ? (
            <div class={listClass}>{rows}</div>
          ) : (
            <div class={emptyClass}>
              {currentParentId.value ? '这个列表还没有组件，回到上一级选择其他容器。' : '页面还没有可调整的组件。'}
            </div>
          )}
        </div>
      );
    };
  },
});
