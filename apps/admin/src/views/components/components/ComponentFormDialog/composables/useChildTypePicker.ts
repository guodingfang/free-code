import { computed, onMounted, ref } from 'vue';
import { componentCatalog } from '@free-code/components/core';
import { NO_CHILD_COMPONENT_TYPE } from '@free-code/types';
import { getComponentListApi } from '@/api';
import { EXTRA_CHILD_TYPE_LABELS } from '../../../utils';
import type { ChildTypeGroup } from '../constants';
import { CHILD_TYPE_CATEGORIES } from '../constants';

interface UseChildTypePickerOptions {
  selectedTypes: () => string[];
  setSelectedTypes: (types: string[]) => void;
  /** 已保存的子组件类型：取消勾选后候选仍留在列表里，可以再点回来 */
  savedTypes: () => string[];
}

/** 子组件类型选择：候选分组、搜索、全选与「禁止子组件」互斥规则 */
export function useChildTypePicker(options: UseChildTypePickerOptions) {
  const keyword = ref('');
  /** 已发布的组合 / 业务组件：编辑器按 code 拖入，这里也按 code 作为候选 */
  const assetChildTypeGroups = ref<ChildTypeGroup[]>([]);

  const childTypeGroups = computed<ChildTypeGroup[]>(() => {
    const groups: ChildTypeGroup[] = [
      ...componentCatalog.map((group) => ({
        key: group.key,
        title: group.title,
        category: 'system' as const,
        items: group.items.filter((item) => !item.disabled).map((item) => ({ type: item.type, name: item.name })),
      })),
      ...assetChildTypeGroups.value,
      {
        key: 'restriction',
        title: '特殊限制',
        category: 'restriction',
        items: [{ type: NO_CHILD_COMPONENT_TYPE, name: '禁止子组件' }],
      },
    ];
    const known = new Set(groups.flatMap((group) => group.items.map((item) => item.type)));
    const extras = options
      .savedTypes()
      .filter((type) => !known.has(type))
      .map((type) => ({ type, name: EXTRA_CHILD_TYPE_LABELS[type] ?? type }));
    if (extras.length) groups.push({ key: 'extra', title: '其他', category: 'extra', items: extras });
    return groups.filter((group) => group.items.length > 0);
  });

  const visibleChildTypeGroups = computed<ChildTypeGroup[]>(() => {
    const search = keyword.value.trim().toLowerCase();
    if (!search) return childTypeGroups.value;
    return childTypeGroups.value
      .map((group) => ({
        ...group,
        items: group.items.filter(
          (item) => item.name.toLowerCase().includes(search) || item.type.toLowerCase().includes(search),
        ),
      }))
      .filter((group) => group.items.length > 0);
  });

  /** 渲染用：大类 → 组 → 选项，末级为空的大类整个隐藏 */
  const categoryGroups = computed(() =>
    CHILD_TYPE_CATEGORIES.map((category) => {
      const groups = visibleChildTypeGroups.value.filter((group) => group.category === category.key);
      const itemCount = groups.reduce((sum, group) => sum + group.items.length, 0);
      const selectedCount = groups.reduce(
        (sum, group) => sum + group.items.filter((item) => options.selectedTypes().includes(item.type)).length,
        0,
      );
      return { ...category, groups, itemCount, selectedCount };
    }).filter((category) => category.groups.length > 0),
  );

  const labelMap = computed(() => {
    const labels = new Map<string, string>();
    for (const group of childTypeGroups.value) {
      for (const item of group.items) labels.set(item.type, item.name);
    }
    return labels;
  });

  const selectedCount = computed(
    () => options.selectedTypes().filter((type) => type !== NO_CHILD_COMPONENT_TYPE).length,
  );
  const forbidsChildren = computed(() => options.selectedTypes().includes(NO_CHILD_COMPONENT_TYPE));
  const visibleGroupCount = computed(() => visibleChildTypeGroups.value.length);

  /** 哨兵「禁止子组件」与具体类型互斥：选它清空其它，选其它则先摘掉哨兵 */
  const toggle = (type: string) => {
    const current = options.selectedTypes();
    if (type === NO_CHILD_COMPONENT_TYPE) {
      options.setSelectedTypes(current.includes(type) ? [] : [type]);
      return;
    }
    const selected = current.filter((item) => item !== NO_CHILD_COMPONENT_TYPE);
    options.setSelectedTypes(selected.includes(type) ? selected.filter((item) => item !== type) : [...selected, type]);
  };

  /** 只作用于当前搜索结果，方便先筛再全选；哨兵不参与全选 */
  const selectVisible = () => {
    const selected = new Set(options.selectedTypes().filter((type) => type !== NO_CHILD_COMPONENT_TYPE));
    for (const group of visibleChildTypeGroups.value) {
      for (const item of group.items) {
        if (item.type !== NO_CHILD_COMPONENT_TYPE) selected.add(item.type);
      }
    }
    options.setSelectedTypes([...selected]);
  };

  const clear = () => options.setSelectedTypes([]);

  onMounted(async () => {
    try {
      const [compositeResult, businessResult] = await Promise.all([
        getComponentListApi({ page: 1, pageSize: 200, type: 'composite' }),
        getComponentListApi({ page: 1, pageSize: 200, type: 'business' }),
      ]);
      const groups: ChildTypeGroup[] = [];
      if (compositeResult.list.length) {
        groups.push({
          key: 'composite-assets',
          title: '组合组件',
          category: 'composite',
          items: compositeResult.list.map((item) => ({ type: item.code, name: item.name })),
        });
      }
      if (businessResult.list.length) {
        groups.push({
          key: 'business-assets',
          title: '业务组件',
          category: 'business',
          items: businessResult.list.map((item) => ({ type: item.code, name: item.name })),
        });
      }
      assetChildTypeGroups.value = groups;
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    }
  });

  return {
    keyword,
    categoryGroups,
    labelMap,
    selectedCount,
    forbidsChildren,
    visibleGroupCount,
    toggle,
    selectVisible,
    clear,
  };
}
