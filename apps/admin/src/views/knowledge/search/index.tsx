import { defineComponent } from 'vue';
import LucideSearch from '~icons/lucide/search';
import { Page, Pagination } from '@free-code/ui';
import { ListPanel, countChipClass, countChipValueClass, listFooterClass } from '@/components/list';
import DocumentDetailDialog from '../documents/components/DocumentDetailDialog';
import SearchFilters from './components/SearchFilters';
import SearchResultPanel from './components/SearchResultPanel';
import { useKnowledgeSearch } from './composables/useKnowledgeSearch';

export default defineComponent({
  name: 'KnowledgeSearch',
  setup() {
    const search = useKnowledgeSearch();

    return () => (
      <Page>
        <ListPanel
          title="知识检索"
          description="跨文档检索需求、指标与验收口径，命中结果给出出处与高亮片段"
          icon={LucideSearch}
        >
          {{
            badge: () =>
              search.searched.value && search.result.value ? (
                <span class={countChipClass}>
                  {search.totalLabel.value} <span class={countChipValueClass}>{search.result.value.total}</span> 条
                </span>
              ) : null,
            toolbar: () => (
              <SearchFilters
                form={search.searchForm}
                moduleOptions={search.moduleOptions.value}
                loading={search.loading.value}
                hybridUnavailable={search.hybridUnavailable.value}
                onSearch={search.onSearch}
                onReset={search.onReset}
              />
            ),
            default: () => (
              <div class="flex min-h-0 flex-1 flex-col">
                <div class="min-h-0 flex-1 overflow-auto px-5 py-4">
                  <SearchResultPanel
                    searched={search.searched.value}
                    result={search.result.value}
                    canSearch={search.canSearch.value}
                    query={search.searchForm.query}
                    page={search.pagination.page}
                    activeFilters={search.activeFilters.value}
                    onOpenHit={search.openDetail}
                    onOpenDocument={search.openDetail}
                  />
                </div>
                {search.result.value?.list.length ? (
                  <div class={listFooterClass}>
                    <Pagination
                      modelValue={search.pagination}
                      pageSizes={[10, 20, 50]}
                      layout="total, sizes, prev, pager, next, jumper"
                      onChange={(page: number, pageSize: number) => {
                        search.pagination.page = page;
                        search.pagination.pageSize = pageSize;
                        search.load();
                      }}
                    />
                  </div>
                ) : null}
              </div>
            ),
          }}
        </ListPanel>

        <DocumentDetailDialog
          v-model={search.detailVisible.value}
          documentId={search.detailDocumentId.value}
          modules={search.modules.value}
        />
      </Page>
    );
  },
});
