import { defineComponent, reactive, ref, onMounted, computed } from 'vue';
import { ElMessage, ElMessageBox, ElSpace, ElTag, ElTooltip } from 'element-plus';
import Plus from '~icons/lucide/plus';
import Pencil from '~icons/lucide/pencil';
import Trash2 from '~icons/lucide/trash-2';
import type { DictItem, ModuleItem } from '@free-code/types';
import type { ModuleDictDraft } from '@free-code/ai/drafts';
import { RenderIcon } from '@free-code/icons';
import { deleteDictApi, getDictListApi, getModuleListApi } from '@/api';
import { VxeGridWrap, TableGrid, type ITableColumn } from '@free-code/plugins/vxe-grid';
import { Button, Card, Page, Pagination, SearchForm, type FormSchemaItem } from '@free-code/ui';
import AiModuleDictAssistant from './components/AiModuleDictAssistant';
import DictFormDialog from './components/DictFormDialog';

export default defineComponent({
  name: 'DictManage',
  setup() {
    const loading = ref(false);
    const list = ref<DictItem[]>([]);
    const modules = ref<ModuleItem[]>([]);

    // 分页数据（Pagination 组件模型，唯一数据源）
    const pagination = reactive({ page: 1, total: 0, pageSize: 10 });

    // 搜索表单（SearchForm 封装，schema 驱动，只存查询字段）
    const searchForm = reactive({ keyword: '', moduleIds: [] as string[] });

    // 弹窗状态（内容封装在独立组件中）
    const dictVisible = ref(false);
    const dictEdit = ref<DictItem | null>(null);

    // AI 生成：先出草稿，再带着草稿打开新建表单（保存仍由用户确认）
    const aiVisible = ref(false);
    const aiAnchor = ref<HTMLElement | null>(null);
    const aiDraft = ref<ModuleDictDraft | null>(null);

    const moduleName = (id: string): string => modules.value.find((module) => module.id === id)?.name || id;

    const load = async () => {
      loading.value = true;
      try {
        const { list: dictList, total } = await getDictListApi({
          ...searchForm,
          page: pagination.page,
          pageSize: pagination.pageSize,
        });
        list.value = dictList;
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
        load();
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      }
    };

    /**
     * 搜索项 schema：模块是 onMounted 里异步拉回来的，所以必须是 computed ——
     * 在 setup 里一次性建好的话，「所属模块」下拉只会在模块还没加载时算一次，结果永远为空。
     * default 写死字面量（而不是读 searchForm 当前值），否则重新计算后 SearchForm 的「重置」
     * 会把当前值当成默认值。
     */
    const searchProps = computed<FormSchemaItem[]>(() => [
      {
        label: '类型/名称',
        value: 'keyword',
        default: '',
        type: 'input',
        width: '220px',
        props: {
          clearable: true,
          placeholder: '搜索字典类型/名称',
          onKeydown: (event: KeyboardEvent) => {
            if (event.key === 'Enter') onSearch();
          },
        },
      },
      {
        label: '所属模块',
        value: 'moduleIds',
        default: [],
        type: 'select',
        width: '180px',
        options: modules.value.map((module) => ({ label: module.name, value: module.id })),
        props: {
          multiple: true,
          collapseTags: true,
          clearable: true,
          filterable: true,
          placeholder: '全部',
        },
      },
    ]);

    const columns: ITableColumn[] = [
      { field: 'dictType', title: '字典类型', width: 180 },
      { field: 'dictTypeName', title: '字典名称', width: 160 },
      { field: 'moduleIds', title: '所属模块', width: 160, slots: { default: 'moduleIds' } },
      { field: 'items', title: '条目数', width: 90, slots: { default: 'items' } },
      { field: 'remark', title: '备注', minWidth: 180, align: 'left', slots: { default: 'remark' } },
      { field: 'updatedAt', title: '更新时间', width: 175 },
      { field: 'action', title: '操作', width: 160, fixed: 'right', slots: { default: 'action' } },
    ];

    onMounted(async () => {
      load();
      try {
        const { list: moduleList } = await getModuleListApi({ page: 1, pageSize: 100 });
        modules.value = moduleList;
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      }
    });

    // Page 自带 flex-column 与 gap:10px，gap-3 需要 ! 覆盖
    return () => (
      <Page
        class="gap-3!"
        v-slots={{
          header: () => (
            <Card padding="16px">
              <SearchForm title="数据字典" modelValue={searchForm} schema={searchProps.value} onSearch={onSearch} />
            </Card>
          ),
        }}
      >
        <Card class="flex-1 min-h-0" padding="16px">
          <VxeGridWrap columns={columns} data={list.value} loading={loading.value} autoHeight>
            {{
              'grid-header': () => (
                <div class="flex w-full items-center gap-2">
                  <div class="text-[12px] text-foreground-secondary">共 {pagination.total} 个数据字典</div>
                  <div class="flex-1" />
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
                    moduleIds: ({ row }: any) =>
                      row.moduleIds?.length ? (
                        <div class="flex flex-wrap items-center gap-1">
                          {row.moduleIds.map((id: string) => (
                            <ElTag key={id} size="small" type="primary">
                              {moduleName(id)}
                            </ElTag>
                          ))}
                        </div>
                      ) : (
                        <ElTag size="small" type="info">
                          全局
                        </ElTag>
                      ),
                    items: ({ row }: any) => row.items?.length ?? 0,
                    remark: ({ row }: any) => <span class="text-left">{row.remark || '—'}</span>,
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

        <DictFormDialog
          v-model={dictVisible.value}
          dict={dictEdit.value}
          modules={modules.value}
          draft={aiDraft.value}
          onSaved={load}
        />
        <AiModuleDictAssistant
          modelValue={aiVisible.value}
          onUpdate:modelValue={(visible: boolean) => (aiVisible.value = visible)}
          anchor={aiAnchor.value}
          existing={list.value}
          modules={modules.value}
          onApply={handleAiApply}
        />
      </Page>
    );
  },
});
