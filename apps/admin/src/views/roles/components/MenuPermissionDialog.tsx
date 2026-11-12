import { computed, defineComponent, h, nextTick, onMounted, ref, watch } from 'vue';
import type { Component } from 'vue';
import { ElInput, ElMessage, ElTag, ElTree } from 'element-plus';
import FileText from '~icons/lucide/file-text';
import Folder from '~icons/lucide/folder';
import KeyRound from '~icons/lucide/key-round';
import Search from '~icons/lucide/search';
import type { MenuItem, MenuType, RoleItem } from '@free-code/types';
import { getMenuListApi, updateRoleApi } from '@/api';
import { Button, Dialog } from '@free-code/ui';
import EmptyState from '@/components/EmptyState';
import { useRenderIcon } from '@/components/ReIcon/src/hooks';
import { MENU_TYPE_LABEL, MENU_TYPE_TAG } from '@/views/menus/constants';

/** ElTree 节点：id 用菜单 code，保存时写回的也是 code 列表 */
interface MenuPermissionNode {
  id: string;
  label: string;
  code: string;
  type: MenuType;
  icon?: string;
  children?: MenuPermissionNode[];
}

/** 按钮在表单里强制不存图标，统一用钥匙表示「这是操作权限点」；目录 / 菜单无图标时给类型默认图标 */
const FALLBACK_ICON: Record<MenuType, Component> = {
  catalog: Folder,
  menu: FileText,
  button: KeyRound,
};

const TYPE_DOT: Record<MenuType, string> = {
  catalog: 'bg-warning',
  menu: 'bg-primary',
  button: 'bg-info',
};

/** 扁平菜单列表转 ElTree 数据；只保留非空 children，其余节点不带 children 字段 */
function toTreeData(list: MenuItem[]): MenuPermissionNode[] {
  const map = new Map<string, MenuPermissionNode>();
  const roots: MenuPermissionNode[] = [];
  list.forEach((menu) =>
    map.set(menu.id, {
      id: menu.code,
      label: menu.label,
      code: menu.code,
      type: menu.type || 'menu',
      icon: menu.icon,
      children: [],
    }),
  );
  list.forEach((menu) => {
    const node = map.get(menu.id);
    if (!node) return;
    const parent = menu.parentId ? map.get(menu.parentId) : undefined;
    if (parent) parent.children!.push(node);
    else roots.push(node);
  });
  const prune = (nodes: MenuPermissionNode[]): MenuPermissionNode[] =>
    nodes.map(({ children, ...rest }) => (children?.length ? { ...rest, children: prune(children) } : rest));
  return prune(roots);
}

