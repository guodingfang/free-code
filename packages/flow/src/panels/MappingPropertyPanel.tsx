import { computed, defineComponent } from 'vue';
import { ElSelect, ElOption, ElButton, ElTooltip } from 'element-plus';
import { css } from '@emotion/css';
import { RenderIcon } from '@free-code/icons';
import type { FlowNode, FlowEdge, FieldMapping } from '../types';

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
const section = css({ marginTop: '6px' });
const sectionTitle = css({ fontSize: '12px', color: 'var(--el-text-color-secondary)', margin: '12px 0 6px' });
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
const relRow = css({
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  marginBottom: '4px',
  padding: '3px 6px',
  borderRadius: '4px',
  cursor: 'pointer',
  '&:hover': { background: 'var(--el-fill-color-light)' },
});
const relName = css({ flex: '1', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' });
const relSub = css({ color: 'var(--el-text-color-secondary)', fontSize: '11px', flexShrink: 0 });
const mapRow = css({ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' });
const mapLabel = css({
  flex: '1',
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  fontSize: '12px',
  color: 'var(--el-text-color-primary)',
});
const missDot = css({
  width: '7px',
  height: '7px',
  borderRadius: '50%',
  display: 'inline-block',
  flexShrink: 0,
  background: '#f56c6c',
});
const hint = css({ fontSize: '12px', color: 'var(--el-text-color-secondary)', lineHeight: '18px' });
const coarseTag = css({
  display: 'inline-block',
  padding: '0 6px',
  borderRadius: '4px',
  fontSize: '11px',
  lineHeight: '16px',
  background: 'var(--el-fill-color)',
  color: 'var(--el-text-color-secondary)',
});

// 关系种类（与 OverviewPropertyPanel 对齐的颜色/文案）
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

interface RelItem {
  kind: string;
  other: string;
  summary?: string;
  /** 点击跳选的另一端节点 id（无则不可跳） */
  otherId: string;
  mapping?: FieldMapping;
}

export default defineComponent({
  name: 'MappingPropertyPanel',
  props: {
    node: { type: Object as () => FlowNode | null, default: null },
    nodes: { type: Array as () => FlowNode[], default: () => [] },
    edges: { type: Array as () => FlowEdge[], default: () => [] },
    /** apiId → 候选源字段（供「源字段」下拉） */
    apiFields: { type: Object as () => Record<string, string[]>, default: () => ({}) },
  },
  emits: ['select', 'editField', 'unbind'],
  setup(props, { emit }) {
    const labelById = computed(() => {
      const labels: Record<string, string> = {};
      props.nodes.forEach((node) => {
        labels[node.id] = typeof node.data?.label === 'string' ? node.data.label : node.id;
      });
      return labels;
    });

    /** 选中组件（elementsMap 元素 id） */
    const componentId = computed(() => {
      const node = props.node;
      return node && node.data?.nodeType === 'component' ? (node.data.config?.id as string) || '' : '';
    });
    const apiIdOf = computed(() => {
      const node = props.node;
      return node && node.data?.sourceType === 'api' ? (node.data.config?.apiId as string) || '' : '';
    });
    const apiInfo = computed<any>(() => props.node?.data?.config?.apiInfo || null);

    const jump = (id: string) => {
      if (id) emit('select', id);
    };

    /** 上游/下游（导航，全部行可点击跳选对端） */
    const upstream = computed<RelItem[]>(() => {
      const node = props.node;
      if (!node) return [];
      return props.edges
        .filter((edge) => edge.target === node.id)
        .map((edge) => ({
          kind: edge.data?.mapping ? 'bind' : edgeKind(edge),
          other: labelById.value[edge.source] || edge.source,
          otherId: edge.source,
          mapping: edge.data?.mapping,
        }));
    });
    const downstream = computed<RelItem[]>(() => {
      const node = props.node;
      if (!node) return [];
      return props.edges
        .filter((edge) => edge.source === node.id)
        .map((edge) => ({
          kind: edge.data?.mapping ? 'bind' : edgeKind(edge),
          other: labelById.value[edge.target] || edge.target,
          otherId: edge.target,
          mapping: edge.data?.mapping,
        }));
    });

    /** 选中组件的字段映射条目（按槽位稳定） */
    const mappingRows = computed<FieldMapping[]>(() => {
      if (!componentId.value) return [];
      return props.edges
        .map((edge) => edge.data?.mapping)
        .filter((mapping): mapping is FieldMapping => !!mapping && mapping.compId === componentId.value);
    });

    const editField = (mapping: FieldMapping, field: string) => {
      if (field === mapping.field) return;
      emit('editField', { compId: mapping.compId, slotKey: mapping.slotKey, field });
    };
    const unbind = (mapping: FieldMapping) => {
      emit('unbind', { compId: mapping.compId, slotKey: mapping.slotKey });
    };

    return () => {
      const node = props.node;
      if (!node || !node.data) {
        return (
          <div class={panel}>
            <div class={emptyHint}>
              点击数据源 / 组件节点，
              <br />
              查看与修改字段映射、双向跳转上下游。
            </div>
          </div>
        );
      }
      const meta = KIND_META;
      const renderRel = (list: RelItem[]) =>
        list.map((relation, index) => {
          const kindMeta = meta[relation.kind];
          return (
            <div key={index} class={relRow} onClick={() => jump(relation.otherId)}>
              <span class={tag} style={{ background: kindMeta ? kindMeta.color : '#909399' }}>
                {kindMeta ? kindMeta.label : '关联'}
              </span>
              <span class={relName}>{relation.other}</span>
              {relation.mapping ? (
                <span class={relSub}>{relation.mapping.slotLabel}</span>
              ) : relation.summary ? (
                <span class={relSub}>{relation.summary}</span>
              ) : null}
            </div>
          );
        });

      const isComponent = node.data.nodeType === 'component';
      const isApi = node.data.sourceType === 'api';
      const rows = mappingRows.value;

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

          {/* 组件：整包数据源信息（只读摘要）+ 字段级映射（可编辑） */}
          {isComponent && (
            <div class={section}>
              <div class={sectionTitle}>数据映射（改后点右上「保存」写回页面）</div>
              {apiInfo.value ? (
                <div class={hint} style={{ marginBottom: '8px' }}>
                  数据源：{apiInfo.value.apiName}
                  {!apiInfo.value.structured
                    ? ` · 整包绑定${apiInfo.value.sourceField ? `，sourceField=${apiInfo.value.sourceField}` : ''}`
                    : ''}
                </div>
              ) : null}

              {rows.length ? (
                rows.map((row) => {
                  const options = (row.apiId && props.apiFields[row.apiId]) || [];
                  return (
                    <div key={row.slotKey} class={mapRow}>
                      <ElTooltip content={row.slotLabel} placement="top" show-after={300}>
                        <span class={mapLabel}>
                          {row.slotLabel}
                          {!row.resolved ? <span class={missDot} style={{ marginLeft: '4px' }} /> : null}
                        </span>
                      </ElTooltip>
                      <ElSelect
                        size="small"
                        style={{ width: '96px', flexShrink: 0 }}
                        modelValue={row.field}
                        filterable
                        allow-create
                        default-first-option
                        onUpdate:modelValue={(value: string) => editField(row, value)}
                      >
                        {options.map((field) => (
                          <ElOption key={field} value={field} label={field} />
                        ))}
                      </ElSelect>
                      <ElTooltip content="解除该槽位映射（清空字段）" placement="top">
                        <ElButton size="small" text type="danger" style={{ flexShrink: 0 }} onClick={() => unbind(row)}>
                          ✕
                        </ElButton>
                      </ElTooltip>
                    </div>
                  );
                })
              ) : apiInfo.value && !apiInfo.value.structured ? (
                <div class={hint}>该组件无结构化消费槽位，映射为整包数据（可在数据源 sourceField 层管理）。</div>
              ) : !apiInfo.value ? (
                <div class={hint}>该组件未绑定数据源。</div>
              ) : (
                <div class={hint}>该组件没有可编辑的字段槽位。</div>
              )}
            </div>
          )}

          {/* api：下游字段消费预览 */}
          {isApi && (
            <div class={section}>
              <div class={sectionTitle}>→ 我喂给谁（字段级）</div>
              {downstream.value.length ? renderRel(downstream.value) : <div class={hint}>暂无下游消费</div>}
            </div>
          )}

          {!isComponent && (
            <>
              {upstream.value.length ? (
                <div class={section}>
                  <div class={sectionTitle}>← 上游</div>
                  {renderRel(upstream.value)}
                </div>
              ) : null}
              {downstream.value.length && !isApi ? (
                <div class={section}>
                  <div class={sectionTitle}>→ 下游</div>
                  {renderRel(downstream.value)}
                </div>
              ) : null}
            </>
          )}

          {isComponent && (
            <>
              {upstream.value.length ? (
                <div class={section}>
                  <div class={sectionTitle}>← 上游（数据提供）</div>
                  {renderRel(upstream.value)}
                </div>
              ) : null}
              {downstream.value.length ? (
                <div class={section}>
                  <div class={sectionTitle}>→ 下游</div>
                  {renderRel(downstream.value)}
                </div>
              ) : null}
            </>
          )}

          {!upstream.value.length && !downstream.value.length && !rows.length && !apiInfo.value ? (
            <div class={emptyHint}>该节点暂无映射或关联</div>
          ) : null}
        </div>
      );
    };
  },
});
