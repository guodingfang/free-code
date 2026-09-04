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
const k = css({ color: 'var(--el-text-color-secondary)', fontSize: '12px', width: '76px', flexShrink: 0 });
const v = css({ flex: 1, minWidth: 0, wordBreak: 'break-all' });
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
const edgeKind = (e: FlowEdge): string => {
  const prefix = String(e.id || '').split('-')[0];
  return KIND_META[prefix] ? prefix : '';
};
const edgeSummary = (e: FlowEdge): string => {
  const label = typeof e.label === 'string' && e.label ? e.label : '';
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
      const m: Record<string, string> = {};
      props.nodes.forEach((n) => {
        m[n.id] = typeof n.data?.label === 'string' ? n.data.label : n.id;
      });
      return m;
    });

    const infoRows = computed<Array<{ k: string; v: string }>>(() => {
      const n = props.node;
      if (!n) return [];
      const d: any = n.data || {};
      const cfg = (d.config || {}) as any;
      const rows: Array<{ k: string; v: string }> = [];
      if (d.nodeType === 'component') {
        rows.push({ k: '组件类型', v: String(cfg.type ?? '-') });
        rows.push({ k: '组件名', v: String(cfg.name ?? d.label ?? '-') });
        rows.push({ k: 'ID', v: String(cfg.id ?? '-') });
        if (cfg.parentName) rows.push({ k: '父级', v: String(cfg.parentName) });
        if (cfg.slot) rows.push({ k: '插槽', v: String(cfg.slot) });
      } else if (d.sourceType === 'api') {
        rows.push({ k: '数据接口', v: String(cfg.name ?? cfg.apiId ?? '-') });
        rows.push({ k: '类型', v: String(cfg.sourceType ?? 'api') });
        if (cfg.urlLine) rows.push({ k: '请求', v: String(cfg.urlLine) });
        rows.push({ k: '自动加载', v: cfg.autoLoad ? '是' : '否' });
        if (d.status) rows.push({ k: '运行时', v: statusText(d.status) });
      } else if (d.sourceType === 'dict') {
        rows.push({ k: '字典类型', v: String(cfg.dictType ?? '-') });
        if (d.status) rows.push({ k: '运行时', v: statusText(d.status) });
      } else if (d.sourceType === 'variable') {
        rows.push({ k: '变量名', v: String(cfg.varKey ?? '-') });
        if (cfg.type) rows.push({ k: '类型', v: String(cfg.type) });
        if (cfg.defaultValue !== undefined && cfg.defaultValue !== '') {
          rows.push({ k: '默认值', v: String(cfg.defaultValue) });
        }
      }
      return rows;
    });

    const incoming = computed(() => {
      const n = props.node;
      if (!n) return [];
      return props.edges
        .filter((e) => e.target === n.id)
        .map((e) => ({ kind: edgeKind(e), summary: edgeSummary(e), other: labelById.value[e.source] || e.source }));
    });
    const outgoing = computed(() => {
      const n = props.node;
      if (!n) return [];
      return props.edges
        .filter((e) => e.source === n.id)
        .map((e) => ({ kind: edgeKind(e), summary: edgeSummary(e), other: labelById.value[e.target] || e.target }));
    });

    return () => {
      const n = props.node;
      if (!n || !n.data) {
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
        list.map((r, i) => {
          const km = meta[r.kind];
          return (
            <div key={i} class={relRow}>
              {km ? (
                <span class={tag} style={{ background: km.color }}>
                  {km.label}
                </span>
              ) : (
                <span class={tag} style={{ background: '#909399' }}>
                  关联
                </span>
              )}
              <span class={v}>{r.other}</span>
              {r.summary ? (
                <span class={k} style={{ width: 'auto' }}>
                  {r.summary}
                </span>
              ) : null}
            </div>
          );
        });

      return (
        <div class={panel}>
          <div class={title}>
            {typeof n.data.icon === 'string' && n.data.icon ? (
              <span style={{ display: 'inline-flex' }}>
                <RenderIcon icon={n.data.icon} size={15} />
              </span>
            ) : null}
            <span>{String(n.data.label ?? '-')}</span>
          </div>

          {infoRows.value.length ? (
            <div class={section}>
              {infoRows.value.map((r, i) => (
                <div key={i} class={row}>
                  <span class={k}>{r.k}</span>
                  <span class={v}>{r.v}</span>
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
