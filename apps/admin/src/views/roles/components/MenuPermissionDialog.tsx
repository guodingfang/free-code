import { defineComponent, ref, watch, nextTick } from 'vue';
import { ElTree, ElButton, ElMessage } from 'element-plus';
import { css } from '@emotion/css';
import type { RoleItem } from '@free-code/types';
import { updateRole } from '@/api/role';
import { MENU_TREE } from '@/constants/menu';
import { Dialog } from '@free-code/ui';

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

    // 角色含 '*'（全量权限）时默认勾选全部节点
    const allIds: string[] = (() => {
      const ids: string[] = [];
      const walk = (nodes: any[]) => {
        nodes.forEach((n) => {
          ids.push(n.id);
          if (n.children) walk(n.children);
        });
      };
      walk(MENU_TREE);
      return ids;
    })();

    watch(
      () => props.modelValue,
      (v) => {
        if (v && props.role && treeRef.value) {
          const codes = props.role.menuCodes;
          nextTick(() => {
            treeRef.value?.setCheckedKeys(codes.includes('*') ? allIds : codes);
          });
        }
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
              <ElTree
                ref={treeRef}
                data={MENU_TREE}
                show-checkbox
                node-key="id"
                default-expand-all
                props={{ label: 'label', children: 'children' }}
              />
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
