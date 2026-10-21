import { defineComponent, ref, watch, nextTick, onMounted } from 'vue';
import { ElTree, ElButton, ElEmpty, ElMessage } from 'element-plus';
import { css } from '@emotion/css';
import type { RoleItem, MenuItem } from '@free-code/types';
import { getMenuListApi, updateRoleApi } from '@/api';
import { Dialog } from '@free-code/ui';

const treeWrapClass = css({ minHeight: '180px' });

const loadingClass = css({
  padding: '48px 0',
  textAlign: 'center',
  fontSize: '13px',
  color: 'var(--el-text-color-secondary)',
});

/** 将扁平菜单列表转为 ElTree 数据格式 */
function toTreeData(list: MenuItem[]) {
  const map = new Map<string, any>();
  const roots: any[] = [];
  list.forEach((menu) => map.set(menu.id, { id: menu.code, label: menu.label, children: [] }));
  list.forEach((menu) => {
    const node = map.get(menu.id)!;
    if (menu.parentId && map.has(menu.parentId)) {
      map.get(menu.parentId).children.push(node);
    } else {
      roots.push(node);
    }
  });
  // 过滤空 children
  const clean = (nodes: any[]): any[] =>
    nodes.map((node) =>
      node.children.length ? { ...node, children: clean(node.children) } : { id: node.id, label: node.label },
    );
  return clean(roots);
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
    const treeData = ref<any[]>([]);
    const loading = ref(false);

    // 从 API 加载菜单树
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
    const collectIds = (nodes: any[]) => {
      nodes.forEach((node) => {
        allIds.push(node.id);
        if (node.children) collectIds(node.children);
      });
    };

    onMounted(loadMenus);

    watch(
      () => props.modelValue,
      async (visible) => {
        if (!visible || !props.role) return;
        // 确保菜单已加载
        if (treeData.value.length === 0) await loadMenus();
        // 收集所有 ID（延迟计算，因为 treeData 可能刚加载）
        allIds.length = 0;
        collectIds(treeData.value);
        nextTick(() => {
          const codes = props.role!.menuCodes;
          treeRef.value?.setCheckedKeys(codes.includes('*') ? allIds : codes);
        });
      },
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
        width="460px"
        autoHeight
        contentHeight="60vh"
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
      >
        {{
          default: () => (
            <div class={treeWrapClass}>
              {treeData.value.length > 0 ? (
                <ElTree
                  ref={treeRef}
                  data={treeData.value}
                  show-checkbox
                  node-key="id"
                  default-expand-all
                  props={{ label: 'label', children: 'children' }}
                />
              ) : loading.value ? (
                <div class={loadingClass}>加载中...</div>
              ) : (
                <ElEmpty description="暂无菜单数据" imageSize={80} />
              )}
            </div>
          ),
          footer: () => (
            <div>
              <ElButton onClick={() => emit('update:modelValue', false)}>取消</ElButton>
              <ElButton type="primary" loading={saving.value} onClick={handleSave}>
                保存
              </ElButton>
            </div>
          ),
        }}
      </Dialog>
    );
  },
});
