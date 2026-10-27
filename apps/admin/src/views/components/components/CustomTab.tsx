import { defineComponent } from 'vue';
import { ElButton, ElSpace, ElTag } from 'element-plus';
import { TableGrid, VxeGridWrap } from '@free-code/plugins/vxe-grid';
import { Card, Pagination, SearchForm, TabPanelPage } from '@free-code/ui';
import { useCustomComponents } from '../composables/useCustomComponents';
import { STATUS_LABEL, STATUS_TAG, VISIBILITY_LABEL, VISIBILITY_TAG } from '../constants';
import { gridCardClass, panelBodyClass } from '../styles';
import { customColumns } from '../tableColumns';
import ComponentFormDialog from './ComponentFormDialog';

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
                schema={customComponents.searchProps}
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
                          moduleId: ({ row }: any) => (
                            <ElTag size="small" type="primary">
                              {customComponents.moduleName(row.moduleId)}
                            </ElTag>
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
                          action: ({ row }: any) => (
                            <ElSpace>
                              <ElButton size="small" link type="primary" onClick={() => customComponents.openEdit(row)}>
                                编辑
                              </ElButton>
                              {customComponents.statusActions(row).map((item) => (
                                <ElButton size="small" link type={item.type} onClick={item.action}>
                                  {item.label}
                                </ElButton>
                              ))}
                              {row.status !== 'published' && (
                                <ElButton
                                  size="small"
                                  link
                                  type="danger"
                                  onClick={() => customComponents.handleDelete(row)}
                                >
                                  删除
                                </ElButton>
                              )}
                            </ElSpace>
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
