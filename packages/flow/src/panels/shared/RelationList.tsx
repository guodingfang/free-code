import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { kindPill, relationClickable, relationName, relationRow, relationSub } from '../panelStyles';
import { relationMeta } from '../relation';

/** 关系行数据：总览只展示，字段映射面板可点击跳选对端节点 */
export interface RelationItem {
  kind: string;
  other: string;
  summary?: string;
  /** 点击跳选的另一端节点 id（无则不可跳） */
  otherId?: string;
  mapping?: { slotLabel?: string };
}

/**
 * 上游/下游关系列表：替代两个面板里各写一遍的 renderRelations。
 * 传 onSelect + otherId 时渲染为可点击按钮，否则渲染为静态行。
 */
export default defineComponent({
  name: 'RelationList',
  props: {
    items: { type: Array as PropType<RelationItem[]>, required: true },
    onSelect: { type: Function as unknown as PropType<((id: string) => void) | null>, default: null },
  },
  setup(props) {
    return () =>
      props.items.map((relation, index) => {
        const meta = relationMeta(relation.kind);
        const content = (
          <>
            <span class={kindPill} style={{ background: meta.background, color: meta.color }}>
              {meta.label}
            </span>
            <span class={relationName}>{relation.other}</span>
            {relation.mapping ? (
              <span class={relationSub}>{relation.mapping.slotLabel}</span>
            ) : relation.summary ? (
              <span class={relationSub}>{relation.summary}</span>
            ) : null}
          </>
        );

        return props.onSelect && relation.otherId !== undefined ? (
          <button
            type="button"
            key={index}
            class={[relationRow, relationClickable].join(' ')}
            title={`跳转到「${relation.other}」`}
            onClick={() => relation.otherId && props.onSelect?.(relation.otherId)}
          >
            {content}
          </button>
        ) : (
          <div key={index} class={relationRow}>
            {content}
          </div>
        );
      });
  },
});
