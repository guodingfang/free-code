import { defineComponent, ref, computed, onMounted } from 'vue';
import { ElButton, ElMessage, ElMessageBox, ElSpace, ElSwitch, ElTable, ElTableColumn, ElTag } from 'element-plus';
import Plus from '~icons/lucide/plus';
import Edit from '~icons/lucide/pencil';
import Delete from '~icons/lucide/trash-2';
import { IconifyIconOffline, IconifyIconOnline } from '@/components/ReIcon';
import type { MenuItem } from '@free-code/types';
import { getMenuListApi, deleteMenuApi, updateMenuApi } from '@/api';
import { Card, Page } from '@free-code/ui';
import MenuFormDialog from './components/MenuFormDialog';

/** 将扁平列表转为树结构 */
function buildTree(list: MenuItem[]): MenuItem[] {
  const map = new Map<string, MenuItem & { children?: MenuItem[] }>();
  const roots: (MenuItem & { children?: MenuItem[] })[] = [];
  list.forEach((menu) => map.set(menu.id, { ...menu, children: [] }));
  list.forEach((menu) => {
    const node = map.get(menu.id)!;
    if (menu.parentId && map.has(menu.parentId)) {
      map.get(menu.parentId)!.children!.push(node);
    } else {
      roots.push(node);
    }
  });
  return roots;
}

export default defineComponent({
  name: 'MenuManage',
  setup() {
    const loading = ref(false);
    const flatList = ref<MenuItem[]>([]);

    const formVisible = ref(false);
    const editingMenu = ref<MenuItem | null>(null);

    const treeData = computed(() => buildTree(flatList.value));

    const load = async () => {
      loading.value = true;
      try {
        flatList.value = await getMenuListApi();
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        loading.value = false;
      }
    };

    const openCreate = (parentId: string | null = null) => {
      editingMenu.value = null;
      formVisible.value = true;
    };

    const openEdit = (row: MenuItem) => {
      editingMenu.value = row;
      formVisible.value = true;
    };

    const handleDelete = async (row: MenuItem) => {
      try {
        await ElMessageBox.confirm(`确定删除菜单「${row.label}」吗？`, '删除确认', { type: 'warning' });
      } catch {
        return;
      }
      try {
        await deleteMenuApi(row.id);
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
        return;
      }
      ElMessage.success('已删除');
      load();
    };

    /**
     * 开关保存。注意：ElSwitch 的 change 不是"只有点击才发"——modelValue 不是严格布尔时，
     * 它在挂载阶段就会自己 emit 一次 change，于是这行会在**进入页面时**被批量调用。
     * 所以 visible 必须在数据入口归一化成布尔（见 api/menu.ts 的 toMenuItem），别在这里兜底。
     */
    const toggleVisible = async (row: MenuItem) => {
      try {
        await updateMenuApi(row.id, { visible: !row.visible });
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
        return;
      }
      load();
    };

    onMounted(load);

    // Page 自带 gap:10px，用 important 覆盖为 12px；高度 / flex 列布局由 Page 自身提供
    return () => (
      <Page class="gap-3!">
        <Card class="flex-1 min-h-0" padding="16px">
          <div class="mb-3 flex items-center gap-2">
            <span class="text-[15px] font-semibold text-foreground-emphasis">菜单管理</span>
            <span class="text-xs text-foreground-secondary">共 {flatList.value.length} 个菜单项</span>
            <div class="flex-1" />
            <ElButton type="primary" onClick={() => openCreate()}>
              <Plus />
              新增菜单
            </ElButton>
          </div>

          <ElTable data={treeData.value} rowKey="id" defaultExpandAll border size="default">
            <ElTableColumn prop="label" label="显示名称" minWidth={180} />
            <ElTableColumn prop="code" label="权限编码" width={160}>
              {{
                default: ({ row }: any) => (
                  <ElTag size="small" type="info">
                    {row.code}
                  </ElTag>
                ),
              }}
            </ElTableColumn>
            <ElTableColumn prop="icon" label="图标" width={160}>
              {{
                default: ({ row }: any) => {
                  const icon = String(row.icon || '');
                  if (!icon) return <span class="text-[var(--el-text-color-placeholder)]">—</span>;
                  // 与 useRenderIcon 同一判定：含冒号走在线 iconify，斜杠名走本地离线集
                  return (
                    <span class="inline-flex items-center gap-1.5">
                      {icon.includes(':') ? <IconifyIconOnline icon={icon} /> : <IconifyIconOffline icon={icon} />}
                      <span class="font-mono text-[12px]">{icon}</span>
                    </span>
                  );
                },
              }}
            </ElTableColumn>
            <ElTableColumn prop="path" label="路由路径" minWidth={180}>
              {{
                default: ({ row }: any) =>
                  row.path ? (
                    <span class="font-mono text-[12px]">{row.path}</span>
                  ) : (
                    <span class="text-[var(--el-text-color-placeholder)]">分组</span>
                  ),
              }}
            </ElTableColumn>
            <ElTableColumn prop="sort" label="排序" width={80} align="center" />
            <ElTableColumn prop="visible" label="可见" width={80} align="center">
              {{
                default: ({ row }: any) => (
                  <ElSwitch modelValue={row.visible} size="small" onChange={() => toggleVisible(row)} />
                ),
              }}
            </ElTableColumn>
            <ElTableColumn label="操作" width={180} fixed="right">
              {{
                default: ({ row }: any) => (
                  <ElSpace>
                    <ElButton size="small" link type="primary" onClick={() => openEdit(row)}>
                      <Edit />
                      编辑
                    </ElButton>
                    <ElButton size="small" link type="danger" onClick={() => handleDelete(row)}>
                      <Delete />
                      删除
                    </ElButton>
                  </ElSpace>
                ),
              }}
            </ElTableColumn>
          </ElTable>
        </Card>

        <MenuFormDialog
          v-model={formVisible.value}
          menu={editingMenu.value}
          parentOptions={flatList.value}
          onSaved={load}
        />
      </Page>
    );
  },
});
