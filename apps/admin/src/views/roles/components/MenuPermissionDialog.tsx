import { defineComponent, ref, watch, nextTick, onMounted } from 'vue';
import { ElTree, ElButton, ElMessage } from 'element-plus';
import { css } from '@emotion/css';
import type { RoleItem, MenuItem } from '@free-code/types';
import { updateRole } from '@/api/role';
import { getMenuList } from '@/api/menu';
import { Dialog } from '@free-code/ui';

/** 将扁平菜单列表转为 ElTree 数据格式 */
function toTreeData(list: MenuItem[]) {
  const map = new Map<string, any>();
  const roots: any[] = [];
  list.forEach((m) => map.set(m.id, { id: m.code, label: m.label, children: [] }));
  list.forEach((m) => {
    const node = map.get(m.id)!;
    if (m.parentId && map.has(m.parentId)) {
      map.get(m.parentId).children.push(node);
    } else {
      roots.push(node);
    }
  });
  // 过滤空 children
  const clean = (nodes: any[]): any[] =>
    nodes.map((n) => (n.children.length ? { ...n, children: clean(n.children) } : { id: n.id, label: n.label }));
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
        const res = await getMenuList();
        if (res.code === 0 && res.data) {
          treeData.value = toTreeData(res.data);
        }
      } finally {
        loading.value = false;
      }
    };

    // 收集所有节点 ID
    const allIds: string[] = [];
    const collectIds = (nodes: any[]) => {
      nodes.forEach((n) => {
        allIds.push(n.id);
        if (n.children) collectIds(n.children);
      });
    };

    onMounted(loadMenus);

    watch(
      () => props.modelValue,
      async (v) => {
        if (!v || !props.role) return;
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
        const res = await updateRole(props.role.id, { menuCodes: checked });
        if (res.code !== 0) {
          ElMessage.error(res.message);
          return;
        }
        ElMessage.success('权限已保存');
        emit('saved');
        emit('update:modelValue', false);
      } finally {
        saving.value = false;
      }
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        title={`菜单权限 · ${props.role?.name || ''}`}
        width="420px"
        onUpdate:modelValue={(v: boolean) => emit('update:modelValue', v)}
      >
        {{
          default: () => (
            <div class={css({ maxHeight: '420px', overflow: 'auto' })}>
              {treeData.value.length > 0 ? (
                <ElTree
                  ref={treeRef}
                  data={treeData.value}
                  show-checkbox
                  node-key="id"
                  default-expand-all
                  props={{ label: 'label', children: 'children' }}
                />
              ) : (
                <div class={css({ textAlign: 'center', padding: '20px', color: '#909399' })}>
                  {loading.value ? '加载中...' : '暂无菜单数据'}
                </div>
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
