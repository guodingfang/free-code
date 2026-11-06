import { computed, defineComponent, ref, type PropType } from 'vue';
import { cx } from '@emotion/css';
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, CornerDownRight, GripVertical } from '@free-code/icons';
import {
  finalDropIndex,
  listKeyOf,
  type RuntimeSortMoveTarget,
  type SortOutline,
  type SortOutlineItem,
} from './layout';
import {
  badgeClass,
  countClass,
  emptyClass,
  gripClass,
  hintClass,
  rootDropClass,
  rowClass,
  rowDropAfterClass,
  rowDropBeforeClass,
  rowDropInnerClass,
  rowLabelClass,
  smallIconButtonClass,
  slotRowClass,
} from './styles';

type DropZone = 'before' | 'after' | 'inner';

interface DropTarget {
  key: string;
  zone: DropZone;
}

interface SortRow {
  key: string;
  kind: 'element' | 'slot';
  id: string | null;
  hostId: string | null;
  /** 插槽行专用：投放到哪个具名插槽 */
  slotName: string | null;
  label: string;
  depth: number;
  children: SortRow[];
  canContain: boolean;
  childCount: number;
}

const INDENT_STEP = 14;

/**
 * 自由调整范围：整棵大纲一次看完，拖拽可以跨容器、跨插槽。
 * 与编辑器的差别是运行时拿不到 childTypes，只硬保 Tabs ↔ Tab 的归属。
 */
