import { defineComponent, reactive, ref, watch, computed } from 'vue';
import type { PropType } from 'vue';
import { ElButton, ElForm, ElFormItem, ElInput, ElInputNumber, ElOption, ElSelect, ElSwitch } from 'element-plus';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import { Dialog } from '@free-code/ui';
import { createMenu, updateMenu } from '@/api/menu';
import { ElMessage } from 'element-plus';
import type { MenuItem } from '@free-code/types';

interface MenuForm {
  parentId: string | null;
  code: string;
  label: string;
  icon: string;
  path: string;
  sort: number;
  visible: boolean;
}

const createEmpty = (parentId: string | null = null): MenuForm => ({
  parentId,
  code: '',
  label: '',
  icon: '',
  path: '',
  sort: 0,
  visible: true,
});

export default defineComponent({
  name: 'MenuFormDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    menu: { type: Object as PropType<MenuItem | null>, default: null },
    parentOptions: { type: Array as PropType<MenuItem[]>, default: () => [] },
    onSaved: { type: Function as PropType<() => void> },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const formRef = ref<any>();
    const saving = ref(false);
    const form = reactive<MenuForm>(createEmpty());
    const isEdit = ref(false);

    const title = computed(() => (isEdit.value ? '编辑菜单' : '新增菜单'));

    const parentTree = computed(() => {
      // 只显示分组节点（没有 path 的是分组）
      return props.parentOptions.filter((m) => !m.path && m.id !== props.menu?.id);
    });

    watch(
      () => props.modelValue,
      (visible) => {
        if (!visible) return;
        if (props.menu) {
          Object.assign(form, {
            parentId: props.menu.parentId,
            code: props.menu.code,
            label: props.menu.label,
            icon: props.menu.icon || '',
            path: props.menu.path || '',
            sort: props.menu.sort,
            visible: props.menu.visible,
          });
          isEdit.value = true;
        } else {
          Object.assign(form, createEmpty());
          isEdit.value = false;
        }
      },
    );

    const handleClose = () => emit('update:modelValue', false);

    const handleSave = async () => {
      try {
        await formRef.value?.validate();
      } catch {
        return;
      }
      saving.value = true;
      try {
        const data = {
          parentId: form.parentId || null,
          code: form.code.trim(),
          label: form.label.trim(),
          icon: form.icon.trim() || undefined,
          path: form.path.trim() || undefined,
          sort: form.sort,
          visible: form.visible,
        };
        const res = isEdit.value && props.menu ? await updateMenu(props.menu.id, data) : await createMenu(data);
        if (res.code !== 0) {
          ElMessage.error(res.message);
          return;
        }
        ElMessage.success(isEdit.value ? '已更新' : '已创建');
        props.onSaved?.();
        handleClose();
      } finally {
        saving.value = false;
      }
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        onUpdate:modelValue={(v: boolean) => emit('update:modelValue', v)}
        title={title.value}
        width="500px"
        align-center
        v-slots={{
          footer: () => (
            <div class={css(cs.flex, cs.jc_fe, cs.gap_x2)}>
              <ElButton onClick={handleClose}>取消</ElButton>
              <ElButton type="primary" loading={saving.value} onClick={handleSave}>
                保存
              </ElButton>
            </div>
          ),
        }}
      >
        <ElForm ref={formRef} model={form} labelWidth="90px">
          <ElFormItem label="父级菜单">
            <ElSelect
              modelValue={form.parentId}
              onUpdate:modelValue={(v: string) => (form.parentId = v || null)}
              clearable
              placeholder="无（顶级菜单）"
              style={{ width: '100%' }}
            >
              {parentTree.value.map((m) => (
                <ElOption key={m.id} value={m.id} label={m.label} />
              ))}
            </ElSelect>
          </ElFormItem>
          <ElFormItem label="菜单编码" prop="code" rules={[{ required: true, message: '请输入菜单编码' }]}>
            <ElInput modelValue={form.code} onUpdate:modelValue={(v: string) => (form.code = v)} placeholder="如 pages、pages.trash" />
          </ElFormItem>
          <ElFormItem label="显示名称" prop="label" rules={[{ required: true, message: '请输入显示名称' }]}>
            <ElInput modelValue={form.label} onUpdate:modelValue={(v: string) => (form.label = v)} placeholder="如 页面管理" />
          </ElFormItem>
          <ElFormItem label="图标">
            <ElInput modelValue={form.icon} onUpdate:modelValue={(v: string) => (form.icon = v)} placeholder="如 ep/document" />
          </ElFormItem>
          <ElFormItem label="路由路径">
            <ElInput modelValue={form.path} onUpdate:modelValue={(v: string) => (form.path = v)} placeholder="如 /admin/pages（分组留空）" />
          </ElFormItem>
          <ElFormItem label="排序">
            <ElInputNumber modelValue={form.sort} onUpdate:modelValue={(v: number) => (form.sort = v ?? 0)} min={0} max={999} />
          </ElFormItem>
          <ElFormItem label="菜单可见">
            <ElSwitch modelValue={form.visible} onUpdate:modelValue={(v: boolean) => (form.visible = v)} />
          </ElFormItem>
        </ElForm>
      </Dialog>
    );
  },
});
