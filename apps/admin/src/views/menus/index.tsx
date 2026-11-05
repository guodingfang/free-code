import { defineComponent, h, nextTick, onMounted, ref } from 'vue';
import { ElMessage, ElMessageBox, ElSwitch, ElTag } from 'element-plus';
import ChevronsDown from '~icons/lucide/chevrons-down';
import ChevronsUp from '~icons/lucide/chevrons-up';
import ListTree from '~icons/lucide/list-tree';
import Pencil from '~icons/lucide/pencil';
import Plus from '~icons/lucide/plus';
import Trash2 from '~icons/lucide/trash-2';
import { useRenderIcon } from '@/components/ReIcon/src/hooks';
import type { MenuItem, MenuType } from '@free-code/types';
import { getMenuListApi, deleteMenuApi, updateMenuApi } from '@/api';
import { usePermissionStoreHook } from '@/store/modules/permission';
import type { ITableColumn } from '@free-code/plugins/vxe-grid';
import { Button, Page } from '@free-code/ui';
import {
  ListPanel,
  ListTable,
  cellActionClass,
  countChipClass,
  countChipValueClass,
  mutedClass,
  rowMainClass,
} from '@/components/list';
import MenuFormDialog from './components/MenuFormDialog';

const TYPE_LABEL: Record<MenuType, string> = {
  catalog: '目录',
  menu: '菜单',
  button: '按钮',
};

const TYPE_TAG: Record<MenuType, 'warning' | 'primary' | 'info'> = {
  catalog: 'warning',
  menu: 'primary',
  button: 'info',
};

const renderMenuIcon = (icon?: string) => {
  if (!icon) return <span class="text-foreground-secondary">—</span>;
  return h(useRenderIcon(icon), { class: 'inline-block align-middle text-[15px]' });
};

/** vxe treeConfig.transform 下 getFullData 返回的是嵌套树，行对象仍是列表里的同引用 */
type MenuTreeNode = MenuItem & { children?: MenuTreeNode[] };

