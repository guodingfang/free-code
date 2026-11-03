import { defineComponent } from 'vue';
import { ElSpace, ElSwitch, ElTag } from 'element-plus';
import Eye from '~icons/lucide/eye';
import { TableGrid, VxeGridWrap } from '@free-code/plugins/vxe-grid';
import { Button, Card, SearchForm, TabPanelPage } from '@free-code/ui';
import EmptyState from '@/components/EmptyState';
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
                    'grid-header': () => (
                      <div class="text-[12px] text-foreground-secondary">
                        共 {systemComponents.filteredList.value.length} 个系统组件 · 禁用后不会出现在编辑器的组件仓库
                      </div>
                    ),
                    default: ({ dynamicColumns, dynamicData, dynamicOptions }: any) => (
                      <TableGrid columns={dynamicColumns} tableData={dynamicData} gridOptions={dynamicOptions}>
                        {{
                          type: ({ row }: any) => (
                            <span
                              class="block truncate text-left text-[12px] text-foreground-secondary"
                              title={row.type}
                            >
                              {row.type}
                            </span>
                          ),
                          name: ({ row }: any) => (
                            <span
                              class="block truncate text-[13px] font-medium text-foreground-emphasis"
                              title={row.name || row.type}
                            >
                              {row.name || row.type}
                            </span>
                          ),
                          groupName: ({ row }: any) =>
                            row.groupName ? (
                              <ElTag size="small" type="info">
                                {row.groupName}
                              </ElTag>
                            ) : (
                              <span class="text-foreground-secondary">—</span>
                            ),
                          childTypes: ({ row }: any) => (
                            <ElSpace>
                              <ElTag size="small" type={row.childTypes?.length ? 'warning' : 'info'}>
                                {childTypesSummary(row.childTypes)}
                              </ElTag>
                              <Button
                                size="small"
                                link
                                type="primary"
                                onClick={() => systemComponents.openChildTypes(row)}
                              >
                                <Eye />
                                查看
                              </Button>
                            </ElSpace>
                          ),
                          resources: ({ row }: any) => {
                            const labels = [row.remoteUrl ? 'JS' : '', row.remoteCssUrl ? 'CSS' : ''].filter(Boolean);
                            return labels.length ? (
                              <ElSpace size={4}>
                                {labels.map((label) => (
                                  <ElTag key={label} size="small" type="info">
                                    {label}
                                  </ElTag>
                                ))}
                              </ElSpace>
                            ) : (
                              <span class="text-foreground-secondary">—</span>
                            );
                          },
                          override: ({ row }: any) => {
                            const count = Object.keys(row.override || {}).length;
                            return count ? (
                              <ElTag size="small" type="warning">
                                {count} 项
                              </ElTag>
                            ) : (
                              <span class="text-foreground-secondary">—</span>
                            );
                          },
                          disabled: ({ row }: any) => (
                            <ElSwitch
                              modelValue={!row.disabled}
                              onUpdate:modelValue={() => systemComponents.handleToggleDisabled(row)}
                              size="small"
                            />
                          ),
                          empty: () => (
                            <EmptyState description="暂无系统组件" hint="调整筛选条件，或确认组件注册表已同步" />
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
