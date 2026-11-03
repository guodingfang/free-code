import { defineComponent, h } from 'vue';
import { ElSpace, ElTag } from 'element-plus';
import Pencil from '~icons/lucide/pencil';
import Trash2 from '~icons/lucide/trash-2';
import Power from '~icons/lucide/power';
import PowerOff from '~icons/lucide/power-off';
import { TableGrid, VxeGridWrap } from '@free-code/plugins/vxe-grid';
import { Button, Card, Pagination, SearchForm, TabPanelPage } from '@free-code/ui';
import EmptyState from '@/components/EmptyState';
import { useCustomComponents } from '../composables/useCustomComponents';
import { STATUS_LABEL, STATUS_TAG, VISIBILITY_LABEL, VISIBILITY_TAG } from '../constants';
import { gridCardClass, panelBodyClass } from '../styles';
import { customColumns } from '../tableColumns';
import ComponentFormDialog from './ComponentFormDialog';

/** 状态动作图标：与 useCustomComponents.statusActions 的 key 对应 */
const STATUS_ACTION_ICONS: Record<string, any> = {
  enable: Power,
  disable: PowerOff,
};

export default defineComponent({
  name: 'CustomTab',
  setup() {
    const customComponents = useCustomComponents();

    return () => (
      <TabPanelPage>
        {{
          header: () => (
            <Card borderRadius="0 0 10px 10px" padding="16px">
              <SearchForm
                title="自定义组件"
                modelValue={customComponents.searchForm}
                schema={customComponents.searchProps.value}
                onSearch={customComponents.onSearch}
              />
            </Card>
          ),
          default: () => (
            <div class={panelBodyClass}>
              <Card class={gridCardClass} padding="16px">
                <VxeGridWrap
                  columns={customColumns}
                  data={customComponents.list.value}
                  loading={customComponents.loading.value}
                  autoHeight
                >
                  {{
                    'grid-header': () => (
                      <div class="text-[12px] text-foreground-secondary">
                        启用后可在编辑器组件仓库拖入；停用不会影响已保存的页面
                      </div>
                    ),
                    'grid-footer': () => (
                      <Pagination
                        modelValue={customComponents.pagination}
                        pageSizes={[10, 20, 50]}
                        layout="total, sizes, prev, pager, next, jumper"
                        onChange={(page: number, pageSize: number) => {
                          customComponents.pagination.page = page;
                          customComponents.pagination.pageSize = pageSize;
                          customComponents.load();
                        }}
                      />
                    ),
                    default: ({ dynamicColumns, dynamicData, dynamicOptions }: any) => (
                      <TableGrid columns={dynamicColumns} tableData={dynamicData} gridOptions={dynamicOptions}>
                        {{
                          name: ({ row }: any) => (
                            <span
                              class="block truncate text-[13px] font-medium text-foreground-emphasis"
                              title={row.name || row.code}
                            >
                              {row.name || row.code}
                            </span>
                          ),
                          moduleId: ({ row }: any) =>
                            row.moduleId ? (
                              <ElTag size="small" type="primary">
                                {customComponents.moduleName(row.moduleId)}
                              </ElTag>
                            ) : (
                              <span class="text-foreground-secondary">—</span>
                            ),
                          visibility: ({ row }: any) => (
                            <ElTag size="small" type={VISIBILITY_TAG[row.visibility] || 'info'}>
                              {VISIBILITY_LABEL[row.visibility] || row.visibility}
                            </ElTag>
                          ),
                          status: ({ row }: any) => (
                            <ElTag size="small" type={STATUS_TAG[row.status] || 'info'}>
                              {STATUS_LABEL[row.status] || row.status}
                            </ElTag>
                          ),
                          version: ({ row }: any) => (
                            <span class="tabular-nums text-foreground-secondary">v{row.version}</span>
                          ),
                          description: ({ row }: any) => (
                            <span class="block truncate text-left text-foreground-secondary" title={row.description}>
                              {row.description || '—'}
                            </span>
                          ),
                          action: ({ row }: any) => (
                            <ElSpace>
                              <Button size="small" link type="primary" onClick={() => customComponents.openEdit(row)}>
                                <Pencil />
                                编辑
                              </Button>
                              {customComponents.statusActions(row).map((item) => (
                                <Button size="small" link type={item.type} onClick={item.action}>
                                  {h(STATUS_ACTION_ICONS[item.key] ?? Pencil)}
                                  {item.label}
                                </Button>
                              ))}
                              <Button
                                size="small"
                                link
                                type="danger"
                                onClick={() => customComponents.handleDelete(row)}
                              >
                                <Trash2 />
                                删除
                              </Button>
                            </ElSpace>
                          ),
                          empty: () => (
                            <EmptyState
                              description="暂无自定义组件"
                              hint="在编辑器画布中选中元素后「存为组合组件」，或调整筛选条件"
                            />
                          ),
                        }}
                      </TableGrid>
                    ),
                  }}
                </VxeGridWrap>
              </Card>
              <ComponentFormDialog
                v-model={customComponents.dialogVisible.value}
                component={customComponents.editing.value}
                modules={customComponents.modules.value}
                onSaved={customComponents.load}
              />
            </div>
          ),
        }}
      </TabPanelPage>
    );
  },
});