export default defineComponent({
  name: 'MenuManage',
  setup() {
    const loading = ref(false);
    const list = ref<MenuItem[]>([]);
    const tableRef = ref<any>();

    const formVisible = ref(false);
    const editingMenu = ref<MenuItem | null>(null);
    const creatingParentId = ref<string | null>(null);

    const setAllTreeExpand = (expanded: boolean) => {
      tableRef.value?.getTableRef?.()?.setAllTreeExpand(expanded);
    };

    const load = async () => {
      loading.value = true;
      try {
        list.value = await getMenuListApi();
        // 侧边栏跟着菜单配置走：菜单页拿到的最新列表直接复用，不重复请求
        usePermissionStoreHook().setMenuRecords(list.value);
        await nextTick();
        await nextTick();
        setAllTreeExpand(true);
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        loading.value = false;
      }
    };

    const openCreate = (parentId: string | null = null) => {
      editingMenu.value = null;
      creatingParentId.value = parentId;
      formVisible.value = true;
    };

    const openEdit = (row: MenuItem) => {
      editingMenu.value = row;
      creatingParentId.value = null;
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

    /**
     * 拖拽排序：vxe 在 treeConfig.transform 下已经把行（含 parentId）移动到新位置，
     * 这里按新树把受影响的两个父级下的同级 sort 重新编号 1..n 再落库。
     */
    const handleRowDragend = async ({ dragRow }: { dragRow: MenuTreeNode }) => {
      const tree: MenuTreeNode[] = tableRef.value?.getFullData?.() ?? [];
      if (!tree.length) {
        load();
        return;
      }
      const previousById = new Map(list.value.map((item) => [item.id, item]));
      const groups = new Map<string, MenuTreeNode[]>();
      const collect = (nodes: MenuTreeNode[], parentId: string | null) => {
        const key = parentId ?? '';
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key)!.push(...nodes);
        for (const node of nodes) {
          if (node.children?.length) collect(node.children, node.id);
        }
      };
      collect(tree, null);

      const draggedPrevious = previousById.get(dragRow.id);
      const affectedParents = new Set<string>([dragRow.parentId ?? '', draggedPrevious?.parentId ?? '']);
      const updates: Array<{ id: string; sort: number; parentId?: string | null }> = [];
      for (const key of affectedParents) {
        (groups.get(key) ?? []).forEach((row, index) => {
          const before = previousById.get(row.id);
          const sort = index + 1;
          const parentId = row.id === dragRow.id ? (dragRow.parentId ?? null) : undefined;
          const parentChanged = parentId !== undefined && (before?.parentId ?? null) !== parentId;
          if (!before || before.sort !== sort || parentChanged) {
            updates.push({ id: row.id, sort, parentId });
          }
        });
      }
      if (!updates.length) return;

      try {
        await Promise.all(
          updates.map(({ id, sort, parentId }) =>
            updateMenuApi(id, parentId === undefined ? { sort } : { sort, parentId }),
          ),
        );
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
        return;
      }
      ElMessage.success('排序已保存');
      load();
    };

    const columns: ITableColumn[] = [
      {
        field: 'label',
        title: '菜单名称',
        treeNode: true,
        dragSort: true,
        minWidth: 220,
        align: 'left',
        slots: { default: 'label' },
      },
      { field: 'type', title: '类型', width: 90, slots: { default: 'type' } },
      { field: 'code', title: '权限标识', width: 170, slots: { default: 'code' } },
      { field: 'path', title: '路由地址', minWidth: 180, align: 'left', slots: { default: 'path' } },
      { field: 'icon', title: '图标', width: 170, align: 'left', slots: { default: 'icon' } },
      { field: 'visible', title: '状态', width: 100, slots: { default: 'visible' } },
      { field: 'action', title: '操作', width: 230, fixed: 'right', showOverflow: false, slots: { default: 'action' } },
    ];

    // treeConfig.transform + rowConfig.drag：vxe 只在 transform 模式下给树表挂行拖拽事件
    const gridOptions = {
      rowConfig: { drag: true, isHover: true, keyField: 'id' },
      rowDragConfig: {
        showIcon: true,
        isCrossDrag: true,
        isToChildDrag: true,
        isSelfToChildDrag: true,
        animation: false,
      },
      treeConfig: {
        transform: true,
        rowField: 'id',
        parentField: 'parentId',
        expandAll: true,
        indent: 20,
      },
    };

    const gridEvents = { onRowDragend: handleRowDragend };

    onMounted(load);

    return () => (
      <Page>
        <ListPanel title="菜单管理" description="拖拽行可调整菜单层级与排序；权限标识供按钮级鉴权使用" icon={ListTree}>
          {{
            badge: () => (
              <span class={countChipClass}>
                共 <span class={countChipValueClass}>{list.value.length}</span> 个菜单项
              </span>
            ),
            actions: () => (
              <>
                <Button plain onClick={() => setAllTreeExpand(true)}>
                  <ChevronsDown />
                  展开全部
                </Button>
                <Button plain onClick={() => setAllTreeExpand(false)}>
                  <ChevronsUp />
                  折叠全部
                </Button>
                <Button type="primary" onClick={() => openCreate()}>
                  <Plus />
                  新增菜单
                </Button>
              </>
            ),
            default: () => (
              <ListTable
                ref={tableRef}
                columns={columns}
                data={list.value}
                loading={loading.value}
                options={gridOptions}
                gridEvents={gridEvents}
                cellSlots={{
                  label: ({ row }: any) => (
                    <span class={rowMainClass}>
                      <span class="inline-flex shrink-0 items-center text-[15px] text-foreground-secondary">
                        {row.type === 'button' ? h(useRenderIcon('key-round')) : renderMenuIcon(row.icon)}
                      </span>
                      <span class="truncate text-[13px] font-medium text-foreground-emphasis" title={row.label}>
                        {row.label}
                      </span>
                    </span>
                  ),
                  type: ({ row }: any) => (
                    <ElTag size="small" type={TYPE_TAG[row.type as MenuType] || 'info'}>
                      {TYPE_LABEL[row.type as MenuType] || row.type}
                    </ElTag>
                  ),
                  code: ({ row }: any) =>
                    row.code ? (
                      <span class="font-mono text-[11px] text-foreground-secondary">{row.code}</span>
                    ) : (
                      <span class={mutedClass}>—</span>
                    ),
                  path: ({ row }: any) =>
                    row.path ? (
                      <span class="font-mono text-[12px] text-foreground">{row.path}</span>
                    ) : (
                      <span class={mutedClass}>{row.type === 'button' ? '—' : '分组'}</span>
                    ),
                  icon: ({ row }: any) => (
                    <span class="flex items-center gap-2">
                      {renderMenuIcon(row.icon)}
                      {row.icon ? (
                        <span class="truncate font-mono text-[11px] text-foreground-secondary">{row.icon}</span>
                      ) : null}
                    </span>
                  ),
                  visible: ({ row }: any) => (
                    <ElSwitch modelValue={row.visible} size="small" onChange={() => toggleVisible(row)} />
                  ),
                  action: ({ row }: any) => (
                    <span class={cellActionClass}>
                      <Button size="small" link type="primary" onClick={() => openCreate(row.id)}>
                        新增下级
                      </Button>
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
                }}
              />
            ),
          }}
        </ListPanel>

        <MenuFormDialog
          v-model={formVisible.value}
          menu={editingMenu.value}
          parentId={creatingParentId.value}
          parentOptions={list.value}
          onSaved={load}
        />
      </Page>
    );
  },
});
