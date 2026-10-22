import { computed, defineComponent } from 'vue';
import { ArrowDownLeft, ArrowUpRight, Network } from '@free-code/icons';
import { PanelEmpty } from '@free-code/ui';
import type { FlowNode, FlowEdge } from '../types';
import { FLOW_COLORS } from '../utils/flowColors';
import PanelShell from './PanelShell';
import { edgeKindOf, nodeKindLabel, relationMeta } from './relation';
import {
  cardBox,
  infoKey,
  infoRow,
  infoValue,
  kindPill,
  relationName,
  relationRow,
  relationSub,
  sectionTitle,
} from './panelStyles';

export default defineComponent({
  name: 'OverviewPropertyPanel',
  props: {
    node: { type: Object as () => FlowNode | null, default: null },
    nodes: { type: Array as () => FlowNode[], default: () => [] },
    edges: { type: Array as () => FlowEdge[], default: () => [] },
  },
  setup(props) {
    const labelById = computed(() => {
      const labels: Record<string, string> = {};
      props.nodes.forEach((node) => {
        labels[node.id] = typeof node.data?.label === 'string' ? node.data.label : node.id;
      });
      return labels;
    });

    const infoRows = computed<Array<{ k: string; v: string }>>(() => {
      const node = props.node;
      if (!node) return [];
      const data: any = node.data || {};
      const config = (data.config || {}) as any;
      const rows: Array<{ k: string; v: string }> = [];
      if (data.nodeType === 'component') {
        rows.push({ k: '组件类型', v: String(config.type ?? '-') });
        rows.push({ k: '组件名', v: String(config.name ?? data.label ?? '-') });
        rows.push({ k: 'ID', v: String(config.id ?? '-') });
        if (config.parentName) rows.push({ k: '父级', v: String(config.parentName) });
        if (config.slot) rows.push({ k: '插槽', v: String(config.slot) });
      } else if (data.sourceType === 'api') {
        rows.push({ k: '数据接口', v: String(config.name ?? config.apiId ?? '-') });
        rows.push({ k: '类型', v: String(config.sourceType ?? 'api') });
        if (config.urlLine) rows.push({ k: '请求', v: String(config.urlLine) });
        rows.push({ k: '自动加载', v: config.autoLoad ? '是' : '否' });
        if (data.status) rows.push({ k: '运行时', v: statusText(data.status) });
      } else if (data.sourceType === 'dict') {
        rows.push({ k: '字典类型', v: String(config.dictType ?? '-') });
        if (data.status) rows.push({ k: '运行时', v: statusText(data.status) });
      } else if (data.sourceType === 'variable') {
        rows.push({ k: '变量名', v: String(config.varKey ?? '-') });
        if (config.type) rows.push({ k: '类型', v: String(config.type) });
        if (config.defaultValue !== undefined && config.defaultValue !== '') {
          rows.push({ k: '默认值', v: String(config.defaultValue) });
        }
      }
      return rows;
    });

    const incoming = computed(() => {
      const node = props.node;
      if (!node) return [];
      return props.edges
        .filter((edge) => edge.target === node.id)
        .map((edge) => ({
          kind: edgeKindOf(edge),
          summary: typeof edge.label === 'string' ? edge.label : '',
          other: labelById.value[edge.source] || edge.source,
        }));
    });
    const outgoing = computed(() => {
      const node = props.node;
      if (!node) return [];
      return props.edges
        .filter((edge) => edge.source === node.id)
        .map((edge) => ({
          kind: edgeKindOf(edge),
          summary: typeof edge.label === 'string' ? edge.label : '',
          other: labelById.value[edge.target] || edge.target,
        }));
    });

    const renderRelations = (list: Array<{ kind: string; summary: string; other: string }>) =>
      list.map((relation, index) => {
        const meta = relationMeta(relation.kind);
        return (
          <div key={index} class={relationRow}>
            <span class={kindPill} style={{ background: meta.background, color: meta.color }}>
              {meta.label}
            </span>
            <span class={relationName}>{relation.other}</span>
            {relation.summary ? <span class={relationSub}>{relation.summary}</span> : null}
          </div>
        );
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
      const hasRelation = incoming.value.length > 0 || outgoing.value.length > 0;

      return (
        <PanelShell
          title={String(data.label ?? '-')}
          icon={typeof data.icon === 'string' && data.icon ? data.icon : Network}
          accent={(typeof data.accent === 'string' && data.accent) || FLOW_COLORS.primary}
          typeLabel={nodeKindLabel(data)}
        >
          {infoRows.value.length ? (
            <div class={cardBox}>
              {infoRows.value.map((infoRowData, index) => (
                <div key={index} class={infoRow}>
                  <span class={infoKey}>{infoRowData.k}</span>
                  <span class={infoValue}>{infoRowData.v}</span>
                </div>
              ))}
            </div>
          ) : null}

          {incoming.value.length ? (
            <>
              <div class={sectionTitle}>
                <ArrowDownLeft size={12} strokeWidth={2} />
                上游 · 谁给它数据 / 谁包含它
              </div>
              {renderRelations(incoming.value)}
            </>
          ) : null}

          {outgoing.value.length ? (
            <>
              <div class={sectionTitle}>
                <ArrowUpRight size={12} strokeWidth={2} />
                下游 · 它喂给谁 / 触发谁
              </div>
              {renderRelations(outgoing.value)}
            </>
          ) : null}

          {!hasRelation && !infoRows.value.length ? (
            <PanelEmpty icon="lucide:unlink" title="该节点暂无关联信息" hint="它既没有上下游连线，也没有可展示的配置" />
          ) : null}
        </PanelShell>
      );
    };
  },
});

function statusText(status: string): string {
  if (status === 'loading') return '加载中…';
  if (status === 'error') return '加载失败';
  if (status === 'success') return '已加载（有数据）';
  return '未加载';
}
