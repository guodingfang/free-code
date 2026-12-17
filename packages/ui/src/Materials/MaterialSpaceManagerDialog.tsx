import { defineComponent, ref, watch } from 'vue';
import type { CSSProperties, PropType } from 'vue';
import { ElMessage } from 'element-plus';
import type { MaterialApi, MaterialSpaceVO } from '@free-code/types';
import { ApiError } from '@free-code/utils';
import Dialog from '../Dialog/Dialog';
import { Button } from '../General/Button';
import { confirmDelete } from '../General/confirm';
import { MaterialSpaceFormDialog } from './MaterialSpaceFormDialog';

const stackStyle: CSSProperties = { display: 'flex', flexDirection: 'column', gap: '10px' };
const headerStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '12px',
};
const rowStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'flex-start',
  justifyContent: 'space-between',
  gap: '12px',
  padding: '10px 12px',
  borderRadius: '6px',
  border: '1px solid var(--border-color-light)',
  background: 'var(--background-color-subtle)',
};
const mainStyle: CSSProperties = { display: 'flex', flexDirection: 'column', gap: '3px', minWidth: 0 };
const titleLineStyle: CSSProperties = { display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' };
const nameStyle: CSSProperties = {
  fontSize: '13px',
  fontWeight: 600,
  lineHeight: '18px',
  color: 'var(--foreground-color-emphasis)',
};
const metaStyle: CSSProperties = {
  fontSize: '11px',
  lineHeight: '16px',
  color: 'var(--foreground-color-secondary)',
  wordBreak: 'break-word',
};
const defaultTagStyle: CSSProperties = {
  padding: '0 6px',
  borderRadius: '999px',
  background: 'var(--background-color-subtle)',
  border: '1px solid var(--border-color-light)',
  fontSize: '10px',
  lineHeight: '16px',
  color: 'var(--foreground-color-secondary)',
};
const actionsStyle: CSSProperties = { display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 };
const noticeStyle: CSSProperties = {
  padding: '16px',
  textAlign: 'center',
  fontSize: '12px',
  color: 'var(--foreground-color-secondary)',
};

/** 空间管理：查看全部空间；新建；所有者或 admin 可改名 / 删除（默认空间不可删） */
export const MaterialSpaceManagerDialog = defineComponent({
  name: 'MaterialSpaceManagerDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    api: { type: Object as PropType<MaterialApi>, required: true },
    currentUserId: { type: String, default: '' },
    isAdmin: { type: Boolean, default: false },
  },
  emits: ['update:modelValue', 'changed'],
  setup(props, { emit }) {
    const spaces = ref<MaterialSpaceVO[]>([]);
    const loading = ref(false);
    const loadError = ref(false);
    const formVisible = ref(false);
    const editing = ref<MaterialSpaceVO | null>(null);

    const canManage = (space: MaterialSpaceVO) =>
      props.isAdmin || (Boolean(props.currentUserId) && space.ownerId === props.currentUserId);

    const loadSpaces = async () => {
      loading.value = true;
      loadError.value = false;
      try {
        spaces.value = await props.api.spaces();
        emit('changed', spaces.value);
      } catch {
        loadError.value = true;
      } finally {
        loading.value = false;
      }
    };

    watch(
      () => props.modelValue,
      (visible) => {
        if (!visible) return;
        formVisible.value = false;
        editing.value = null;
        void loadSpaces();
      },
      { immediate: true },
    );

    const openCreate = () => {
      editing.value = null;
      formVisible.value = true;
    };

    const openEdit = (space: MaterialSpaceVO) => {
      editing.value = space;
      formVisible.value = true;
    };

    const removeSpace = async (space: MaterialSpaceVO) => {
      const confirmed = await confirmDelete(
        `确定删除空间「${space.name}」吗？只有空空间可以删除；空间下还有物料时需先迁移或删除。`,
      );
      if (!confirmed) return;
      try {
        await props.api.deleteSpace(space.id);
      } catch (error) {
        if (error instanceof ApiError && (error.code === 1100 || error.code === 1102)) {
          await loadSpaces();
        }
        return;
      }
      ElMessage.success('已删除空间');
      await loadSpaces();
    };

    const handleSaved = () => {
      editing.value = null;
      void loadSpaces();
    };

    return () => (
      <>
        <Dialog
          modelValue={props.modelValue}
          onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
          title="空间管理"
          width="760px"
          contentHeight="56vh"
          appendToBody
          v-slots={{
            default: () => (
              <div style={stackStyle}>
                <div style={headerStyle}>
                  <span style={metaStyle}>所有登录用户都能看到全部空间；空间改名 / 删除仅所有者或管理员</span>
                  <Button size="small" type="primary" onClick={openCreate}>
                    新建空间
                  </Button>
                </div>
                {loading.value ? (
                  <div style={noticeStyle}>空间加载中…</div>
                ) : loadError.value ? (
                  <div style={noticeStyle}>
                    空间列表加载失败，{' '}
                    <Button size="small" onClick={() => void loadSpaces()}>
                      重试
                    </Button>
                  </div>
                ) : !spaces.value.length ? (
                  <div style={noticeStyle}>暂无空间</div>
                ) : (
                  spaces.value.map((space) => (
                    <div key={space.id} style={rowStyle}>
                      <div style={mainStyle}>
                        <div style={titleLineStyle}>
                          <span style={nameStyle}>{space.name}</span>
                          {space.isDefault ? <span style={defaultTagStyle}>默认</span> : null}
                        </div>
                        <span style={metaStyle}>
                          {space.code} · {space.materialCount} 个物料 · 所有者 {space.ownerName || '—'}
                        </span>
                        {space.description ? <span style={metaStyle}>{space.description}</span> : null}
                      </div>
                      <div style={actionsStyle}>
                        {canManage(space) ? (
                          <Button size="small" link type="primary" onClick={() => openEdit(space)}>
                            编辑
                          </Button>
                        ) : null}
                        {canManage(space) && !space.isDefault ? (
                          <Button size="small" link type="danger" onClick={() => void removeSpace(space)}>
                            删除
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  ))
                )}
              </div>
            ),
          }}
        />
        <MaterialSpaceFormDialog
          v-model={formVisible.value}
          api={props.api}
          space={editing.value}
          onSaved={handleSaved}
          onMissing={() => void loadSpaces()}
        />
      </>
    );
  },
});
