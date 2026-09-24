import { computed, defineComponent } from 'vue';
import { css } from '@emotion/css';
import { RenderIcon } from '@free-code/icons';
import type { FlowNode, FlowEdge } from '../types';

const panel = css({
  width: '300px',
  flexShrink: '0',
  padding: '14px 16px',
  borderLeft: '1px solid var(--el-border-color-lighter)',
  background: 'var(--el-bg-color)',
  overflowY: 'auto',
  fontSize: '13px',
  color: 'var(--el-text-color-primary)',
});
const title = css({
  fontSize: '14px',
  fontWeight: 600,
  marginBottom: '12px',
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
});
const emptyHint = css({
  color: 'var(--el-text-color-secondary)',
  fontSize: '13px',
  textAlign: 'center',
  marginTop: '40px',
  lineHeight: '22px',
});
const tag = css({
  display: 'inline-block',
  padding: '1px 8px',
  borderRadius: '10px',
  fontSize: '11px',
  lineHeight: '18px',
  color: '#fff',
  marginRight: '6px',
  flexShrink: 0,
});
const row = css({ display: 'flex', alignItems: 'flex-start', marginBottom: '7px', lineHeight: '20px' });
const keyCell = css({ color: 'var(--el-text-color-secondary)', fontSize: '12px', width: '76px', flexShrink: 0 });
const valueCell = css({ flex: 1, minWidth: 0, wordBreak: 'break-all' });
const section = css({ marginTop: '6px' });
const sectionTitle = css({ fontSize: '12px', color: 'var(--el-text-color-secondary)', margin: '10px 0 6px' });
const relRow = css({ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px', padding: '2px 0' });

// edge 前缀 → 关系中文 + 颜色
const KIND_META: Record<string, { label: string; color: string }> = {
  tree: { label: '嵌套', color: '#909399' },
  bind: { label: '数据绑定', color: '#409eff' },
  trigger: { label: '事件触发', color: '#e6a23c' },
  varref: { label: '引用变量', color: '#13c2c2' },
  apiref: { label: '读取数据', color: '#9b59b6' },
};
const edgeKind = (edge: FlowEdge): string => {
  const prefix = String(edge.id || '').split('-')[0];
  return KIND_META[prefix] ? prefix : '';
};
const edgeSummary = (edge: FlowEdge): string => {
  const label = typeof edge.label === 'string' && edge.label ? edge.label : '';
  return label;
};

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
          kind: edgeKind(edge),
          summary: edgeSummary(edge),
          other: labelById.value[edge.source] || edge.source,
        }));
    });
    const outgoing = computed(() => {
      const node = props.node;
      if (!node) return [];
      return props.edges
        .filter((edge) => edge.source === node.id)
        .map((edge) => ({
          kind: edgeKind(edge),
          summary: edgeSummary(edge),
          other: labelById.value[edge.target] || edge.target,
        }));
    });

    return () => {
      const node = props.node;
      if (!node || !node.data) {
        return (
          <div class={panel}>
            <div class={emptyHint}>
              点击左侧任意节点，
              <br />
              查看它的类型、数据绑定与上下游关系。
            </div>
          </div>
        );
      }
      const meta = KIND_META;
      const renderRel = (list: Array<{ kind: string; summary: string; other: string }>) =>
        list.map((relation, index) => {
          const kindMeta = meta[relation.kind];
          return (
            <div key={index} class={relRow}>
              {kindMeta ? (
                <span class={tag} style={{ background: kindMeta.color }}>
                  {kindMeta.label}
                </span>
              ) : (
                <span class={tag} style={{ background: '#909399' }}>
                  关联
                </span>
              )}
              <span class={valueCell}>{relation.other}</span>
              {relation.summary ? (
                <span class={keyCell} style={{ width: 'auto' }}>
                  {relation.summary}
                </span>
              ) : null}
            </div>
          );
        });

      return (
        <div class={panel}>
          <div class={title}>
            {typeof node.data.icon === 'string' && node.data.icon ? (
              <span style={{ display: 'inline-flex' }}>
                <RenderIcon icon={node.data.icon} size={15} />
              </span>
            ) : null}
            <span>{String(node.data.label ?? '-')}</span>
          </div>

          {infoRows.value.length ? (
            <div class={section}>
              {infoRows.value.map((infoRow, index) => (
                <div key={index} class={row}>
                  <span class={keyCell}>{infoRow.k}</span>
                  <span class={valueCell}>{infoRow.v}</span>
                </div>
              ))}
            </div>
          ) : null}

          {incoming.value.length ? (
            <div class={section}>
              <div class={sectionTitle}>← 上游（谁给它数据 / 谁包含它）</div>
              {renderRel(incoming.value)}
            </div>
          ) : null}

          {outgoing.value.length ? (
            <div class={section}>
              <div class={sectionTitle}>→ 下游（它包含谁 / 触发谁 / 数据喂给谁）</div>
              {renderRel(outgoing.value)}
            </div>
          ) : null}

          {!incoming.value.length && !outgoing.value.length && !infoRows.value.length ? (
            <div class={emptyHint}>该节点暂无关联信息</div>
          ) : null}
        </div>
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
