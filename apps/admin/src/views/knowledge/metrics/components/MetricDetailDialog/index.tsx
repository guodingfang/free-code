import { defineComponent, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { ElTag } from 'element-plus';
import CopyIcon from '~icons/lucide/copy';
import Plus from '~icons/lucide/plus';
import RefreshCw from '~icons/lucide/refresh-cw';
import type { ModuleItem } from '@free-code/types';
import { Button } from '@free-code/ui';
import DetailDialog from '@/components/DetailDialog';
import { hasAuth } from '@/router/utils/auth';
import type { LinkItem, MetricItem } from '@/api';
import { codeChipClass } from '@/style/detail-layout';
import { CALC_MODE_LABEL, STATUS_LABEL, STATUS_TAG } from '../../../constants';
import { copyIconButtonClass, mutedClass } from '../../../styles';
import DataSourceBindDialog from '../DataSourceBindDialog';
import { useMetricDetail } from './composables/useMetricDetail';
import type { MetricSectionKey } from './constants';
import CalcPanel from './panels/CalcPanel';
import DataSourcesPanel from './panels/DataSourcesPanel';
import DocumentsPanel from './panels/DocumentsPanel';
import OverviewPanel from './panels/OverviewPanel';

export default defineComponent({
  name: 'MetricDetailDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    metricId: { type: String, default: '' },
    /** 外部编辑保存后 +1，让仍打开的详情重新取数 */
    refreshKey: { type: Number, default: 0 },
    modules: { type: Array as PropType<ModuleItem[]>, default: () => [] },
  },
  emits: ['update:modelValue', 'changed', 'edit', 'openDocument'],
  setup(props, { emit }) {
    const state = useMetricDetail({
      visible: () => props.modelValue,
      metricId: () => props.metricId,
      refreshKey: () => props.refreshKey,
      modules: () => props.modules,
      onChanged: () => emit('changed'),
      onEdit: (metric: MetricItem) => emit('edit', metric),
    });
    const shellRef = ref<{ scrollToTop: () => void }>();
    const canManage = hasAuth('knowledge:metric:manage');

    // 分区切换后回到顶部，否则长公式会把下一个分区顶到视口中间
    watch(state.activeSection, () => {
      shellRef.value?.scrollToTop();
    });

    const renderSectionActions = () => {
      if (!state.detail.value || !canManage || state.activeSection.value !== 'datasources') return null;
      return (
        <Button onClick={() => (state.bindVisible.value = true)}>
          <Plus />
          绑定数据源
        </Button>
      );
    };

    const renderBody = () => {
      const detail = state.detail.value;
      if (!detail) return null;
      switch (state.activeSection.value) {
        case 'overview':
          return (
            <OverviewPanel
              detail={detail}
              moduleName={state.moduleName}
              dataSourceCount={state.dataSourceLinks.value.length}
              documentCount={state.documentLinks.value.length}
              fieldMappingCount={state.fieldMappingCount.value}
              staleCount={state.staleLinks.value.length}
              onCopy={state.copyValue}
            />
          );
        case 'calc':
          return (
            <CalcPanel
              detail={detail}
              onCopy={state.copyValue}
              onShowDataSources={() => {
                state.activeSection.value = 'datasources';
              }}
            />
          );
        case 'datasources':
          return (
            <DataSourcesPanel
              links={state.dataSourceLinks.value}
              loading={state.linksLoading.value}
              canManage={canManage}
              onUnbind={state.handleUnbind}
            />
          );
        case 'documents':
          return (
            <DocumentsPanel
              links={state.documentLinks.value}
              loading={state.linksLoading.value}
              canManage={canManage}
              onUnbind={state.handleUnbind}
              onOpenDocument={(link: LinkItem) => emit('openDocument', link)}
            />
          );
        default:
          return null;
      }
    };

    return () => (
      <>
        <DetailDialog
          ref={shellRef}
          modelValue={props.modelValue}
          title={state.title.value}
          width="980px"
          sections={state.sections.value}
          activeKey={state.activeSection.value}
          loading={state.loading.value}
          ready={Boolean(state.detail.value)}
          emptyText="指标不存在或已删除"
          height="min(560px, calc(85dvh - 220px))"
          tableBody={state.activeSection.value === 'datasources' || state.activeSection.value === 'documents'}
          onSelect={(key) => {
            state.activeSection.value = key as MetricSectionKey;
          }}
          onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
        >
          {{
            header: () => (
              <div class="flex min-w-0 flex-col gap-2 pr-10">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="text-[17px] font-semibold leading-6 text-foreground-emphasis">{state.title.value}</span>
                  {state.detail.value ? (
                    <>
                      <ElTag size="small" type={STATUS_TAG[state.detail.value.status] || 'info'}>
                        {STATUS_LABEL[state.detail.value.status] || state.detail.value.status}
                      </ElTag>
                      <ElTag size="small" type="info">
                        {CALC_MODE_LABEL[state.detail.value.calcMode] || state.detail.value.calcMode}
                      </ElTag>
                      {state.staleLinks.value.length ? (
                        <ElTag size="small" type="warning">
                          {state.staleLinks.value.length} 条关联失效
                        </ElTag>
                      ) : null}
                    </>
                  ) : null}
                </div>
                {state.detail.value ? (
                  <div class="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px] text-foreground-secondary">
                    <span class="inline-flex items-center gap-1">
                      <span class={codeChipClass}>{state.detail.value.code}</span>
                      <Button
                        link
                        class={copyIconButtonClass}
                        title="复制编码"
                        onClick={() => state.copyValue(state.detail.value?.code, '编码')}
                      >
                        <CopyIcon />
                      </Button>
                    </span>
                    <span>模块：{state.moduleName(state.detail.value.moduleId)}</span>
                    {state.detail.value.unit ? <span>单位：{state.detail.value.unit}</span> : null}
                  </div>
                ) : null}
              </div>
            ),
            actions: () => renderSectionActions(),
            default: () => renderBody(),
            footer: () => (
              <>
                <span class={mutedClass}>关联记录由文档端或绑定弹框建立</span>
                <div class="flex items-center gap-2">
                  <Button onClick={() => emit('update:modelValue', false)}>关闭</Button>
                  <Button loading={state.loading.value} onClick={state.load}>
                    <RefreshCw />
                    刷新
                  </Button>
                  {canManage ? (
                    <Button type="primary" onClick={state.openEdit} disabled={!state.detail.value}>
                      编辑指标
                    </Button>
                  ) : null}
                </div>
              </>
            ),
          }}
        </DetailDialog>

        <DataSourceBindDialog
          v-model={state.bindVisible.value}
          metric={state.detail.value as MetricItem}
          onSaved={state.handleBound}
        />
      </>
    );
  },
});
