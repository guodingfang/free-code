import { defineComponent, reactive, ref, watch, computed } from 'vue';
import type { PropType } from 'vue';
import { ElMessage } from 'element-plus';
import { Button, Dialog, FormList } from '@free-code/ui';
import type { FormSchema } from '@free-code/ui';
import { createMenuApi, updateMenuApi } from '@/api';
import { MENU_ICON_NAMES, canonicalMenuIconName } from '@/components/ReIcon/src/menuIcons';
import type { MenuItem, MenuType } from '@free-code/types';

/**
 * 表单里统一用「侧边栏实际渲染的名字」：历史 `ep/document`、裸 `File` 先收敛到 lucide，
 * 否则选择器预览的是 EP 字形、侧边栏渲染的是 lucide 别名，所见非所得。
 * 收敛不了的自定义图标（IF-、私有集）保持冒号写法交给 iconify。
 */
const toPickerIcon = (icon?: string) => canonicalMenuIconName(icon) ?? (icon || '').replace('/', ':');
/** 存库前再收敛一次：手填的 EP 名字也会落成实际渲染的 lucide 名，其余保留冒号写法走在线 iconify */
const toServerIcon = (icon: string) => canonicalMenuIconName(icon) ?? icon.trim().replace('/', ':');

interface MenuForm {
  type: MenuType;
  parentId: string | null;
  label: string;
  code: string;
  path: string;
  icon: string;
  visible: boolean;
  [key: string]: any;
}

const createEmpty = (parentId: string | null = null, type: MenuType = 'menu'): MenuForm => ({
  type,
  parentId,
  label: '',
  code: '',
  path: '',
  icon: '',
  visible: true,
});

