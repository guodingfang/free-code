import { defineComponent } from 'vue';
import { ElSelect, ElOption, ElTooltip } from 'element-plus';
import { ArrowDownLeft, ArrowUpRight, GitCompareArrows, Unlink } from '@free-code/icons';
import { PanelEmpty } from '@free-code/ui';
import type { FlowNode, FlowEdge } from '../../types';
import { FLOW_COLORS } from '../../utils/flowColors';
import PanelShell from '../PanelShell';
import { hint, sectionTitle } from '../panelStyles';
import { nodeKindLabel } from '../relation';
import RelationList from '../shared/RelationList';
import {
  useMappingRelations,
  type MappingEditFieldPayload,
  type MappingUnbindPayload,
} from './composables/useMappingRelations';
import { apiInfoBox, mapLabel, mapLabelText, mapRow, mapSelect, missTag, unbindButton } from './styles';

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
    const relations = useMappingRelations({
      node: () => props.node,
      nodes: () => props.nodes,
      edges: () => props.edges,
      onSelect: (id: string) => emit('select', id),
      onEditField: (payload: MappingEditFieldPayload) => emit('editField', payload),
      onUnbind: (payload: MappingUnbindPayload) => emit('unbind', payload),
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
      const rows = relations.mappingRows.value;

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
              {relations.apiInfo.value ? (
                <div class={apiInfoBox}>
                  数据源：{relations.apiInfo.value.apiName}
                  {!relations.apiInfo.value.structured
                    ? ` · 整包绑定${relations.apiInfo.value.sourceField ? `，sourceField=${relations.apiInfo.value.sourceField}` : ''}`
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
                        onUpdate:modelValue={(value: string) => relations.editField(row, value)}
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
                          onClick={() => relations.unbind(row)}
                        >
                          <Unlink size={13} strokeWidth={1.9} />
                        </button>
                      </ElTooltip>
                    </div>
                  );
                })
              ) : relations.apiInfo.value && !relations.apiInfo.value.structured ? (
                <div class={hint}>该组件无结构化消费槽位，映射为整包数据（可在数据源 sourceField 层管理）。</div>
              ) : !relations.apiInfo.value ? (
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
              {relations.downstream.value.length ? (
                <RelationList items={relations.downstream.value} onSelect={relations.jump} />
              ) : (
                <div class={hint}>暂无下游消费</div>
              )}
            </>
          )}

          {!isComponent && (
            <>
              {relations.upstream.value.length ? (
                <>
                  <div class={sectionTitle}>
                    <ArrowDownLeft size={12} strokeWidth={2} />
                    上游
                  </div>
                  <RelationList items={relations.upstream.value} onSelect={relations.jump} />
                </>
              ) : null}
              {relations.downstream.value.length && !isApi ? (
                <>
                  <div class={sectionTitle}>
                    <ArrowUpRight size={12} strokeWidth={2} />
                    下游
                  </div>
                  <RelationList items={relations.downstream.value} onSelect={relations.jump} />
                </>
              ) : null}
            </>
          )}

          {isComponent && (
            <>
              {relations.upstream.value.length ? (
                <>
                  <div class={sectionTitle}>
                    <ArrowDownLeft size={12} strokeWidth={2} />
                    上游 · 数据提供
                  </div>
                  <RelationList items={relations.upstream.value} onSelect={relations.jump} />
                </>
              ) : null}
              {relations.downstream.value.length ? (
                <>
                  <div class={sectionTitle}>
                    <ArrowUpRight size={12} strokeWidth={2} />
                    下游
                  </div>
                  <RelationList items={relations.downstream.value} onSelect={relations.jump} />
                </>
              ) : null}
            </>
          )}

          {!relations.upstream.value.length &&
          !relations.downstream.value.length &&
          !rows.length &&
          !relations.apiInfo.value ? (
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
