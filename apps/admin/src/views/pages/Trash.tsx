import { defineComponent, reactive, ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage, ElMessageBox, ElSpace, ElTag } from 'element-plus';
import Back from '~icons/lucide/arrow-left';
import Delete from '~icons/lucide/trash-2';
import RefreshLeft from '~icons/lucide/rotate-ccw';
import type { PageMeta } from '@free-code/types';
import { getPageListApi, restorePageApi, hardDeletePageApi } from '@/api';
import { VxeGridWrap, TableGrid, type ITableColumn } from '@free-code/plugins/vxe-grid';
import { Button, Card, Page, Pagination, SearchForm, type FormSchemaItem } from '@free-code/ui';

const STATUS_LABEL: Record<string, string> = { draft: '草稿', published: '已发布', offline: '已下线' };

export default defineComponent({
  name: 'PageTrash',
  setup() {
    const router = useRouter();

    const loading = ref(false);
    const list = ref<PageMeta[]>([]);

    // 分页数据（Pagination 组件模型，唯一数据源）
    const pagination = reactive({ page: 1, total: 0, pageSize: 10 });

    // 搜索表单（SearchForm 封装，schema 驱动，只存查询字段）
    const searchForm = reactive({ keyword: '' });

    const load = async () => {
      loading.value = true;
      try {
        const { list: pageList, total } = await getPageListApi({
          ...searchForm,
          deleted: true,
          page: pagination.page,
          pageSize: pagination.pageSize,
        });
        list.value = pageList;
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

    const searchProps = reactive<FormSchemaItem[]>([
      {
        label: '页面名称',
        value: 'keyword',
        default: searchForm.keyword,
        type: 'input',
        width: '220px',
        props: {
          clearable: true,
          placeholder: '搜索页面名称',
          onKeydown: (event: KeyboardEvent) => {
            if (event.key === 'Enter') onSearch();
          },
        },
      },
    ]);

    const handleRestore = async (row: PageMeta) => {
      try {
        await restorePageApi(row.id);
        ElMessage.success('已恢复');
        load();
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      }
    };

    const handleHardDelete = async (row: PageMeta) => {
      try {
        await ElMessageBox.confirm(`彻底删除「${row.name}」后不可恢复，确定继续吗？`, '彻底删除', {
          type: 'error',
          confirmButtonText: '彻底删除',
        });
      } catch {
        return;
      }
      try {
        await hardDeletePageApi(row.id);
        ElMessage.success('已彻底删除');
        load();
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      }
    };

    const columns: ITableColumn[] = [
      { field: 'name', title: '页面名称', minWidth: 180, align: 'left' },
      { field: 'status', title: '状态', width: 100, slots: { default: 'status' } },
      { field: 'version', title: '版本', width: 80 },
      // 后端 PageMetaVO 只有一个 deleted: 0/1 标志位，没有删除时间，所以这里给最后更新时间
      { field: 'updatedAt', title: '最后更新', width: 175 },
      { field: 'action', title: '操作', width: 180, fixed: 'right', slots: { default: 'action' } },
    ];

    onMounted(load);

    // Page 自带 flex-column 与 gap:10px，gap-3 需要 ! 覆盖
    return () => (
      <Page
        class="gap-3!"
        v-slots={{
          header: () => (
            <Card padding="16px">
              <SearchForm title="回收站" modelValue={searchForm} schema={searchProps} onSearch={onSearch} />
            </Card>
          ),
        }}
      >
        <Card class="flex-1 min-h-0" padding="16px">
          <VxeGridWrap columns={columns} data={list.value} loading={loading.value} autoHeight>
            {{
              'grid-header': () => (
                <div class="flex w-full items-center gap-2">
                  <div class="text-[12px] text-foreground-secondary">共 {pagination.total} 个已删除页面</div>
                  <div class="flex-1" />
                  <Button link onClick={() => router.push('/admin/pages')}>
                    <Back />
                    返回页面管理
                  </Button>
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
                    status: ({ row }: any) => <ElTag size="small">{STATUS_LABEL[row.status]}</ElTag>,
                    action: ({ row }: any) => (
                      <ElSpace>
                        <Button size="small" link type="success" onClick={() => handleRestore(row)}>
                          <RefreshLeft />
                          恢复
                        </Button>
                        <Button size="small" link type="danger" onClick={() => handleHardDelete(row)}>
                          <Delete />
                          彻底删除
                        </Button>
                      </ElSpace>
                    ),
                  }}
                </TableGrid>
              ),
            }}
          </VxeGridWrap>
        </Card>
      </Page>
    );
  },
});