export default defineComponent({
  name: 'MenuFormDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    menu: { type: Object as PropType<MenuItem | null>, default: null },
    /** 新增下级时带进来的父级 id */
    parentId: { type: String as PropType<string | null>, default: null },
    parentOptions: { type: Array as PropType<MenuItem[]>, default: () => [] },
    onSaved: { type: Function as PropType<() => void> },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const saving = ref(false);
    const form = reactive<MenuForm>(createEmpty());
    const isEdit = ref(false);

    /** 树序（同级按 sort）+ 缩进，供上级菜单下拉展示 */
    const orderedMenus = computed(() => {
      const childrenByParent = new Map<string, MenuItem[]>();
      for (const item of props.parentOptions) {
        const key = item.parentId ?? '';
        const siblings = childrenByParent.get(key) ?? [];
        siblings.push(item);
        childrenByParent.set(key, siblings);
      }
      for (const siblings of childrenByParent.values()) {
        siblings.sort((left, right) => left.sort - right.sort);
      }
      const ordered: Array<{ item: MenuItem; depth: number }> = [];
      const visited = new Set<string>();
      const walk = (parentKey: string, depth: number) => {
        for (const item of childrenByParent.get(parentKey) ?? []) {
          if (visited.has(item.id)) continue;
          visited.add(item.id);
          ordered.push({ item, depth });
          walk(item.id, depth + 1);
        }
      };
      walk('', 0);
      return ordered;
    });

    /** 上级候选：排除自身与全部后代（否则会成环），按钮不作为父级 */
    const parentOptions = computed(() => {
      const excluded = new Set<string>();
      if (props.menu) {
        excluded.add(props.menu.id);
        const childrenByParent = new Map<string, MenuItem[]>();
        for (const item of props.parentOptions) {
          const key = item.parentId ?? '';
          const children = childrenByParent.get(key) ?? [];
          children.push(item);
          childrenByParent.set(key, children);
        }
        const collectDescendants = (id: string) => {
          for (const child of childrenByParent.get(id) ?? []) {
            if (excluded.has(child.id)) continue;
            excluded.add(child.id);
            collectDescendants(child.id);
          }
        };
        collectDescendants(props.menu.id);
      }
      return orderedMenus.value
        .filter(({ item }) => item.type !== 'button' && !excluded.has(item.id))
        .map(({ item, depth }) => ({ label: `${'　'.repeat(depth)}${item.label}`, value: item.id }));
    });

    const nextSort = (parentId: string | null) => {
      const siblings = props.parentOptions.filter((item) => (item.parentId ?? null) === parentId);
      return siblings.reduce((max, item) => Math.max(max, item.sort), 0) + 1;
    };

    watch(
      () => props.modelValue,
      (visible) => {
        if (!visible) return;
        if (props.menu) {
          Object.assign(form, {
            type: props.menu.type,
            parentId: props.menu.parentId,
            label: props.menu.label,
            code: props.menu.code,
            path: props.menu.path || '',
            icon: toPickerIcon(props.menu.icon),
            visible: props.menu.visible,
          });
          isEdit.value = true;
        } else {
          // 挂在菜单下面的下级默认是按钮权限点，挂在目录下的默认是菜单
          const parent = props.parentId ? props.parentOptions.find((item) => item.id === props.parentId) : null;
          const type: MenuType = parent?.type === 'menu' ? 'button' : 'menu';
          Object.assign(form, createEmpty(props.parentId, type));
          isEdit.value = false;
        }
      },
    );

    const schema = computed<FormSchema>(() => {
      const items: FormSchema = [
        {
          value: 'type',
          label: '菜单类型',
          type: 'radio',
          options: [
            { label: '目录', value: 'catalog' },
            { label: '菜单', value: 'menu' },
            { label: '按钮', value: 'button' },
          ],
          change: (value: MenuType) => {
            // 按钮只是权限点，不挂路由也不显示图标
            if (value === 'button') {
              form.path = '';
              form.icon = '';
            }
          },
        },
        {
          value: 'parentId',
          label: '上级菜单',
          type: 'select',
          props: { clearable: true, placeholder: '无（顶级菜单）' },
          options: parentOptions.value,
        },
        { value: 'label', label: '菜单名称', type: 'input', required: true, props: { placeholder: '如 页面管理' } },
        {
          value: 'code',
          label: '权限标识',
          type: 'input',
          required: true,
          props: { placeholder: '如 pages、pages.trash' },
        },
      ];
      if (form.type !== 'button') {
        items.push({
          value: 'path',
          label: '路由地址',
          type: 'input',
          required: form.type === 'menu',
          props: { placeholder: form.type === 'catalog' ? '分组路径，可留空' : '如 /admin/pages' },
        });
        items.push({
          value: 'icon',
          label: '图标',
          type: 'icon',
          // 只给本地 lucide 表：这些名字侧边栏用打包进来的组件渲染，选什么就渲染什么，且不依赖联网
          props: {
            prefix: 'lucide',
            icons: MENU_ICON_NAMES,
            autoFetch: false,
            placeholder: '选择或输入图标名，如 lucide:file-text',
          },
        });
      }
      items.push({ value: 'visible', label: '显示状态', type: 'switch' });
      return items;
    });

    const handleClose = () => emit('update:modelValue', false);

    const handleSave = async () => {
      if (!form.code.trim() || !form.label.trim()) {
        ElMessage.warning('请填写权限标识和菜单名称');
        return;
      }
      if (form.type === 'menu' && !form.path.trim()) {
        ElMessage.warning('菜单类型需要填写路由地址');
        return;
      }
      saving.value = true;
      try {
        const isButton = form.type === 'button';
        const base = {
          type: form.type,
          parentId: form.parentId || null,
          code: form.code.trim(),
          label: form.label.trim(),
          visible: form.visible,
        };
        const path = isButton ? '' : form.path.trim();
        const icon = isButton ? '' : toServerIcon(form.icon);
        if (isEdit.value && props.menu) {
          // 编辑走局部更新：空串用于清空路由 / 图标，排序保持原值不动
          await updateMenuApi(props.menu.id, { ...base, path, icon });
        } else {
          await createMenuApi({
            ...base,
            path: path || undefined,
            icon: icon || undefined,
            sort: nextSort(base.parentId),
          });
        }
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
