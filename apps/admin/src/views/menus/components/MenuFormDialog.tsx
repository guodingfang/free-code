import { defineComponent, reactive, ref, watch, computed } from 'vue';
import type { PropType } from 'vue';
import { ElMessage } from 'element-plus';
import { Button, Dialog, FormList } from '@free-code/ui';
import type { FormSchema } from '@free-code/ui';
import { createMenuApi, updateMenuApi } from '@/api';
import { OFFLINE_ICON_NAMES } from '@/components/ReIcon/src/offlineIcon';
import type { MenuItem } from '@free-code/types';

/**
 * 菜单图标在后端存 `ep/document`（斜杠）：`useRenderIcon` 据此走**本地离线**图标集，
 * 冒号写法则走在线 iconify。IconPicker 统一用标准名 `ep:document`，所以只在这层读写时
 * 做转换，`MenuItem.icon` 的契约不变。
 */
const toPickerIcon = (icon?: string) => (icon || '').replace('/', ':');
const offlineIconNames = new Set(OFFLINE_ICON_NAMES);
/**
 * 只有本地注册过的图标才转回斜杠（离线可渲染）；其余的保持冒号走在线。
 * 全部转斜杠会让 27 个以外的图标在侧边栏渲染不出来 —— 它们不在本地集里。
 */
const toServerIcon = (icon: string) => {
  const name = icon.trim();
  return offlineIconNames.has(name) ? name.replace(':', '/') : name;
};

interface MenuForm {
  parentId: string | null;
  code: string;
  label: string;
  icon: string;
  path: string;
  sort: number;
  visible: boolean;
  [key: string]: any;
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
    const saving = ref(false);
    const form = reactive<MenuForm>(createEmpty());
    const isEdit = ref(false);

    const parentTree = computed(() => {
      return props.parentOptions.filter((menu) => !menu.path && menu.id !== props.menu?.id);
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
            icon: toPickerIcon(props.menu.icon),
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

    const schema = computed<FormSchema>(() => [
      {
        value: 'parentId',
        label: '父级菜单',
        type: 'select',
        props: { clearable: true, placeholder: '无（顶级菜单）' },
        options: parentTree.value.map((menu) => ({ label: menu.label, value: menu.id })),
      },
      {
        value: 'code',
        label: '菜单编码',
        type: 'input',
        required: true,
        props: { placeholder: '如 pages、pages.trash' },
      },
      { value: 'label', label: '显示名称', type: 'input', required: true, props: { placeholder: '如 页面管理' } },
      { value: 'icon', label: '图标', type: 'icon', props: { prefix: 'ep', icons: OFFLINE_ICON_NAMES } },
      { value: 'path', label: '路由路径', type: 'input', props: { placeholder: '如 /admin/pages（分组留空）' } },
      { value: 'sort', label: '排序', type: 'number', props: { min: 0, max: 999 } },
      { value: 'visible', label: '菜单可见', type: 'switch' },
    ]);

    const handleClose = () => emit('update:modelValue', false);

    const handleSave = async () => {
      if (!form.code.trim() || !form.label.trim()) {
        ElMessage.warning('请填写菜单编码和显示名称');
        return;
      }
      saving.value = true;
      try {
        const data = {
          parentId: form.parentId || null,
          code: form.code.trim(),
          label: form.label.trim(),
          icon: toServerIcon(form.icon) || undefined,
          path: form.path.trim() || undefined,
          sort: form.sort,
          visible: form.visible,
        };
        await (isEdit.value && props.menu ? updateMenuApi(props.menu.id, data) : createMenuApi(data));
        ElMessage.success(isEdit.value ? '已更新' : '已创建');
        props.onSaved?.();
        handleClose();
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        saving.value = false;
      }
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
        title={isEdit.value ? '编辑菜单' : '新增菜单'}
        width="560px"
        autoHeight
        contentHeight="60vh"
      >
        {{
          default: () => <FormList schema={schema.value} modelValue={form} labelWidth="90px" />,
          footer: () => (
            <div class="flex justify-end gap-2">
              <Button onClick={handleClose}>取消</Button>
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
