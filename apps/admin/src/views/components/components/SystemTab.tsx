import { defineComponent } from 'vue';
import { ElButton, ElSpace, ElSwitch, ElTag } from 'element-plus';
import { TableGrid, VxeGridWrap } from '@free-code/plugins/vxe-grid';
import { Card, SearchForm, TabPanelPage } from '@free-code/ui';
import { useSystemComponents } from '../composables/useSystemComponents';
import { gridCardClass, panelBodyClass } from '../styles';
import { systemColumns } from '../tableColumns';
import { childTypesSummary } from '../utils';
import ChildTypesDialog from './ChildTypesDialog';

export default defineComponent({
  name: 'SystemTab',
  setup() {
    const systemComponents = useSystemComponents();

    return () => (
      <TabPanelPage>
        {{
          header: () => (
            <Card borderRadius="0 0 10px 10px" padding="16px">
              <SearchForm
                title="系统组件"
                modelValue={systemComponents.searchForm}
                schema={systemComponents.searchProps}
                onSearch={() => {}}
              />
            </Card>
          ),
          default: () => (
            <div class={panelBodyClass}>
              <Card class={gridCardClass} padding="16px">
                <VxeGridWrap
                  columns={systemColumns}
                  data={systemComponents.filteredList.value}
                  loading={systemComponents.loading.value}
                  autoHeight
                >
                  {{
                    default: ({ dynamicColumns, dynamicData, dynamicOptions }: any) => (
                      <TableGrid columns={dynamicColumns} tableData={dynamicData} gridOptions={dynamicOptions}>
                        {{
                          childTypes: ({ row }: any) => (
                            <ElSpace>
                              <ElTag size="small" type={row.childTypes?.length ? 'warning' : 'info'}>
                                {childTypesSummary(row.childTypes)}
                              </ElTag>
                              <ElButton
                                size="small"
                                link
                                type="primary"
                                onClick={() => systemComponents.openChildTypes(row)}
                              >
                                查看
                              </ElButton>
                            </ElSpace>
                          ),
                          disabled: ({ row }: any) => (
                            <ElSwitch
                              modelValue={!row.disabled}
                              onUpdate:modelValue={() => systemComponents.handleToggleDisabled(row)}
                              size="small"
                            />
                          ),
                        }}
                      </TableGrid>
                    ),
                  }}
                </VxeGridWrap>
              </Card>
              {/* 只读弹窗：后端 childTypes 无法表达插槽维度，这里不再有保存动作，也就无需保存后重载 */}
              <ChildTypesDialog
                v-model={systemComponents.childTypesVisible.value}
                item={systemComponents.editingItem.value}
              />
            </div>
          ),
        }}
      </TabPanelPage>
    );
  },
});
