import { defineComponent, ref } from 'vue';
import BookMarked from '~icons/lucide/book-marked';
import Pencil from '~icons/lucide/pencil';
import Plus from '~icons/lucide/plus';
import Trash2 from '~icons/lucide/trash-2';
import type { DictItem } from '@free-code/types';
import type { ModuleDictDraft } from '@free-code/ai/drafts';
import { deleteDictApi, getDictListApi } from '@/api';
import type { ITableColumn } from '@free-code/plugins/vxe-grid';
import { Button } from '@free-code/ui';
import {
  AiAssistButton,
  ClampText,
  CountText,
  DateTimeText,
  ListPage,
  RowActions,
  RowTitle,
  TagList,
  useListQuery,
} from '@/components/list';
import EmptyState from '@/components/EmptyState';
import { useModuleOptions } from '@/composables/useModuleOptions';
import { useAiDraftEntry } from '@/composables/useAiDraftEntry';
import { confirmAndRemove } from '@/utils/confirm';
import AiModuleDictAssistant from './components/AiModuleDictAssistant';
import DictFormDialog from './components/DictFormDialog';

const columns: ITableColumn[] = [
  { field: 'dictTypeName', title: '字典', minWidth: 220, align: 'left', slots: { default: 'dictTypeName' } },
  { field: 'moduleIds', title: '所属模块', minWidth: 160, slots: { default: 'moduleIds' } },
  { field: 'items', title: '条目数', width: 90, slots: { default: 'items' } },
  { field: 'remark', title: '备注', minWidth: 200, align: 'left', slots: { default: 'remark' } },
  { field: 'updatedAt', title: '更新时间', width: 140, slots: { default: 'updatedAt' } },
  { field: 'action', title: '操作', width: 140, fixed: 'right', slots: { default: 'action' } },
];

export default defineComponent({
  name: 'DictManage',
  setup() {
    const { modules, options: moduleOptions, moduleName } = useModuleOptions();

    const dictList = useListQuery<DictItem, { keyword: string; moduleIds: string[] }>({
      fetcher: (params) => getDictListApi(params),
      initialQuery: () => ({ keyword: '', moduleIds: [] }),
    });

    const dictVisible = ref(false);
    const dictEdit = ref<DictItem | null>(null);

    // AI 生成：先出草稿，再带着草稿打开新建表单（保存仍由用户确认）
    const ai = useAiDraftEntry<ModuleDictDraft>();

    const openCreate = () => {
      dictEdit.value = null;
      ai.clearDraft();
      dictVisible.value = true;
    };

    const openEdit = (row: DictItem) => {
      dictEdit.value = row;
      ai.clearDraft();
      dictVisible.value = true;
    };

    const handleAiApply = (draft: ModuleDictDraft) => {
      dictEdit.value = null;
      ai.apply(draft, () => (dictVisible.value = true));
    };

    const handleDelete = (row: DictItem) =>
      confirmAndRemove({
        message: `确定删除字典「${row.dictTypeName}」吗？`,
        remove: () => deleteDictApi(row.id),
        onSuccess: dictList.load,
      });

    return () => (
      <ListPage
        title="数据字典"
        description="按字典类型维护选项数据，可归属单个或多个模块"
        icon={BookMarked}
        count={dictList.pagination.total}
        countLabel="个数据字典"
        loading={dictList.loading.value}
        query={dictList.query}
        filters={[
          { key: 'keyword', placeholder: '搜索字典类型/名称' },
          {
            key: 'moduleIds',
            type: 'select',
            placeholder: '全部模块',
            width: 176,
            multiple: true,
            filterable: true,
            collapseTags: true,
            options: moduleOptions.value,
          },
        ]}
        search={dictList.search}
        reset={dictList.reset}
        columns={columns}
        data={dictList.list.value}
        pagination={dictList.pagination}
        onPageChange={dictList.changePage}
        cellSlots={{
          dictTypeName: ({ row }: any) => (
            <RowTitle icon={BookMarked} title={row.dictTypeName} subtitle={row.dictType} />
          ),
          moduleIds: ({ row }: any) => (
            <TagList values={(row.moduleIds ?? []).map((id: string) => moduleName(id))} emptyTag="全局" />
          ),
          items: ({ row }: any) => <CountText value={row.items?.length ?? 0} unit="项" />,
          remark: ({ row }: any) => <ClampText value={row.remark} />,
          updatedAt: ({ row }: any) => <DateTimeText value={row.updatedAt} />,
          action: ({ row }: any) => (
            <RowActions
              actions={[
                { key: 'edit', label: '编辑', icon: Pencil, onClick: () => openEdit(row) },
                { key: 'remove', label: '删除', icon: Trash2, type: 'danger', onClick: () => handleDelete(row) },
              ]}
            />
          ),
          empty: () => <EmptyState description="暂无数据字典" hint="点击「新建字典」创建，或用 AI 生成草稿" />,
        }}
      >
        {{
          actions: () => (
            <>
              <Button type="primary" onClick={openCreate}>
                <Plus />
                新建字典
              </Button>
              <AiAssistButton label="AI 生成字典" onOpen={ai.open} />
            </>
          ),
          default: () => (
            <>
              <DictFormDialog
                v-model={dictVisible.value}
                dict={dictEdit.value}
                modules={modules.value}
                draft={ai.draft.value}
                onSaved={dictList.load}
              />
              <AiModuleDictAssistant
                modelValue={ai.visible.value}
                onUpdate:modelValue={ai.setVisible}
                anchor={ai.anchor.value}
                existing={dictList.list.value}
                modules={modules.value}
                onApply={handleAiApply}
              />
            </>
          ),
        }}
      </ListPage>
    );
  },
});
