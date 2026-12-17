import { computed, defineComponent, onMounted, ref, watch } from 'vue';
import { ElMessage, ElMessageBox, ElTag } from 'element-plus';
import Copy from '~icons/lucide/copy';
import FolderOpen from '~icons/lucide/folder-open';
import Images from '~icons/lucide/images';
import Pencil from '~icons/lucide/pencil';
import Trash2 from '~icons/lucide/trash-2';
import Upload from '~icons/lucide/upload';
import { useUserStore } from '@free-code/store';
import type { MaterialConfig, MaterialSpaceVO, MaterialTagVO, MaterialType, MaterialVO } from '@free-code/types';
import { ApiError, formatMaterialSize, MATERIAL_TYPE_LABELS } from '@free-code/utils';
import { Button, copyText } from '@free-code/ui';
import { MaterialEditDialog, MaterialSpaceManagerDialog, MaterialUploadDialog } from '@free-code/ui/Materials';
import { DateTimeText, ListPage, RowActions, RowTitle, TagList, useListQuery } from '@/components/list';
import EmptyState from '@/components/EmptyState';
import { store } from '@/store';
import { confirmDelete } from '@/utils/confirm';
import { deleteMaterialApi, getMaterialConfigApi, getMaterialListApi, materialApi } from '@/api';
import MaterialThumb from './components/MaterialThumb';
import { MATERIAL_TYPE_OPTIONS, MATERIAL_TYPE_TAG, materialColumns } from './constants';

