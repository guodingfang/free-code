import { computed, defineComponent } from 'vue';
import { ElSelect, ElOption, ElTooltip } from 'element-plus';
import { css } from '@emotion/css';
import { ArrowDownLeft, ArrowUpRight, GitCompareArrows, Unlink } from '@free-code/icons';
import { PanelEmpty } from '@free-code/ui';
import type { FlowNode, FlowEdge, FieldMapping } from '../types';
import { FLOW_COLORS, soft } from '../utils/flowColors';
import PanelShell from './PanelShell';
import { edgeKindOf, nodeKindLabel, relationMeta } from './relation';
import { hint, kindPill, relationClickable, relationName, relationRow, relationSub, sectionTitle } from './panelStyles';

// 字段映射行专属（只在这个面板出现）
const apiInfoBox = css({
  marginBottom: '8px',
  padding: '6px 8px',
  borderRadius: '6px',
  background: 'var(--background-color-subtle)',
  fontSize: '11.5px',
  lineHeight: '17px',
  color: 'var(--foreground-color-secondary)',
});
const mapRow = css({
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  marginBottom: '6px',
  padding: '6px 8px',
  border: '1px solid var(--border-color-light)',
  borderRadius: '7px',
  background: 'var(--background-color-white)',
});
const mapLabel = css({
  flex: '1',
  minWidth: '0',
  display: 'inline-flex',
  alignItems: 'center',
  gap: '4px',
  fontSize: '12px',
  color: 'var(--foreground-color)',
  overflow: 'hidden',
});
const mapLabelText = css({ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' });
const missTag = css({
  flexShrink: '0',
  padding: '0 4px',
  borderRadius: '4px',
  background: FLOW_COLORS.dangerSoft,
  color: FLOW_COLORS.danger,
  fontSize: '10px',
  lineHeight: '15px',
  whiteSpace: 'nowrap',
});
const mapSelect = css({ width: '96px', flexShrink: '0' });
const unbindButton = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '24px',
  height: '24px',
  flexShrink: '0',
  padding: 0,
  border: '1px solid var(--border-color-light)',
  borderRadius: '6px',
  background: 'var(--background-color-white)',
  color: 'var(--foreground-color-secondary)',
  cursor: 'pointer',
  transition: 'background-color .15s, border-color .15s, color .15s',
  '&:hover': {
    background: FLOW_COLORS.dangerSoft,
    borderColor: soft(FLOW_COLORS.danger, 40),
    color: FLOW_COLORS.danger,
  },
  '&:focus-visible': { outline: '2px solid var(--border-color-focus)', outlineOffset: '1px' },
});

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
          kind: edge.data?.mapping ? 'bind' : edgeKindOf(edge),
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
          kind: edge.data?.mapping ? 'bind' : edgeKindOf(edge),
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

    const renderRelations = (list: RelItem[]) =>
      list.map((relation, index) => {
        const meta = relationMeta(relation.kind);
        return (
          <button
            type="button"
            key={index}
            class={[relationRow, relationClickable].join(' ')}
            title={`跳转到「${relation.other}」`}
            onClick={() => jump(relation.otherId)}
          >
            <span class={kindPill} style={{ background: meta.background, color: meta.color }}>
              {meta.label}
            </span>
            <span class={relationName}>{relation.other}</span>
            {relation.mapping ? (
              <span class={relationSub}>{relation.mapping.slotLabel}</span>
            ) : relation.summary ? (
              <span class={relationSub}>{relation.summary}</span>
            ) : null}
          </button>
        );
      });

    return () => {
      const node = props.node;
      if (!node || !node.data) {
        return (
          <PanelShell title="字段映射" icon={GitCompareArrows}>
            <PanelEmpty
              icon="lucide:mouse-pointer-click"
              title="未选中节点"
              hint="点击数据源或组件节点，查看与修改字段映射、双向跳转上下游"
            />
          </PanelShell>
        );
      }
      const data: any = node.data;
      const isComponent = data.nodeType === 'component';
      const isApi = data.sourceType === 'api';
      const rows = mappingRows.value;

      return (
        <PanelShell
          title={String(data.label ?? '-')}
          icon={typeof data.icon === 'string' && data.icon ? data.icon : GitCompareArrows}
          accent={(typeof data.accent === 'string' && data.accent) || FLOW_COLORS.primary}
          typeLabel={nodeKindLabel(data)}
        >
          {/* 组件：整包数据源信息（只读摘要）+ 字段级映射（可编辑） */}
          {isComponent && (
            <>
              <div class={sectionTitle}>字段映射 · 改后点右上「保存」写回页面</div>
              {apiInfo.value ? (
                <div class={apiInfoBox}>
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
                          <span class={mapLabelText}>{row.slotLabel}</span>
                          {row.resolved ? null : <span class={missTag}>未命中</span>}
                        </span>
                      </ElTooltip>
                      <ElSelect
                        size="small"
                        class={mapSelect}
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
                        <button
                          type="button"
                          class={unbindButton}
                          aria-label={`解除「${row.slotLabel}」的字段映射`}
                          onClick={() => unbind(row)}
                        >
                          <Unlink size={13} strokeWidth={1.9} />
                        </button>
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
            </>
          )}

          {/* api：下游字段消费预览 */}
          {isApi && (
            <>
              <div class={sectionTitle}>
                <ArrowUpRight size={12} strokeWidth={2} />
                我喂给谁 · 字段级
              </div>
              {downstream.value.length ? renderRelations(downstream.value) : <div class={hint}>暂无下游消费</div>}
            </>
          )}

          {!isComponent && (
            <>
              {upstream.value.length ? (
                <>
                  <div class={sectionTitle}>
                    <ArrowDownLeft size={12} strokeWidth={2} />
                    上游
                  </div>
                  {renderRelations(upstream.value)}
                </>
              ) : null}
              {downstream.value.length && !isApi ? (
                <>
                  <div class={sectionTitle}>
                    <ArrowUpRight size={12} strokeWidth={2} />
                    下游
                  </div>
                  {renderRelations(downstream.value)}
                </>
              ) : null}
            </>
          )}

          {isComponent && (
            <>
              {upstream.value.length ? (
                <>
                  <div class={sectionTitle}>
                    <ArrowDownLeft size={12} strokeWidth={2} />
                    上游 · 数据提供
                  </div>
                  {renderRelations(upstream.value)}
                </>
              ) : null}
              {downstream.value.length ? (
                <>
                  <div class={sectionTitle}>
                    <ArrowUpRight size={12} strokeWidth={2} />
                    下游
                  </div>
                  {renderRelations(downstream.value)}
                </>
              ) : null}
            </>
          )}

          {!upstream.value.length && !downstream.value.length && !rows.length && !apiInfo.value ? (
            <PanelEmpty
              icon="lucide:unlink"
              title="该节点暂无映射或关联"
              hint="选中组件或接口节点后，这里会列出可编辑的字段映射"
            />
          ) : null}
        </PanelShell>
      );
    };
  },
});
