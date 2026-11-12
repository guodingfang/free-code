import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import Sparkles from '~icons/lucide/sparkles';
import type { ModuleItem } from '@free-code/types';
import { Button, TabPanelPage } from '@free-code/ui';
import { ListFilters, ListPanel, countChipClass, countChipValueClass } from '@/components/list';
import { hasAuth } from '@/router/utils/auth';
import type { MetricSuggestionVO } from '@/api';
import { METRIC_SUGGESTION_STATUS_OPTIONS } from '../../../constants';
import { mutedClass } from '../../../styles';
import MetricFormDialog from '../MetricFormDialog';
import MetricSuggestionCreateDialog from '../MetricSuggestionCreateDialog';
import { useMetricSuggestions } from './composables/useMetricSuggestions';
import EvidenceDialog from './components/EvidenceDialog';
import SuggestionTable from './components/SuggestionTable';

export default defineComponent({
  name: 'MetricSuggestionsTab',
  props: {
    modules: { type: Array as PropType<ModuleItem[]>, default: () => [] },
    /** 从上传提示 / 文档详情带进来的来源文档 */
    documentId: { type: String, default: '' },
    onCountChange: { type: Function as PropType<() => void>, default: undefined },
  },
  setup(props, { expose }) {
    const canManage = hasAuth('knowledge:metric:manage');
    const state = useMetricSuggestions({
      documentId: () => props.documentId,
      onCountChange: () => props.onCountChange?.(),
    });

    expose({
      handleActivated: state.handleActivated,
    });

    return () => (
      <TabPanelPage>
        {{
          default: () => (
            <>
              <ListPanel
                title="待建指标"
                description="文档导入后自动识别的候选指标，确认口径后再创建为草稿指标"
                icon={Sparkles}
              >
                {{
                  badge: () => (
                    <span class={countChipClass}>
                      共 <span class={countChipValueClass}>{state.suggestionList.pagination.total}</span> 个候选
                    </span>
                  ),
                  actions: () => (
                    <div class="flex items-center gap-2">
                      {canManage && state.selectedRows.value.length ? (
                        <>
                          <span class={mutedClass}>已选 {state.selectedRows.value.length} 个</span>
                          <Button size="small" loading={state.batchCreating.value} onClick={state.handleBatchCreate}>
                            批量创建
                          </Button>
                          <Button size="small" loading={state.batchIgnoring.value} onClick={state.handleBatchIgnore}>
                            批量忽略
                          </Button>
                          <Button
                            size="small"
                            type="danger"
                            plain
                            loading={state.batchDeleting.value}
                            onClick={state.handleBatchDelete}
                          >
                            移除
                          </Button>
                        </>
                      ) : null}
                      <Button loading={state.suggestionList.loading.value} onClick={state.reload}>
                        刷新
                      </Button>
                    </div>
                  ),
                  toolbar: () => (
                    <ListFilters
                      model={state.suggestionList.query}
                      loading={state.suggestionList.loading.value}
                      onSearch={state.search}
                      onReset={state.reset}
                      fields={[
                        { key: 'keyword', placeholder: '搜索候选名称', width: 208 },
                        {
                          key: 'status',
                          type: 'select',
                          placeholder: '状态',
                          width: 120,
                          options: METRIC_SUGGESTION_STATUS_OPTIONS,
                          searchOnChange: true,
                        },
                        {
                          key: 'documentId',
                          type: 'select',
                          placeholder: '全部文档',
                          width: 200,
                          filterable: true,
                          remote: true,
                          remoteMethod: (keyword: string) => {
                            void state.loadDocumentOptions(keyword);
                          },
                          options: state.documentOptions.value,
                        },
                      ]}
                    />
                  ),
                  default: () => (
                    <SuggestionTable
                      ref={state.tableRef}
                      columns={state.columns.value}
                      data={state.suggestionList.list.value}
                      loading={state.suggestionList.loading.value}
                      pagination={state.suggestionList.pagination}
                      onSelectionChange={(rows: MetricSuggestionVO[]) => {
                        state.selectedRows.value = rows;
                      }}
                      onPageChange={state.changePage}
                      onRowClick={state.openEvidence}
                      onCreate={state.openCreate}
                      onIgnore={state.handleIgnore}
                      onRemove={state.handleDelete}
                      onEditMetric={state.openMetricEdit}
                      onOpenDocument={state.openDocument}
                    />
                  ),
                }}
              </ListPanel>

              <MetricSuggestionCreateDialog
                v-model={state.createVisible.value}
                suggestion={state.createTarget.value}
                onCreated={state.handleCreated}
                onStale={state.handleStale}
              />
              <MetricFormDialog
                v-model={state.editVisible.value}
                metric={state.editMetric.value}
                modules={props.modules}
                onSaved={state.reload}
              />

              <EvidenceDialog
                v-model={state.evidenceVisible.value}
                row={state.evidenceRow.value}
                onCreate={state.createFromEvidence}
                onOpenSourceDocument={state.openSourceDocument}
              />
            </>
          ),
        }}
      </TabPanelPage>
    );
  },
});