export default defineComponent({
  name: 'MaterialManage',
  setup() {
    const userStore = useUserStore(store);
    const config = ref<MaterialConfig | null>(null);
    const configReady = ref(false);
    const disabled = computed(() => config.value?.enabled === false);
    const isAdmin = computed(() => userStore.permissions.includes('*') || userStore.actionPermissions.includes('*'));
    const spaces = ref<MaterialSpaceVO[]>([]);
    const tags = ref<MaterialTagVO[]>([]);

    /**
     * 编辑 / 删除只对上传人本人与管理员展示；后端会二次校验。
     * 物料库是平台共享的，其他登录用户仍可浏览与复制地址。
     */
    const canManage = (row: MaterialVO) =>
      isAdmin.value || (Boolean(userStore.userInfo?.id) && row.uploaderId === userStore.userInfo?.id);

    const materialList = useListQuery<
      MaterialVO,
      { keyword: string; type: MaterialType | ''; spaceId: string; tags: string[] }
    >({
      fetcher: (params) => {
        if (!configReady.value || config.value?.enabled === false) return Promise.resolve({ list: [], total: 0 });
        return getMaterialListApi({
          page: params.page,
          pageSize: params.pageSize,
          keyword: params.keyword,
          type: params.type || undefined,
          spaceId: params.spaceId || undefined,
          tags: params.tags?.length ? params.tags : undefined,
        });
      },
      initialQuery: () => ({ keyword: '', type: '', spaceId: '', tags: [] }),
      pageSize: 20,
      immediate: false,
    });

    const uploadVisible = ref(false);
    const editVisible = ref(false);
    const editing = ref<MaterialVO | null>(null);
    const spaceManagerVisible = ref(false);

    const refreshSpaces = async () => {
      try {
        spaces.value = await materialApi.spaces();
      } catch {
        spaces.value = [];
      }
    };

    const refreshTags = async (spaceId?: string) => {
      try {
        tags.value = await materialApi.tags(spaceId || undefined);
      } catch {
        tags.value = [];
      }
    };

    const refreshAfterMutation = async () => {
      await Promise.all([refreshSpaces(), refreshTags(materialList.query.spaceId || undefined)]);
      if (materialList.query.spaceId && !spaces.value.some((space) => space.id === materialList.query.spaceId)) {
        materialList.query.spaceId = '';
        materialList.query.tags = [];
        await refreshTags();
      }
      await materialList.load();
    };

    onMounted(async () => {
      try {
        config.value = await getMaterialConfigApi();
      } catch {
        config.value = null;
      }
      configReady.value = true;
      if (config.value?.enabled === false) return;
      await Promise.all([refreshSpaces(), refreshTags()]);
      void materialList.load();
    });

    watch(
      () => materialList.query.spaceId,
      async (spaceId) => {
        const selected = [...materialList.query.tags];
        await refreshTags(spaceId || undefined);
        const available = new Set(tags.value.map((item) => item.tag));
        const next = selected.filter((tag) => available.has(tag));
        if (next.length !== selected.length) materialList.query.tags = next;
      },
    );

    const reloadAfterRemove = async () => {
      if (materialList.list.value.length <= 1 && materialList.pagination.page > 1) {
        materialList.pagination.page -= 1;
      }
      await refreshAfterMutation();
    };

    const handleDelete = async (row: MaterialVO) => {
      const confirmed = await confirmDelete(
        `确定删除物料「${row.name}」吗？删除后不再出现在物料库，已写入页面的资源地址仍可访问。`,
      );
      if (!confirmed) return;
      try {
        await deleteMaterialApi(row.id);
      } catch (error) {
        // 物料已被删除 / 文件丢失（1100）：当前行已失效，刷新列表而不是停在旧数据上
        if (error instanceof ApiError && error.code === 1100) await reloadAfterRemove();
        return;
      }
      ElMessage.success('已删除物料');
      await reloadAfterRemove();
    };

    const handleCopy = async (row: MaterialVO) => {
      if (await copyText(row.url)) {
        ElMessage.success('已复制物料地址');
        return;
      }
      await ElMessageBox.alert(row.url, '请手动复制物料地址', { confirmButtonText: '知道了' });
    };

    const openEdit = (row: MaterialVO) => {
      editing.value = row;
      editVisible.value = true;
    };

    const uploadSpaceId = computed(
      () =>
        materialList.query.spaceId || spaces.value.find((space) => space.isDefault)?.id || spaces.value[0]?.id || '',
    );

    return () => (
      <ListPage
        title="物料管理"
        description="全平台共享的图片、图标、JSON 与通用文件；按空间归属、按标签筛选，组件里保存物料的稳定 URL"
        icon={Images}
        count={materialList.pagination.total}
        countLabel="个物料"
        loading={materialList.loading.value || !configReady.value}
        query={materialList.query}
        filters={[
          { key: 'keyword', placeholder: '搜索物料名称 / 文件名' },
          { key: 'type', type: 'select', placeholder: '全部类型', width: 140, options: MATERIAL_TYPE_OPTIONS },
          {
            key: 'spaceId',
            type: 'select',
            placeholder: '全部空间',
            width: 160,
            filterable: true,
            options: spaces.value.map((space) => ({
              label: space.isDefault ? `${space.name}（默认）` : space.name,
              value: space.id,
            })),
          },
          {
            key: 'tags',
            type: 'select',
            placeholder: '全部标签（AND）',
            width: 180,
            multiple: true,
            filterable: true,
            collapseTags: true,
            options: tags.value.map((item) => ({ label: `${item.tag} (${item.count})`, value: item.tag })),
          },
        ]}
        search={materialList.search}
        reset={materialList.reset}
        columns={materialColumns}
        data={materialList.list.value}
        pagination={materialList.pagination}
        onPageChange={materialList.changePage}
        cellSlots={{
          name: ({ row }: any) => (
            <div class="flex items-center gap-2.5">
              <MaterialThumb material={row} />
              <RowTitle title={row.name} subtitle={row.filename} />
            </div>
          ),
          type: ({ row }: any) => (
            <ElTag size="small" type={MATERIAL_TYPE_TAG[row.type as MaterialType] ?? 'info'}>
              {MATERIAL_TYPE_LABELS[row.type as MaterialType] ?? row.type}
            </ElTag>
          ),
          spaceName: ({ row }: any) =>
            row.spaceName ? (
              <ElTag size="small" type="info">
                {row.spaceName}
              </ElTag>
            ) : (
              <span class="text-[12px] text-foreground-disabled">—</span>
            ),
          tags: ({ row }: any) => <TagList values={row.tags || []} emptyText="无标签" />,
          size: ({ row }: any) => (
            <span class="text-[12px] text-foreground-secondary">
              {formatMaterialSize(row.size)}
              {row.width && row.height ? ` · ${row.width}×${row.height}` : ''}
            </span>
          ),
          uploaderName: ({ row }: any) => <span class="text-[12px] text-foreground">{row.uploaderName || '—'}</span>,
          createdAt: ({ row }: any) => <DateTimeText value={row.createdAt} />,
          action: ({ row }: any) => (
            <RowActions
              actions={[
                { key: 'copy', label: '复制地址', icon: Copy, onClick: () => void handleCopy(row) },
                {
                  key: 'edit',
                  label: '编辑',
                  icon: Pencil,
                  visible: canManage(row),
                  onClick: () => openEdit(row),
                },
                {
                  key: 'remove',
                  label: '删除',
                  icon: Trash2,
                  type: 'danger',
                  visible: canManage(row),
                  onClick: () => void handleDelete(row),
                },
              ]}
            />
          ),
          empty: () => (
            <EmptyState
              description={disabled.value ? '物料功能已关闭' : '暂无物料'}
              hint={
                disabled.value
                  ? '后端已关闭物料功能（enabled=false）；打开后可上传，已有资源地址仍可访问'
                  : '点击右上角「上传物料」添加图片、图标、JSON 或通用文件'
              }
            />
          ),
        }}
      >
        {{
          actions: () => (
            <>
              <Button disabled={disabled.value} onClick={() => (spaceManagerVisible.value = true)}>
                <FolderOpen />
                空间管理
              </Button>
              <Button type="primary" disabled={disabled.value} onClick={() => (uploadVisible.value = true)}>
                <Upload />
                上传物料
              </Button>
            </>
          ),
          default: () => (
            <>
              <MaterialUploadDialog
                v-model={uploadVisible.value}
                api={materialApi}
                config={config.value}
                spaces={spaces.value}
                defaultSpaceId={uploadSpaceId.value}
                onUploaded={() => void refreshAfterMutation()}
              />
              <MaterialEditDialog
                v-model={editVisible.value}
                api={materialApi}
                material={editing.value}
                config={config.value}
                spaces={spaces.value}
                onSaved={() => void refreshAfterMutation()}
                onMissing={() => void refreshAfterMutation()}
              />
              <MaterialSpaceManagerDialog
                v-model={spaceManagerVisible.value}
                api={materialApi}
                currentUserId={userStore.userInfo?.id || ''}
                isAdmin={isAdmin.value}
                onChanged={() => void refreshAfterMutation()}
              />
            </>
          ),
        }}
      </ListPage>
    );
  },
});
