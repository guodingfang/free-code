import { defineComponent } from 'vue';
import { ArrowDownLeft, ArrowUpRight, Network } from '@free-code/icons';
import { PanelEmpty } from '@free-code/ui';
import type { FlowNode, FlowEdge } from '../../types';
import { FLOW_COLORS } from '../../utils/flowColors';
import PanelShell from '../PanelShell';
import { cardBox, infoKey, infoRow, infoValue, sectionTitle } from '../panelStyles';
import { nodeKindLabel } from '../relation';
import RelationList from '../shared/RelationList';
import { useOverviewRelations } from './composables/useOverviewRelations';

export default defineComponent({
  name: 'OverviewPropertyPanel',
  props: {
    node: { type: Object as () => FlowNode | null, default: null },
    nodes: { type: Array as () => FlowNode[], default: () => [] },
    edges: { type: Array as () => FlowEdge[], default: () => [] },
  },
  setup(props) {
    const relations = useOverviewRelations({
      node: () => props.node,
      nodes: () => props.nodes,
      edges: () => props.edges,
    });

    return () => {
      const node = props.node;
      if (!node || !node.data) {
        return (
          <PanelShell title="数据流总览" icon={Network}>
            <PanelEmpty
              icon="lucide:mouse-pointer-click"
              title="未选中节点"
              hint="点击左侧任意节点，查看它的类型、数据绑定与上下游关系"
            />
          </PanelShell>
        );
      }
      const data: any = node.data;
      const hasRelation = relations.incoming.value.length > 0 || relations.outgoing.value.length > 0;

      return (
        <PanelShell
          title={String(data.label ?? '-')}
          icon={typeof data.icon === 'string' && data.icon ? data.icon : Network}
          accent={(typeof data.accent === 'string' && data.accent) || FLOW_COLORS.primary}
          typeLabel={nodeKindLabel(data)}
        >
          {relations.infoRows.value.length ? (
            <div class={cardBox}>
              {relations.infoRows.value.map((infoRowData, index) => (
                <div key={index} class={infoRow}>
                  <span class={infoKey}>{infoRowData.k}</span>
                  <span class={infoValue}>{infoRowData.v}</span>
                </div>
              ))}
            </div>
          ) : null}

          {relations.incoming.value.length ? (
            <>
              <div class={sectionTitle}>
                <ArrowDownLeft size={12} strokeWidth={2} />
                上游 · 谁给它数据 / 谁包含它
              </div>
              <RelationList items={relations.incoming.value} />
            </>
          ) : null}

          {relations.outgoing.value.length ? (
            <>
              <div class={sectionTitle}>
                <ArrowUpRight size={12} strokeWidth={2} />
                下游 · 它喂给谁 / 触发谁
              </div>
              <RelationList items={relations.outgoing.value} />
            </>
          ) : null}

          {!hasRelation && !relations.infoRows.value.length ? (
            <PanelEmpty icon="lucide:unlink" title="该节点暂无关联信息" hint="它既没有上下游连线，也没有可展示的配置" />
          ) : null}
        </PanelShell>
      );
    };
  },
});
