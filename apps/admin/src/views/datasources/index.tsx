import { defineComponent } from 'vue';
import { ElTag } from 'element-plus';
import Database from '~icons/lucide/database';
import Pencil from '~icons/lucide/pencil';
import Plus from '~icons/lucide/plus';
import Trash2 from '~icons/lucide/trash-2';
import type { DataSource } from '@free-code/types';
import type { ModuleDataSourceDraft } from '@free-code/ai/drafts';
import { Button } from '@free-code/ui';
import {
  AiAssistButton,
  ClampText,
  DateTimeText,
  ListPage,
  RowActions,
  RowTitle,
  StatusTag,
  TagList,
} from '@/components/list';
import EmptyState from '@/components/EmptyState';
import { useAiDraftEntry } from '@/composables/useAiDraftEntry';
import AiDataSourceAssistant from './components/AiDataSourceAssistant';
import DataSourceFormDialog from './components/DataSourceFormDialog';
import { useDataSourceList } from './composables/useDataSourceList';
import {
  SOURCE_TYPE_LABEL,
  SOURCE_TYPE_TAG,
  STATUS_LABEL,
  STATUS_OPTIONS,
  STATUS_TAG,
  dataSourceColumns,
} from './constants';
import type { DataSourceRowActions } from './types';

export default defineComponent({
  name: 'DataSourceManage',
  setup() {
    const dataSourceList = useDataSourceList();

    // AI 生成：先出草稿，再带着草稿打开新建表单（保存仍由用户确认）
    const ai = useAiDraftEntry<ModuleDataSourceDraft>();

    /** 手动新建 / 编辑要清掉 AI 草稿，否则上一次的草稿会再次预填 */
    const actions: DataSourceRowActions = {
      create: () => {
        ai.clearDraft();
        dataSourceList.actions.create();
      },
      edit: (row: DataSource) => {
        ai.clearDraft();
        dataSourceList.actions.edit(row);
      },
      remove: (row: DataSource) => dataSourceList.actions.remove(row),
    };

    const handleAiApply = (draft: ModuleDataSourceDraft) => {
      dataSourceList.editing.value = null;
      ai.apply(draft, () => (dataSourceList.dialogVisible.value = true));
    };

    return () => (
      <ListPage
        title="数据源"
        description="接口、静态数据与表达式数据源，按模块归属供页面引用"
        icon={Database}
        count={dataSourceList.pagination.total}
        countLabel="个数据源"
        loading={dataSourceList.loading.value}
        query={dataSourceList.query}
        filters={[
          { key: 'keyword', placeholder: '搜索数据源编码/名称' },
          {
            key: 'moduleIds',
            type: 'select',
            placeholder: '全部模块',
            width: 176,
            multiple: true,
            filterable: true,
            collapseTags: true,
            options: dataSourceList.moduleOptions.value,
          },
          { key: 'status', type: 'select', placeholder: '全部状态', width: 144, options: STATUS_OPTIONS },
        ]}
        search={dataSourceList.search}
        reset={dataSourceList.reset}
        columns={dataSourceColumns}
        data={dataSourceList.list.value}
        pagination={dataSourceList.pagination}
        onPageChange={dataSourceList.changePage}
        cellSlots={{
          name: ({ row }: any) => <RowTitle icon={Database} title={row.name} subtitle={row.code} />,
          sourceType: ({ row }: any) => (
            <ElTag size="small" type={SOURCE_TYPE_TAG[row.sourceType] || 'info'}>
              {SOURCE_TYPE_LABEL[row.sourceType] || row.sourceType}
            </ElTag>
          ),
          moduleIds: ({ row }: any) => (
            <TagList values={(row.moduleIds ?? []).map((id: string) => dataSourceList.moduleName(id))} />
          ),
          status: ({ row }: any) => <StatusTag value={row.status} labels={STATUS_LABEL} types={STATUS_TAG} />,
          description: ({ row }: any) => <ClampText value={row.description} />,
          updatedAt: ({ row }: any) => <DateTimeText value={row.updatedAt} />,
          action: ({ row }: any) => (
            <RowActions
              actions={[
                { key: 'edit', label: '编辑', icon: Pencil, onClick: () => actions.edit(row) },
                { key: 'remove', label: '删除', icon: Trash2, type: 'danger', onClick: () => actions.remove(row) },
              ]}
            />
          ),
          empty: () => <EmptyState description="暂无数据源" hint="点击「新建数据源」创建，或用 AI 生成草稿" />,
        }}
      >
        {{
          actions: () => (
            <>
              <Button type="primary" onClick={() => actions.create()}>
                <Plus />
                新建数据源
              </Button>
              <AiAssistButton label="AI 生成数据源" onOpen={ai.open} />
            </>
          ),
          default: () => (
            <>
              <DataSourceFormDialog
                v-model={dataSourceList.dialogVisible.value}
                dataSource={dataSourceList.editing.value}
                modules={dataSourceList.modules.value}
                draft={ai.draft.value}
                onSaved={dataSourceList.load}
              />
              <AiDataSourceAssistant
                modelValue={ai.visible.value}
                onUpdate:modelValue={ai.setVisible}
                anchor={ai.anchor.value}
                existing={dataSourceList.list.value}
                modules={dataSourceList.modules.value}
                onApply={handleAiApply}
              />
            </>
          ),
        }}
      </ListPage>
    );
  },
});
