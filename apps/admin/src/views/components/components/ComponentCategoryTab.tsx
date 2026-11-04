import { defineComponent, h } from 'vue';
import type { Component } from 'vue';
import { ElSpace, ElTag } from 'element-plus';
import Pencil from '~icons/lucide/pencil';
import Power from '~icons/lucide/power';
import PowerOff from '~icons/lucide/power-off';
import RefreshCw from '~icons/lucide/refresh-cw';
import Trash2 from '~icons/lucide/trash-2';
import type { ComponentCategory } from '@free-code/types';
import { RenderIcon } from '@free-code/icons';
import { TableGrid, VxeGridWrap } from '@free-code/plugins/vxe-grid';
import { Button, Card, Pagination, SearchForm, TabPanelPage } from '@free-code/ui';
import EmptyState from '@/components/EmptyState';
import { useComponents } from '../composables/useComponents';
import { CATEGORY_LABEL, CATEGORY_TAG, STATUS_LABEL, STATUS_TAG } from '../constants';
import { gridCardClass, panelBodyClass } from '../styles';
import { componentColumns } from '../tableColumns';
import { childTypesSummary, resolveComponentIcon } from '../utils';
import ComponentFormDialog from './ComponentFormDialog';
import ChildTypesDialog from './ChildTypesDialog';

const STATUS_ACTION_ICONS: Record<string, any> = {
  enable: Power,
  disable: PowerOff,
};

/** 三类组件共用一份实现：类别由 Tab 固定传入，列表与操作都按它过滤 */
function createComponentCategoryTab(category: ComponentCategory) {
  return defineComponent({
    name: `ComponentCategoryTab_${category}`,
    setup() {
      const components = useComponents(category);
      const categoryLabel = CATEGORY_LABEL[category];
      const emptyHint =
        category === 'system'
          ? '点击「同步系统组件」从 packages/components 同步 Schema'
          : category === 'composite'
            ? '在编辑器画布中选中元素后点击「存为组件」'
            : '业务组件暂未开放';

      return () => (
        <TabPanelPage>
          {{
            header: () => (
              <Card borderRadius="0 0 10px 10px" padding="16px">
                <div class="flex items-end gap-3">
                  <div class="min-w-0 flex-1">
                    <SearchForm
                      title={categoryLabel}
                      modelValue={components.searchForm}
                      schema={components.searchProps.value}
                      onSearch={components.onSearch}
                    />
                  </div>
                </div>
              </Card>
            ),
            default: () => (
              <div class={panelBodyClass}>
                <Card class={gridCardClass} padding="16px">
                  <VxeGridWrap
                    columns={componentColumns}
                    data={components.list.value}
                    loading={components.loading.value}
                    autoHeight
                  >
                    {{
                      'grid-header': () => (
                        <div class="flex w-full items-center gap-2">
                          <div class="text-[12px] text-foreground-secondary">
                            共 {components.pagination.total} 个{categoryLabel} · 启用后可在编辑器组件仓库中使用
                          </div>
                          <div class="flex-1" />
                          {category === 'system' && (
                            <Button
                              type="primary"
                              loading={components.syncing.value}
                              onClick={components.syncSystemComponents}
                            >
                              <RefreshCw />
                              同步系统组件
                            </Button>
                          )}
                        </div>
                      ),
                      'grid-footer': () => (
                        <Pagination
                          modelValue={components.pagination}
                          pageSizes={[10, 20, 50]}
                          layout="total, sizes, prev, pager, next, jumper"
                          onChange={(page: number, pageSize: number) => {
                            components.pagination.page = page;
                            components.pagination.pageSize = pageSize;
                            components.load();
                          }}
                        />
                      ),
                      default: ({ dynamicColumns, dynamicData, dynamicOptions }: any) => (
                        <TableGrid columns={dynamicColumns} tableData={dynamicData} gridOptions={dynamicOptions}>
                          {{
                            name: ({ row }: any) => (
                              <span class="flex min-w-0 items-center gap-2">
                                <RenderIcon
                                  icon={resolveComponentIcon(row)}
                                  size={14}
                                  class="shrink-0 text-foreground-secondary"
                                />
                                <span
                                  class="truncate text-[13px] font-medium text-foreground-emphasis"
                                  title={row.name || row.code}
                                >
                                  {row.name || row.code}
                                </span>
                              </span>
                            ),
                            type: ({ row }: any) => (
                              <ElTag size="small" type={CATEGORY_TAG[row.type as ComponentCategory] || 'info'}>
                                {CATEGORY_LABEL[row.type as ComponentCategory] || row.type}
                              </ElTag>
                            ),
                            groupName: ({ row }: any) =>
                              row.groupName ? (
                                <ElTag size="small" type="info">
                                  {row.groupName}
                                </ElTag>
                              ) : (
                                <span class="text-foreground-secondary">—</span>
                              ),
                            status: ({ row }: any) => (
                              <ElTag size="small" type={STATUS_TAG[row.status] || 'info'}>
                                {STATUS_LABEL[row.status] || row.status}
                              </ElTag>
                            ),
                            version: ({ row }: any) =>
                              row.version ? (
                                <span class="tabular-nums text-foreground-secondary">{row.version}</span>
                              ) : (
                                <span class="text-foreground-secondary">—</span>
                              ),
                            childTypes: ({ row }: any) => (
                              <ElSpace>
                                <ElTag size="small" type={row.childTypes?.length ? 'warning' : 'info'}>
                                  {childTypesSummary(row.childTypes)}
                                </ElTag>
                                <Button size="small" link type="primary" onClick={() => components.openChildTypes(row)}>
                                  查看
                                </Button>
                              </ElSpace>
                            ),
                            action: ({ row }: any) => (
                              <ElSpace>
                                <Button size="small" link type="primary" onClick={() => components.openEdit(row)}>
                                  <Pencil />
                                  编辑
                                </Button>
                                {components.statusActions(row).map((item) => (
                                  <Button size="small" link type={item.type} onClick={item.action}>
                                    {h(STATUS_ACTION_ICONS[item.key] ?? Pencil)}
                                    {item.label}
                                  </Button>
                                ))}
                                <Button size="small" link type="danger" onClick={() => components.handleDelete(row)}>
                                  <Trash2 />
                                  删除
                                </Button>
                              </ElSpace>
                            ),
                            empty: () => <EmptyState description={`暂无${categoryLabel}`} hint={emptyHint} />,
                          }}
                        </TableGrid>
                      ),
                    }}
                  </VxeGridWrap>
                </Card>
                <ComponentFormDialog
                  v-model={components.dialogVisible.value}
                  category={category}
                  component={components.editing.value}
                  onSaved={components.load}
                />
                <ChildTypesDialog
                  v-model={components.childTypesVisible.value}
                  item={components.editingChildTypes.value}
                />
              </div>
            ),
          }}
        </TabPanelPage>
      );
    },
  });
}

const tabs: Record<ComponentCategory, Component> = {
  system: createComponentCategoryTab('system'),
  composite: createComponentCategoryTab('composite'),
  business: createComponentCategoryTab('business'),
};

export default tabs;