export default defineComponent({
  name: 'FlexibleSortView',
  props: {
    outline: { type: Object as PropType<SortOutline>, required: true },
    moveElement: {
      type: Function as PropType<(id: string, target: RuntimeSortMoveTarget) => boolean>,
      required: true,
    },
    moveByOffset: { type: Function as PropType<(id: string, direction: -1 | 1) => boolean>, required: true },
  },
  setup(props) {
    const collapsedKeys = ref<Set<string>>(new Set());
    const draggingId = ref<string | null>(null);
    const dropTarget = ref<DropTarget | null>(null);

    const tree = computed<SortRow[]>(() => {
      const buildRows = (ids: string[], depth: number): SortRow[] => {
        const rows: SortRow[] = [];
        for (const id of ids) {
          const item: SortOutlineItem | undefined = props.outline.items[id];
          if (!item) continue;
          const children: SortRow[] = [];
          if (item.isContainer) {
            children.push(...buildRows(item.childIds, depth + 1));
            for (const slot of item.slots) {
              children.push({
                key: `slot:${item.id}:${slot.name}`,
                kind: 'slot',
                id: null,
                hostId: item.id,
                slotName: slot.name,
                label: slot.label,
                depth: depth + 1,
                children: buildRows(slot.ids, depth + 2),
                canContain: true,
                childCount: slot.ids.length,
              });
            }
          }
          rows.push({
            key: id,
            kind: 'element',
            id,
            hostId: null,
            slotName: null,
            label: item.name,
            depth,
            children,
            canContain: item.isContainer,
            childCount: item.childIds.length,
          });
        }
        return rows;
      };
      return buildRows(props.outline.rootIds, 0);
    });

    const visibleRows = computed<SortRow[]>(() => {
      const result: SortRow[] = [];
      const walk = (rows: SortRow[]) => {
        for (const row of rows) {
          result.push(row);
          if (row.children.length && !collapsedKeys.value.has(row.key)) walk(row.children);
        }
      };
      walk(tree.value);
      return result;
    });

    const toggleCollapsed = (key: string) => {
      const next = new Set(collapsedKeys.value);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      collapsedKeys.value = next;
    };

    const canDropIn = (parentId: string | null): boolean => {
      const dragging = draggingId.value;
      if (!parentId || !dragging) return true;
      let cursor: string | null = parentId;
      let guard = 0;
      while (cursor && guard < 500) {
        if (cursor === dragging) return false;
        cursor = props.outline.items[cursor]?.parentId ?? null;
        guard += 1;
      }
      return true;
    };

    const clearDrag = () => {
      draggingId.value = null;
      dropTarget.value = null;
    };

    const startDrag = (event: DragEvent, id: string) => {
      draggingId.value = id;
      dropTarget.value = null;
      if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', id);
      }
    };

    const zoneFromPointer = (event: DragEvent, row: SortRow): DropZone | null => {
      if (row.kind === 'slot') return 'inner';
      const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
      const ratio = (event.clientY - rect.top) / Math.max(rect.height, 1);
      if (ratio < 0.3) return 'before';
      if (ratio > 0.7) return 'after';
      return row.canContain ? 'inner' : ratio < 0.5 ? 'before' : 'after';
    };

    const acceptDrag = (event: DragEvent, key: string, parentId: string | null, row: SortRow) => {
      if (!draggingId.value) return;
      if (row.kind === 'element' && row.id === draggingId.value) return;
      if (!canDropIn(parentId)) return;
      const zone = zoneFromPointer(event, row);
      if (!zone) return;
      if (zone === 'inner' && !row.canContain) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
      dropTarget.value = { key, zone };
    };

    const onRowDragOver = (event: DragEvent, row: SortRow) => {
      if (row.kind === 'slot') acceptDrag(event, row.key, row.hostId, row);
      else acceptDrag(event, row.key, row.id, row);
    };

    const onRootDragOver = (event: DragEvent) => {
      const dragging = draggingId.value;
      if (!dragging) return;
      const rootIds = props.outline.rootIds;
      if (!rootIds.length) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
      dropTarget.value = { key: 'root', zone: 'inner' };
    };

    const dropInto = (
      sourceKey: string,
      sourceIndex: number,
      parentId: string | null,
      slot: string | null,
      insertAt?: number,
    ) => {
      const dragging = draggingId.value;
      if (!dragging) return;
      const destKey = listKeyOf(parentId, slot);
      const destIds = props.outline.lists[destKey] ?? [];
      // 追加到列表末尾；同列表内拖动时源元素本身会被移除，末尾下标要减 1
      const rawIndex = insertAt ?? destIds.length;
      const index = finalDropIndex(sourceKey, sourceIndex, destKey, rawIndex);
      props.moveElement(dragging, { parentId, slot, index });
    };

    const onRowDrop = (event: DragEvent, row: SortRow) => {
      event.preventDefault();
      const dragging = draggingId.value;
      const target = dropTarget.value;
      if (!dragging || !target || target.key !== row.key) {
        clearDrag();
        return;
      }
      const sourceItem = props.outline.items[dragging];
      if (!sourceItem) {
        clearDrag();
        return;
      }
      const sourceKey = listKeyOf(sourceItem.parentId, sourceItem.slot);
      const sourceIndex = (props.outline.lists[sourceKey] ?? []).indexOf(dragging);
      if (sourceIndex < 0) {
        clearDrag();
        return;
      }

      if (target.zone === 'inner') {
        if (row.kind === 'slot') {
          dropInto(sourceKey, sourceIndex, row.hostId, row.slotName);
        } else if (row.id) {
          dropInto(sourceKey, sourceIndex, row.id, null);
        }
      } else if (row.kind === 'element' && row.id) {
        const targetItem = props.outline.items[row.id];
        if (!targetItem) {
          clearDrag();
          return;
        }
        const destKey = listKeyOf(targetItem.parentId, targetItem.slot);
        const destIds = props.outline.lists[destKey] ?? [];
        const targetIndex = destIds.indexOf(row.id);
        if (targetIndex < 0) {
          clearDrag();
          return;
        }
        const insertBefore = target.zone === 'before' ? targetIndex : targetIndex + 1;
        const index = finalDropIndex(sourceKey, sourceIndex, destKey, insertBefore);
        props.moveElement(dragging, { parentId: targetItem.parentId, slot: targetItem.slot, index });
      }
      clearDrag();
    };

    const onRootDrop = (event: DragEvent) => {
      event.preventDefault();
      const dragging = draggingId.value;
      const target = dropTarget.value;
      if (!dragging || !target || target.key !== 'root') {
        clearDrag();
        return;
      }
      const sourceItem = props.outline.items[dragging];
      if (!sourceItem) {
        clearDrag();
        return;
      }
      const sourceKey = listKeyOf(sourceItem.parentId, sourceItem.slot);
      const sourceIndex = (props.outline.lists[sourceKey] ?? []).indexOf(dragging);
      if (sourceIndex >= 0) dropInto(sourceKey, sourceIndex, null, null);
      clearDrag();
    };

    const renderRow = (row: SortRow) => {
      const isSlot = row.kind === 'slot';
      const indicator = dropTarget.value;
      const activeZone = indicator && indicator.key === row.key ? indicator.zone : null;
      const dropClass =
        activeZone === 'before'
          ? rowDropBeforeClass
          : activeZone === 'after'
            ? rowDropAfterClass
            : activeZone === 'inner'
              ? rowDropInnerClass
              : '';
      const collapsed = collapsedKeys.value.has(row.key);
      const indent = { paddingLeft: `${8 + row.depth * INDENT_STEP}px` };

      if (isSlot) {
        return (
          <div
            key={row.key}
            class={cx(slotRowClass, dropClass)}
            style={indent}
            onDragover={(event) => onRowDragOver(event as DragEvent, row)}
            onDrop={(event) => onRowDrop(event as DragEvent, row)}
          >
            <span class={gripClass} aria-hidden="true">
              <CornerDownRight size={13} />
            </span>
            <span class={rowLabelClass} title={`插槽 ${row.label}`}>
              插槽 · {row.label}
            </span>
            <span class={badgeClass}>{row.childCount ? `${row.childCount} 项` : '空'}</span>
            {row.children.length ? (
              <button
                type="button"
                class={smallIconButtonClass}
                title={collapsed ? '展开' : '收起'}
                aria-label={collapsed ? '展开插槽' : '收起插槽'}
                onClick={() => toggleCollapsed(row.key)}
              >
                {collapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
              </button>
            ) : (
              <span style={{ width: '26px', flexShrink: 0 }} aria-hidden="true" />
            )}
          </div>
        );
      }

      return (
        <div
          key={row.key}
          class={cx(rowClass, dropClass)}
          style={indent}
          data-dragging={draggingId.value === row.id ? 'true' : 'false'}
          draggable
          onDragstart={(event) => startDrag(event as DragEvent, row.id as string)}
          onDragend={clearDrag}
          onDragover={(event) => onRowDragOver(event as DragEvent, row)}
          onDrop={(event) => onRowDrop(event as DragEvent, row)}
        >
          {row.children.length ? (
            <button
              type="button"
              class={smallIconButtonClass}
              title={collapsed ? '展开子组件' : '收起子组件'}
              aria-label={collapsed ? '展开子组件' : '收起子组件'}
              onClick={() => toggleCollapsed(row.key)}
            >
              {collapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
            </button>
          ) : (
            <span class={gripClass} aria-hidden="true">
              <GripVertical size={14} />
            </span>
          )}
          <span class={rowLabelClass} title={row.label}>
            {row.label}
          </span>
          {row.canContain ? (
            <span class={badgeClass}>
              {row.childCount} 项
              {row.children.some((child) => child.kind === 'slot') ? <span class={countClass}>含插槽</span> : null}
            </span>
          ) : null}
          <button
            type="button"
            class={smallIconButtonClass}
            title="上移"
            aria-label={`上移 ${row.label}`}
            onClick={() => props.moveByOffset(row.id as string, -1)}
          >
            <ArrowUp size={14} />
          </button>
          <button
            type="button"
            class={smallIconButtonClass}
            title="下移"
            aria-label={`下移 ${row.label}`}
            onClick={() => props.moveByOffset(row.id as string, 1)}
          >
            <ArrowDown size={14} />
          </button>
        </div>
      );
    };

    return () => (
      <div>
        <div class={hintClass}>拖动组件改变顺序：拖到行的上下边缘 = 排到前后，拖到容器中间 = 放进该容器。</div>
        <div
          class={rootDropClass}
          data-active={dropTarget.value?.key === 'root' ? 'true' : 'false'}
          onDragover={onRootDragOver}
          onDrop={onRootDrop}
        >
          拖到这里移回页面顶级
        </div>
        {visibleRows.value.length ? (
          <div>{visibleRows.value.map(renderRow)}</div>
        ) : (
          <div class={emptyClass}>页面还没有可调整的组件。</div>
        )}
      </div>
    );
  },
});
