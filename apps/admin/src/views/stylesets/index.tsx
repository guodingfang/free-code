import { defineComponent, ref } from 'vue';
import { ElMessage, ElMessageBox, ElTag, ElTooltip } from 'element-plus';
import Palette from '~icons/lucide/palette';
import Pencil from '~icons/lucide/pencil';
import Plus from '~icons/lucide/plus';
import Trash2 from '~icons/lucide/trash-2';
import { RenderIcon } from '@free-code/icons';
import type { StyleSet, StyleSetStatus } from '@free-code/types';
import { readStyleSetMode, sanitizeStyleSetTokens, STYLE_SET_MODE_LABELS } from '@free-code/types';
import type { StyleSetDraft } from '@free-code/ai/drafts';
import { getStyleSetListApi, deleteStyleSetApi } from '@/api';
import type { ITableColumn } from '@free-code/plugins/vxe-grid';
import { Button } from '@free-code/ui';
import { ClampText, CountText, DateTimeText, ListPage, RowTitle, StatusTag, useListQuery } from '@/components/list';
import EmptyState from '@/components/EmptyState';
import StyleSetFormDialog from './components/StyleSetFormDialog';
import AiStyleSetAssistant from './components/AiStyleSetAssistant';

const STATUS_LABEL: Record<string, string> = { enabled: '启用', disabled: '停用' };
const STATUS_TAG: Record<StyleSetStatus, 'success' | 'info'> = { enabled: 'success', disabled: 'info' };

const STATUS_OPTIONS = [
  { label: '启用', value: 'enabled' },
  { label: '停用', value: 'disabled' },
];

const columns: ITableColumn[] = [
  { field: 'name', title: '样式集', minWidth: 200, align: 'left', slots: { default: 'name' } },
  { field: 'mode', title: '适用模式', width: 100, slots: { default: 'mode' } },
  { field: 'tokenCount', title: 'Token 数', width: 100, slots: { default: 'tokenCount' } },
  { field: 'status', title: '状态', width: 90, slots: { default: 'status' } },
  { field: 'description', title: '描述', minWidth: 220, align: 'left', slots: { default: 'description' } },
  { field: 'updatedAt', title: '更新时间', width: 140, slots: { default: 'updatedAt' } },
  { field: 'action', title: '操作', width: 140, fixed: 'right', slots: { default: 'action' } },
];

export default defineComponent({
  name: 'StyleSetManage',
  setup() {
    const dialogVisible = ref(false);
    const editing = ref<StyleSet | null>(null);

    const styleSetList = useListQuery<StyleSet, { keyword: string; status: StyleSetStatus | '' }>({
      fetcher: (params) => getStyleSetListApi(params),
      initialQuery: () => ({ keyword: '', status: '' }),
    });

    // AI 生成：先出草稿，再带着草稿打开新建表单（保存仍由用户确认）
    const aiVisible = ref(false);
    const aiAnchor = ref<HTMLElement | null>(null);
    const aiDraft = ref<StyleSetDraft | null>(null);

    const openCreate = () => {
      editing.value = null;
      aiDraft.value = null;
      dialogVisible.value = true;
    };

    const openEdit = (row: StyleSet) => {
      editing.value = row;
      aiDraft.value = null;
      dialogVisible.value = true;
    };

    const handleAiApply = (draft: StyleSetDraft) => {
      editing.value = null;
      aiDraft.value = draft;
      aiVisible.value = false;
      dialogVisible.value = true;
    };

    const handleDelete = async (row: StyleSet) => {
      try {
        await ElMessageBox.confirm(`确定删除样式集「${row.name}」吗？`, '删除确认', { type: 'warning' });
      } catch {
        return;
      }
      try {
        await deleteStyleSetApi(row.id);
        ElMessage.success('已删除');
        styleSetList.load();
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      }
    };

    return () => (
      <ListPage
        title="样式集"
        description="一组设计 token 的命名集合，可挂到模块或页面上切换主题"
        icon={Palette}
        count={styleSetList.pagination.total}
        countLabel="个样式集"
        loading={styleSetList.loading.value}
        query={styleSetList.query}
        filters={[
          { key: 'keyword', placeholder: '搜索样式集编码/名称' },
          { key: 'status', type: 'select', placeholder: '全部状态', width: 144, options: STATUS_OPTIONS },
        ]}
        search={styleSetList.search}
        reset={styleSetList.reset}
        columns={columns}
        data={styleSetList.list.value}
        pagination={styleSetList.pagination}
        onPageChange={styleSetList.changePage}
        cellSlots={{
          name: ({ row }: any) => <RowTitle icon={Palette} title={row.name} subtitle={row.code} />,
          mode: ({ row }: any) => {
            const mode = readStyleSetMode(row.tokens);
            return (
              <ElTag size="small" type={mode === 'both' ? 'info' : 'warning'}>
                {STYLE_SET_MODE_LABELS[mode]}
              </ElTag>
            );
          },
          tokenCount: ({ row }: any) => (
            <CountText value={Object.keys(sanitizeStyleSetTokens(row.tokens)).length} unit="个" />
          ),
          status: ({ row }: any) => <StatusTag value={row.status} labels={STATUS_LABEL} types={STATUS_TAG} />,
          description: ({ row }: any) => <ClampText value={row.description} />,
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
          empty: () => <EmptyState description="暂无样式集" hint="点击「新建样式集」创建，或用 AI 生成草稿" />,
        }}
      >
        {{
          actions: () => (
            <>
              <Button type="primary" onClick={openCreate}>
                <Plus />
                新建样式集
              </Button>
              <ElTooltip content="AI 生成样式集" placement="top">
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
              <StyleSetFormDialog
                v-model={dialogVisible.value}
                styleSet={editing.value}
                draft={aiDraft.value}
                onSaved={styleSetList.load}
              />
              <AiStyleSetAssistant
                modelValue={aiVisible.value}
                onUpdate:modelValue={(visible: boolean) => (aiVisible.value = visible)}
                anchor={aiAnchor.value}
                onApply={handleAiApply}
              />
            </>
          ),
        }}
      </ListPage>
    );
  },
});
