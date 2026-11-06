import { computed, defineComponent, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { ElDescriptions, ElDescriptionsItem, ElEmpty, ElMessage, ElSpace, ElTag } from 'element-plus';
import type { ModuleItem } from '@free-code/types';
import type { ITableColumn } from '@free-code/plugins/vxe-grid';
import { Button, Dialog } from '@free-code/ui';
import DetailGridPanel from '@/components/DetailGridPanel';
import { RowActions } from '@/components/list';
import {
  deleteLinkApi,
  getLinksApi,
  getMetricDetailApi,
  type LinkItem,
  type MetricDetail,
  type MetricItem,
} from '@/api';
import { confirmAction } from '@/utils/confirm';
import {
  CALC_MODE_LABEL,
  ENV_LABEL,
  ENV_TAG,
  GRANULARITY_LABEL,
  LINK_TYPE_LABEL,
  STATUS_LABEL,
  STATUS_TAG,
} from '../../constants';
import { monoTextClass, mutedClass, sectionHintClass, sectionTitleClass, tagListClass } from '../../styles';
import DataSourceBindDialog from './DataSourceBindDialog';
import StaleTag from '../../components/StaleTag';

const dataSourceLinkColumns: ITableColumn[] = [
  { field: 'targetName', title: '数据源', minWidth: 180, align: 'left', slots: { default: 'targetName' } },
  { field: 'env', title: '环境', width: 80, slots: { default: 'env' } },
  { field: 'priority', title: '优先级', width: 80 },
  { field: 'fieldMappings', title: '字段映射', minWidth: 260, align: 'left', slots: { default: 'fieldMappings' } },
  { field: 'stale', title: '状态', width: 100, slots: { default: 'stale' } },
  { field: 'action', title: '操作', width: 80, fixed: 'right', slots: { default: 'action' } },
];

const documentLinkColumns: ITableColumn[] = [
  { field: 'targetName', title: '文档', minWidth: 220, align: 'left', slots: { default: 'targetName' } },
  { field: 'linkType', title: '关联类型', width: 100, slots: { default: 'linkType' } },
  { field: 'evidenceChunkId', title: '证据切块', width: 130, slots: { default: 'evidenceChunkId' } },
  { field: 'stale', title: '状态', width: 100, slots: { default: 'stale' } },
  { field: 'action', title: '操作', width: 80, fixed: 'right', slots: { default: 'action' } },
];

export default defineComponent({
  name: 'MetricDetailDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    metricId: { type: String, default: '' },
    /** 外部编辑保存后 +1，让仍打开的详情重新取数 */
    refreshKey: { type: Number, default: 0 },
    modules: { type: Array as PropType<ModuleItem[]>, default: () => [] },
  },
  emits: ['update:modelValue', 'changed', 'edit'],
  setup(props, { emit }) {
    const loading = ref(false);
    const detail = ref<MetricDetail | null>(null);
    const links = ref<LinkItem[]>([]);
    const linksLoading = ref(false);
    const bindVisible = ref(false);

    const title = computed(() => detail.value?.name || '指标详情');
    const dataSourceLinks = computed(() => links.value.filter((link) => link.targetType === 'dataSource'));
    const documentLinks = computed(() => links.value.filter((link) => link.targetType === 'document'));
    const moduleName = (id?: string | null) =>
      id ? props.modules.find((module) => module.id === id)?.name || id : '全局';

    const loadLinks = async () => {
      if (!props.metricId) return;
      linksLoading.value = true;
      try {
        links.value = await getLinksApi({ sourceType: 'metric', sourceId: props.metricId });
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        linksLoading.value = false;
      }
    };

    const load = async () => {
      if (!props.metricId) return;
      loading.value = true;
      try {
        detail.value = await getMetricDetailApi(props.metricId);
        await loadLinks();
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        loading.value = false;
      }
    };

    watch(
      () => [props.modelValue, props.metricId, props.refreshKey] as const,
      ([visible]) => {
        if (!visible || !props.metricId) return;
        detail.value = null;
        links.value = [];
        load();
      },
    );

    const handleUnbind = async (link: LinkItem) => {
      const confirmed = await confirmAction(`确定解除与「${link.targetName || link.targetId}」的关联吗？`, {
        title: '解除关联',
        confirmText: '解除',
      });
      if (!confirmed) return;
      try {
        await deleteLinkApi(link.id);
        ElMessage.success('已解除');
        loadLinks();
        emit('changed');
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      }
    };

    const handleBound = () => {
      loadLinks();
      emit('changed');
    };

    const openEdit = () => {
      if (!detail.value) return;
      emit('edit', detail.value as MetricItem);
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        title={title.value}
        width="980px"
        contentHeight="74vh"
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
      >
        {{
          header: () => (
            <div class="flex min-w-0 flex-col gap-1.5 pr-10">
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-[17px] font-semibold leading-6 text-foreground-emphasis">{title.value}</span>
                {detail.value ? (
                  <>
                    <ElTag size="small" type={STATUS_TAG[detail.value.status] || 'info'}>
                      {STATUS_LABEL[detail.value.status] || detail.value.status}
                    </ElTag>
                    <ElTag size="small" type="info">
                      {CALC_MODE_LABEL[detail.value.calcMode] || detail.value.calcMode}
                    </ElTag>
                  </>
                ) : null}
              </div>
              {detail.value ? (
                <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-foreground-secondary">
                  <span class="font-mono">{detail.value.code}</span>
                  <span>模块：{moduleName(detail.value.moduleId)}</span>
                  {detail.value.unit ? <span>单位：{detail.value.unit}</span> : null}
                </div>
              ) : null}
            </div>
          ),
          default: () => (
            // 详情异步加载，给加载态一个可用的高度，避免弹窗先以几像素展开再跳高
            <div v-loading={loading.value} class="flex min-h-[280px] flex-col gap-4 overflow-auto">
              {detail.value ? (
                <>
                  <ElDescriptions column={3} border size="small">
                    <ElDescriptionsItem label="编码">{detail.value.code}</ElDescriptionsItem>
                    <ElDescriptionsItem label="状态">
                      <ElTag size="small" type={STATUS_TAG[detail.value.status] || 'info'}>
                        {STATUS_LABEL[detail.value.status] || detail.value.status}
                      </ElTag>
                    </ElDescriptionsItem>
                    <ElDescriptionsItem label="计算方式">
                      {CALC_MODE_LABEL[detail.value.calcMode] || detail.value.calcMode}
                    </ElDescriptionsItem>
                    <ElDescriptionsItem label="单位">{detail.value.unit || '—'}</ElDescriptionsItem>
                    <ElDescriptionsItem label="统计粒度">
                      {detail.value.granularity ? GRANULARITY_LABEL[detail.value.granularity] : '—'}
                    </ElDescriptionsItem>
                    <ElDescriptionsItem label="归属模块">{moduleName(detail.value.moduleId)}</ElDescriptionsItem>
                    <ElDescriptionsItem label="维度" span={3}>
                      {detail.value.dimensions?.length ? (
                        <div class={tagListClass}>
                          {detail.value.dimensions.map((dimension) => (
                            <ElTag key={dimension} size="small" type="info">
                              {dimension}
                            </ElTag>
                          ))}
                        </div>
                      ) : (
                        '—'
                      )}
                    </ElDescriptionsItem>
                    <ElDescriptionsItem label="指标定义" span={3}>
                      {detail.value.definition || '—'}
                    </ElDescriptionsItem>
                    <ElDescriptionsItem label="公式 / 取值引用" span={3}>
                      <pre class="m-0 whitespace-pre-wrap wrap-break-word font-mono text-xs">
                        {detail.value.formulaRef || '—'}
                      </pre>
                    </ElDescriptionsItem>
                    <ElDescriptionsItem label="负责人">{detail.value.ownerName || '—'}</ElDescriptionsItem>
                    <ElDescriptionsItem label="创建时间">{detail.value.createdAt}</ElDescriptionsItem>
                    <ElDescriptionsItem label="更新时间">{detail.value.updatedAt}</ElDescriptionsItem>
                  </ElDescriptions>

                  <div>
                    <div class="mb-2 flex items-center gap-2">
                      <span class={sectionTitleClass}>数据源绑定 ({dataSourceLinks.value.length})</span>
                      <span class={sectionHintClass}>同一数据源的多环境是独立记录</span>
                      <span class="flex-1" />
                      <Button size="small" onClick={() => (bindVisible.value = true)}>
                        绑定数据源
                      </Button>
                    </div>
                    <DetailGridPanel
                      columns={dataSourceLinkColumns}
                      data={dataSourceLinks.value}
                      loading={linksLoading.value}
                      height={300}
                      padded={false}
                      hint="暂无数据源绑定"
                    >
                      {{
                        targetName: ({ row }: { row: LinkItem }) => (
                          <div class="flex flex-col gap-0.5">
                            <span>{row.targetName || row.targetId}</span>
                            <span class={mutedClass}>{row.targetId}</span>
                          </div>
                        ),
                        env: ({ row }: { row: LinkItem }) =>
                          row.env ? (
                            <ElTag size="small" type={ENV_TAG[row.env] || 'info'}>
                              {ENV_LABEL[row.env] || row.env}
                            </ElTag>
                          ) : (
                            '—'
                          ),
                        fieldMappings: ({ row }: { row: LinkItem }) =>
                          row.fieldMappings?.length ? (
                            <div class="flex flex-col gap-0.5">
                              {row.fieldMappings.map((mapping) => (
                                <span class={monoTextClass}>
                                  {mapping.sourcePath} → {mapping.metricField}
                                  {mapping.transform ? ` (${mapping.transform})` : ''}
                                </span>
                              ))}
                            </div>
                          ) : (
                            '—'
                          ),
                        stale: ({ row }: { row: LinkItem }) => (
                          <StaleTag stale={row.stale} staleReason={row.staleReason} />
                        ),
                        action: ({ row }: { row: LinkItem }) => (
                          <RowActions
                            actions={[
                              { key: 'unbind', label: '解除', type: 'danger', onClick: () => handleUnbind(row) },
                            ]}
                          />
                        ),
                      }}
                    </DetailGridPanel>
                  </div>

                  <div>
                    <div class="mb-2 flex items-center gap-2">
                      <span class={sectionTitleClass}>关联文档 ({documentLinks.value.length})</span>
                      <span class={sectionHintClass}>在文档详情的「关联」页签里建立文档 → 指标关联</span>
                    </div>
                    <DetailGridPanel
                      columns={documentLinkColumns}
                      data={documentLinks.value}
                      loading={linksLoading.value}
                      height={260}
                      padded={false}
                      hint="暂无关联文档"
                    >
                      {{
                        targetName: ({ row }: { row: LinkItem }) => (
                          <div class="flex flex-col gap-0.5">
                            <span>{row.targetName || row.targetId}</span>
                            <span class={mutedClass}>{row.targetId}</span>
                          </div>
                        ),
                        linkType: ({ row }: { row: LinkItem }) => LINK_TYPE_LABEL[row.linkType] || row.linkType,
                        evidenceChunkId: ({ row }: { row: LinkItem }) => row.evidenceChunkId || '—',
                        stale: ({ row }: { row: LinkItem }) => (
                          <StaleTag stale={row.stale} staleReason={row.staleReason} />
                        ),
                        action: ({ row }: { row: LinkItem }) => (
                          <RowActions
                            actions={[
                              { key: 'unbind', label: '解除', type: 'danger', onClick: () => handleUnbind(row) },
                            ]}
                          />
                        ),
                      }}
                    </DetailGridPanel>
                  </div>

                  <DataSourceBindDialog
                    v-model={bindVisible.value}
                    metric={detail.value as MetricItem}
                    onSaved={handleBound}
                  />
                </>
              ) : (
                <div class="flex flex-1 items-center justify-center">
                  {!loading.value ? <ElEmpty description="指标不存在或已删除" /> : null}
                </div>
              )}
            </div>
          ),
          footer: () => (
            <div class="flex items-center justify-end gap-2">
              <ElSpace>
                <Button size="small" onClick={load}>
                  刷新
                </Button>
                <Button size="small" onClick={openEdit} disabled={!detail.value}>
                  编辑指标
                </Button>
              </ElSpace>
            </div>
          ),
        }}
      </Dialog>
    );
  },
});
