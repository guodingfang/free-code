import { defineComponent } from 'vue';
import type { Component } from 'vue';
import Boxes from '~icons/lucide/boxes';
import Layers from '~icons/lucide/layers';
import Pencil from '~icons/lucide/pencil';
import Power from '~icons/lucide/power';
import PowerOff from '~icons/lucide/power-off';
import RefreshCw from '~icons/lucide/refresh-cw';
import Trash2 from '~icons/lucide/trash-2';
import type { ComponentCategory } from '@free-code/types';
import { RenderIcon } from '@free-code/icons';
import { Button, TabPanelPage } from '@free-code/ui';
import EmptyState from '@/components/EmptyState';
import {
  ChipText,
  DateTimeText,
  ListFilters,
  ListPanel,
  ListTable,
  RowActions,
  RowTitle,
  StatusTag,
  countChipClass,
  countChipValueClass,
} from '@/components/list';
import { useComponents } from '../composables/useComponents';
import { CATEGORY_LABEL, CATEGORY_TAG, GROUP_OPTIONS, STATUS_LABEL, STATUS_TAG } from '../constants';
import { componentColumns, componentStatusOptions } from '../tableColumns';
import { childTypesSummary, resolveComponentIcon } from '../utils';
import ComponentFormDialog from './ComponentFormDialog';
import ChildTypesDialog from './ChildTypesDialog';
import { openCompositeEditor } from '@/utils/open';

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
            default: () => (
              <>
                <ListPanel title={categoryLabel} description="启用后可在编辑器组件仓库中拖入使用" icon={Boxes}>
                  {{
                    badge: () => (
                      <span class={countChipClass}>
                        共 <span class={countChipValueClass}>{components.pagination.total}</span> 个{categoryLabel}
                      </span>
                    ),
                    actions: () =>
                      category === 'system' ? (
                        <Button
                          type="primary"
                          loading={components.syncing.value}
                          onClick={components.syncSystemComponents}
                        >
                          <RefreshCw />
                          同步系统组件
                        </Button>
                      ) : null,
                    toolbar: () => (
                      <ListFilters
                        model={components.query}
                        fields={[
                          { key: 'keyword', placeholder: '搜索组件名称', width: 224 },
                          {
                            key: 'groupName',
                            type: 'select',
                            placeholder: '全部分组',
                            width: 144,
                            options: GROUP_OPTIONS,
                          },
                          {
                            key: 'status',
                            type: 'select',
                            placeholder: '全部状态',
                            width: 128,
                            options: componentStatusOptions,
                          },
                        ]}
                        loading={components.loading.value}
                        onSearch={components.search}
                        onReset={components.reset}
                      />
                    ),
                    default: () => (
                      <ListTable
                        columns={componentColumns}
                        data={components.list.value}
                        loading={components.loading.value}
                        pagination={components.pagination}
                        onPageChange={components.changePage}
                        cellSlots={{
                          name: ({ row }: any) => (
                            <RowTitle title={row.name || row.code} subtitle={row.code}>
                              {{ icon: () => <RenderIcon icon={resolveComponentIcon(row)} size={14} /> }}
                            </RowTitle>
                          ),
                          type: ({ row }: any) => (
                            <StatusTag value={row.type} labels={CATEGORY_LABEL} types={CATEGORY_TAG} />
                          ),
                          groupName: ({ row }: any) => <ChipText value={row.groupName} />,
                          status: ({ row }: any) => (
                            <StatusTag value={row.status} labels={STATUS_LABEL} types={STATUS_TAG} />
                          ),
                          version: ({ row }: any) => <ChipText value={row.version ? `v${row.version}` : ''} mono />,
                          childTypes: ({ row }: any) => (
                            <span class="inline-flex items-center gap-2">
                              <span
                                class={[
                                  'text-[12px]',
                                  row.childTypes?.length ? 'text-warning' : 'text-foreground-secondary',
                                ]}
                              >
                                {childTypesSummary(row.childTypes)}
                              </span>
                              <Button size="small" link type="primary" onClick={() => components.openChildTypes(row)}>
                                查看
                              </Button>
                            </span>
                          ),
                          updatedAt: ({ row }: any) => <DateTimeText value={row.updatedAt} />,
                          action: ({ row }: any) => (
                            <RowActions
                              actions={[
                                { key: 'edit', label: '编辑', icon: Pencil, onClick: () => components.openEdit(row) },
                                ...(category === 'composite'
                                  ? [
                                      {
                                        key: 'content',
                                        label: '编辑内容',
                                        icon: Layers,
                                        onClick: () => openCompositeEditor(row.id),
                                      },
                                    ]
                                  : []),
                                ...components.statusActions(row).map((item) => ({
                                  key: item.key,
                                  label: item.label,
                                  icon: STATUS_ACTION_ICONS[item.key] ?? Pencil,
                                  type: item.type,
                                  onClick: item.action,
                                })),
                                {
                                  key: 'remove',
                                  label: '删除',
                                  icon: Trash2,
                                  type: 'danger' as const,
                                  onClick: () => components.handleDelete(row),
                                },
                              ]}
                            />
                          ),
                          empty: () => <EmptyState description={`暂无${categoryLabel}`} hint={emptyHint} />,
                        }}
                      />
                    ),
                  }}
                </ListPanel>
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
              </>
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
