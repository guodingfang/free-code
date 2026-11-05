import { defineComponent, ref } from 'vue';
import { ElMessage, ElMessageBox, ElTag, ElTooltip } from 'element-plus';
import BookMarked from '~icons/lucide/book-marked';
import Pencil from '~icons/lucide/pencil';
import Plus from '~icons/lucide/plus';
import Trash2 from '~icons/lucide/trash-2';
import type { DictItem } from '@free-code/types';
import type { ModuleDictDraft } from '@free-code/ai/drafts';
import { RenderIcon } from '@free-code/icons';
import { deleteDictApi, getDictListApi } from '@/api';
import type { ITableColumn } from '@free-code/plugins/vxe-grid';
import { Button } from '@free-code/ui';
import { ClampText, CountText, DateTimeText, ListPage, RowTitle, useListQuery } from '@/components/list';
import EmptyState from '@/components/EmptyState';
import { useModuleOptions } from '@/composables/useModuleOptions';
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
    const aiVisible = ref(false);
    const aiAnchor = ref<HTMLElement | null>(null);
    const aiDraft = ref<ModuleDictDraft | null>(null);

    const openCreate = () => {
      dictEdit.value = null;
      aiDraft.value = null;
      dictVisible.value = true;
    };

    const openEdit = (row: DictItem) => {
      dictEdit.value = row;
      aiDraft.value = null;
      dictVisible.value = true;
    };

    const handleAiApply = (draft: ModuleDictDraft) => {
      dictEdit.value = null;
      aiDraft.value = draft;
      aiVisible.value = false;
      dictVisible.value = true;
    };

    const handleDelete = async (row: DictItem) => {
      try {
        await ElMessageBox.confirm(`确定删除字典「${row.dictTypeName}」吗？`, '删除确认', { type: 'warning' });
      } catch {
        return;
      }
      try {
        await deleteDictApi(row.id);
        ElMessage.success('已删除');
        dictList.load();
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      }
    };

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
          moduleIds: ({ row }: any) =>
            row.moduleIds?.length ? (
              <span class="flex flex-wrap items-center gap-1">
                {row.moduleIds.map((id: string) => (
                  <ElTag key={id} size="small" type="primary">
                    {moduleName(id)}
                  </ElTag>
                ))}
              </span>
            ) : (
              <ElTag size="small" type="info">
                全局
              </ElTag>
            ),
          items: ({ row }: any) => <CountText value={row.items?.length ?? 0} unit="项" />,
          remark: ({ row }: any) => <ClampText value={row.remark} />,
          updatedAt: ({ row }: any) => <DateTimeText value={row.updatedAt} />,
          action: ({ row }: any) => (
            <span class="inline-flex items-center gap-3">
              <Button size="small" link type="primary" onClick={() => openEdit(row)}>
                <Pencil />
                编辑
              </Button>
              <Button size="small" link type="danger" onClick={() => handleDelete(row)}>
                <Trash2 />
                删除
              </Button>
            </span>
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
              <ElTooltip content="AI 生成字典" placement="top">
                <Button
                  onClick={(event: MouseEvent) => {
                    aiAnchor.value = event.currentTarget as HTMLElement;
                    aiVisible.value = true;
                  }}
                >
                  <RenderIcon icon="lucide:sparkles" size={13} />
                </Button>
              </ElTooltip>
            </>
          ),
          default: () => (
            <>
              <DictFormDialog
                v-model={dictVisible.value}
                dict={dictEdit.value}
                modules={modules.value}
                draft={aiDraft.value}
                onSaved={dictList.load}
              />
              <AiModuleDictAssistant
                modelValue={aiVisible.value}
                onUpdate:modelValue={(visible: boolean) => (aiVisible.value = visible)}
                anchor={aiAnchor.value}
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