/** 角色菜单权限弹窗：ElTree 勾选，保存写回 menuCodes */
export default defineComponent({
  name: 'MenuPermissionDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    role: { type: Object as () => RoleItem | null, default: null },
  },
  emits: ['update:modelValue', 'saved'],
  setup(props, { emit }) {
    const treeRef = ref<any>();
    const saving = ref(false);
    const treeData = ref<MenuPermissionNode[]>([]);
    const loading = ref(false);
    const keyword = ref('');
    const checkedCount = ref(0);

    const counts = computed(() => {
      const result: Record<MenuType, number> = { catalog: 0, menu: 0, button: 0 };
      const walk = (nodes: MenuPermissionNode[]) =>
        nodes.forEach((node) => {
          result[node.type] += 1;
          if (node.children) walk(node.children);
        });
      walk(treeData.value);
      return result;
    });
    const totalCount = computed(() => counts.value.catalog + counts.value.menu + counts.value.button);

    const loadMenus = async () => {
      loading.value = true;
      try {
        const menus = await getMenuListApi();
        // 空值守卫保留：拿不到菜单就只显示"暂无菜单数据"，不要把树清成空对象
        if (Array.isArray(menus)) treeData.value = toTreeData(menus);
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        loading.value = false;
      }
    };

    // 收集所有节点 ID
    const allIds: string[] = [];
    const collectIds = (nodes: MenuPermissionNode[]) => {
      nodes.forEach((node) => {
        allIds.push(node.id);
        if (node.children) collectIds(node.children);
      });
    };

    const syncCheckedCount = () => {
      checkedCount.value = ((treeRef.value?.getCheckedKeys() as string[]) || []).length;
    };

    onMounted(loadMenus);

    watch(
      () => props.modelValue,
      async (visible) => {
        if (!visible || !props.role) return;
        keyword.value = '';
        // 确保菜单已加载
        if (treeData.value.length === 0) await loadMenus();
        // 收集所有 ID（延迟计算，因为 treeData 可能刚加载）
        allIds.length = 0;
        collectIds(treeData.value);
        nextTick(() => {
          const codes = props.role!.menuCodes;
          treeRef.value?.setCheckedKeys(codes.includes('*') ? allIds : codes);
          treeRef.value?.filter('');
          syncCheckedCount();
        });
      },
    );

    watch(keyword, (value) => {
      treeRef.value?.filter(value);
    });

    /** 名称与权限标识都参与搜索：前者按人找，后者按代码里的权限点找 */
    const filterNode = (value: string, data: MenuPermissionNode) => {
      const needle = value.trim().toLowerCase();
      if (!needle) return true;
      return data.label.toLowerCase().includes(needle) || data.code.toLowerCase().includes(needle);
    };

    const renderNodeIcon = (node: MenuPermissionNode) => {
      const icon = node.type === 'button' || !node.icon ? FALLBACK_ICON[node.type] : useRenderIcon(node.icon);
      return h(icon, { class: 'inline-block shrink-0 text-[13px] text-foreground-secondary' });
    };

    const renderNode = (node: MenuPermissionNode) => (
      <div class="flex min-w-0 flex-1 items-center gap-2">
        {renderNodeIcon(node)}
        <span class="min-w-0 truncate text-[13px] text-foreground" title={node.label}>
          {node.label}
        </span>
        <ElTag size="small" effect="plain" type={MENU_TYPE_TAG[node.type]} class="shrink-0">
          {MENU_TYPE_LABEL[node.type]}
        </ElTag>
        <span class="ml-auto min-w-0 truncate font-mono text-[11px] text-foreground-secondary" title={node.code}>
          {node.code}
        </span>
      </div>
    );

    const handleSave = async () => {
      if (!props.role) return;
      const checked = (treeRef.value?.getCheckedKeys() as string[]) || [];
      saving.value = true;
      try {
        await updateRoleApi(props.role.id, { menuCodes: checked });
        ElMessage.success('权限已保存');
        emit('saved');
        emit('update:modelValue', false);
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        saving.value = false;
      }
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        title={`菜单权限 · ${props.role?.name || ''}`}
        width="640px"
        autoHeight
        contentHeight="60vh"
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
      >
        {{
          default: () => (
            <div class="flex min-h-60 flex-col gap-3">
              <ElInput
                v-model={keyword.value}
                placeholder="搜索菜单名称或权限标识"
                clearable
                v-slots={{ prefix: () => <Search class="text-[13px] text-foreground-secondary" /> }}
              />

              <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-foreground-secondary">
                {(Object.keys(MENU_TYPE_LABEL) as MenuType[]).map((type) => (
                  <span key={type} class="inline-flex items-center gap-1.5">
                    <span class={`size-1.5 rounded-full ${TYPE_DOT[type]}`} />
                    {MENU_TYPE_LABEL[type]}
                    <span class="font-medium text-foreground">{counts.value[type]}</span>
                  </span>
                ))}
                <span class="ml-auto">
                  已选 <span class="font-medium text-foreground">{checkedCount.value}</span> / {totalCount.value}
                </span>
              </div>

              {/* 树自带上限并独立滚动：弹框高度锁定后，若让树随 flex 压缩，节点会溢出压到下方说明文字上 */}
              <div class="min-h-45 max-h-[44vh] shrink-0 overflow-auto rounded-lg border border-border-light p-1.5">
                {treeData.value.length > 0 ? (
                  <ElTree
                    ref={treeRef}
                    class="menu-permission-tree"
                    style={{ '--el-tree-node-content-height': '34px', background: 'transparent' }}
                    data={treeData.value}
                    show-checkbox
                    node-key="id"
                    default-expand-all
                    props={{ label: 'label', children: 'children' }}
                    filterNodeMethod={filterNode}
                    onCheck={syncCheckedCount}
                    v-slots={{ default: ({ data }: { data: MenuPermissionNode }) => renderNode(data) }}
                  />
                ) : loading.value ? (
                  <div class="py-12 text-center text-[13px] text-foreground-secondary">加载中...</div>
                ) : (
                  <div class="flex min-h-45 items-center justify-center">
                    <EmptyState description="暂无菜单数据" />
                  </div>
                )}
              </div>

              <p class="text-[12px] leading-5 text-foreground-secondary">
                未勾选的菜单不会出现在该角色的侧边栏；按钮项控制页面内的操作入口。
              </p>
            </div>
          ),
          footer: () => (
            <div class="flex justify-end gap-2">
              <Button onClick={() => emit('update:modelValue', false)}>取消</Button>
              <Button type="primary" loading={saving.value} onClick={handleSave}>
                保存
              </Button>
            </div>
          ),
        }}
      </Dialog>
    );
  },
});
