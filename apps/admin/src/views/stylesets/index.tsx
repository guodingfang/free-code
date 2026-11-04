import { defineComponent, reactive, ref, onMounted } from 'vue';
import { ElMessage, ElMessageBox, ElSpace, ElTag, ElTooltip } from 'element-plus';
import Plus from '~icons/lucide/plus';
import Pencil from '~icons/lucide/pencil';
import Trash2 from '~icons/lucide/trash-2';
import { RenderIcon } from '@free-code/icons';
import type { StyleSet, StyleSetStatus } from '@free-code/types';
import { readStyleSetMode, sanitizeStyleSetTokens, STYLE_SET_MODE_LABELS } from '@free-code/types';
import { getStyleSetListApi, deleteStyleSetApi } from '@/api';
import { VxeGridWrap, TableGrid, type ITableColumn } from '@free-code/plugins/vxe-grid';
import { Button, Card, Page, Pagination, SearchForm, type FormSchemaItem } from '@free-code/ui';
import StyleSetFormDialog from './components/StyleSetFormDialog';
import AiStyleSetAssistant from './components/AiStyleSetAssistant';
import type { StyleSetDraft } from '@free-code/ai/drafts';

const STATUS_LABEL: Record<string, string> = { enabled: '启用', disabled: '停用' };
const STATUS_TAG: Record<StyleSetStatus, 'success' | 'info'> = { enabled: 'success', disabled: 'info' };

export default defineComponent({
  name: 'StyleSetManage',
  setup() {
    const loading = ref(false);
    const list = ref<StyleSet[]>([]);

    // 分页数据（Pagination 组件模型，唯一数据源）
    const pagination = reactive({ page: 1, total: 0, pageSize: 10 });

    // 搜索表单（SearchForm 封装，schema 驱动，只存查询字段）
    const searchForm = reactive({ keyword: '', status: '' as StyleSetStatus | '' });

    const dialogVisible = ref(false);
    const editing = ref<StyleSet | null>(null);

    // AI 生成：先出草稿，再带着草稿打开新建表单（保存仍由用户确认）
    const aiVisible = ref(false);
    const aiAnchor = ref<HTMLElement | null>(null);
    const aiDraft = ref<StyleSetDraft | null>(null);

    const load = async () => {
      loading.value = true;
      try {
        const { list: styleSetList, total } = await getStyleSetListApi({
          ...searchForm,
          page: pagination.page,
          pageSize: pagination.pageSize,
        });
        list.value = styleSetList;
        pagination.total = total;
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        loading.value = false;
      }
    };

    const onSearch = () => {
      pagination.page = 1;
      load();
    };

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
        load();
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      }
    };

    const searchProps = reactive<FormSchemaItem[]>([
      {
        label: '编码/名称',
        value: 'keyword',
        default: searchForm.keyword,
        type: 'input',
        width: '220px',
        props: {
          clearable: true,
          placeholder: '搜索样式集编码/名称',
          onKeydown: (event: KeyboardEvent) => {
            if (event.key === 'Enter') onSearch();
          },
        },
      },
      {
        label: '状态',
        value: 'status',
        default: searchForm.status,
        type: 'select',
        width: '130px',
        options: [
          { label: '启用', value: 'enabled' },
          { label: '停用', value: 'disabled' },
        ],
        props: {
          clearable: true,
          placeholder: '全部状态',
        },
      },
    ]);

    const columns: ITableColumn[] = [
      { field: 'code', title: '样式集编码', width: 160 },
      { field: 'name', title: '样式集名称', width: 180 },
      { field: 'mode', title: '适用模式', width: 100, slots: { default: 'mode' } },
      { field: 'tokenCount', title: 'Token 数', width: 100, slots: { default: 'tokenCount' } },
      { field: 'status', title: '状态', width: 90, slots: { default: 'status' } },
      { field: 'description', title: '描述', minWidth: 220, align: 'left', slots: { default: 'description' } },
      { field: 'updatedAt', title: '更新时间', width: 175 },
      { field: 'action', title: '操作', width: 160, fixed: 'right', slots: { default: 'action' } },
    ];

    onMounted(load);

    // Page 自带 flex-column 与 gap:10px，gap-3 需要 ! 覆盖
    return () => (
      <Page
        class="gap-3!"
        v-slots={{
          header: () => (
            <Card padding="16px">
              <SearchForm title="样式集" modelValue={searchForm} schema={searchProps} onSearch={onSearch} />
            </Card>
          ),
        }}
      >
        <Card class="flex-1 min-h-0" padding="16px">
          <VxeGridWrap columns={columns} data={list.value} loading={loading.value} autoHeight>
            {{
              'grid-header': () => (
                <div class="flex w-full items-center gap-2">
                  <div class="text-[12px] text-foreground-secondary">共 {pagination.total} 个样式集</div>
                  <div class="flex-1" />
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
                </div>
              ),
              'grid-footer': () => (
                <Pagination
                  modelValue={pagination}
                  pageSizes={[10, 20, 50]}
                  layout="total, sizes, prev, pager, next, jumper"
                  onChange={(page: number, pageSize: number) => {
                    pagination.page = page;
                    pagination.pageSize = pageSize;
                    load();
                  }}
                />
              ),
              default: ({ dynamicColumns, dynamicData, dynamicOptions }: any) => (
                <TableGrid columns={dynamicColumns} tableData={dynamicData} gridOptions={dynamicOptions}>
                  {{
                    mode: ({ row }: any) => (
                      <ElTag size="small" type={readStyleSetMode(row.tokens) === 'both' ? 'info' : 'warning'}>
                        {STYLE_SET_MODE_LABELS[readStyleSetMode(row.tokens)]}
                      </ElTag>
                    ),
                    tokenCount: ({ row }: any) => <span>{Object.keys(sanitizeStyleSetTokens(row.tokens)).length}</span>,
                    status: ({ row }: any) => (
                      <ElTag size="small" type={STATUS_TAG[row.status] || 'info'}>
                        {STATUS_LABEL[row.status] || row.status}
                      </ElTag>
                    ),
                    description: ({ row }: any) => <span class="text-left">{row.description || '—'}</span>,
                    action: ({ row }: any) => (
                      <ElSpace>
                        <Button size="small" link type="primary" onClick={() => openEdit(row)}>
                          <Pencil />
                          编辑
                        </Button>
                        <Button size="small" link type="danger" onClick={() => handleDelete(row)}>
                          <Trash2 />
                          删除
                        </Button>
                      </ElSpace>
                    ),
                  }}
                </TableGrid>
              ),
            }}
          </VxeGridWrap>
        </Card>

        <StyleSetFormDialog
          v-model={dialogVisible.value}
          styleSet={editing.value}
          draft={aiDraft.value}
          onSaved={load}
        />
        <AiStyleSetAssistant
          modelValue={aiVisible.value}
          onUpdate:modelValue={(visible: boolean) => (aiVisible.value = visible)}
          anchor={aiAnchor.value}
          onApply={handleAiApply}
        />
      </Page>
    );
  },
});
