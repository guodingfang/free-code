import { reactive, ref } from 'vue';
import type { MaterialSpaceVO, MaterialTagVO, MaterialType, MaterialVO } from '@free-code/types';
import { getMaterialListApi, materialApi } from '@/api';

export function useMaterialLibrary() {
  const list = ref<MaterialVO[]>([]);
  const loading = ref(false);
  const loadError = ref(false);
  const keyword = ref('');
  const type = ref<'' | MaterialType>('');
  const spaces = ref<MaterialSpaceVO[]>([]);
  const spaceId = ref('');
  const tags = ref<MaterialTagVO[]>([]);
  const selectedTags = ref<string[]>([]);
  const pagination = reactive({ page: 1, total: 0, pageSize: 24 });
  let requestSequence = 0;
  let tagRequestSequence = 0;

  const load = async () => {
    const sequence = ++requestSequence;
    loading.value = true;
    loadError.value = false;
    try {
      const result = await getMaterialListApi({
        page: pagination.page,
        pageSize: pagination.pageSize,
        keyword: keyword.value.trim() || undefined,
        type: type.value || undefined,
        spaceId: spaceId.value || undefined,
        tags: selectedTags.value.length ? [...selectedTags.value] : undefined,
      });
      if (sequence !== requestSequence) return;
      list.value = result.list;
      pagination.total = result.total;
    } catch {
      if (sequence !== requestSequence) return;
      loadError.value = true;
    } finally {
      if (sequence === requestSequence) loading.value = false;
    }
  };

  const search = () => {
    pagination.page = 1;
    return load();
  };

  const changePage = (page: number, pageSize: number) => {
    pagination.page = page;
    pagination.pageSize = pageSize;
    return load();
  };

  const selectType = (nextType: '' | MaterialType) => {
    type.value = nextType;
    return search();
  };

  const loadSpaces = async () => {
    try {
      spaces.value = await materialApi.spaces();
    } catch {
      spaces.value = [];
    }
    if (!spaces.value.some((space) => space.id === spaceId.value)) {
      // 默认空间为空时回落到有物料的空间，否则打开选择器就是空列表
      const preferred = spaces.value.find((space) => space.isDefault);
      const withMaterials = spaces.value.find((space) => (space.materialCount || 0) > 0);
      const target = preferred && (preferred.materialCount || 0) > 0 ? preferred : withMaterials || preferred;
      spaceId.value = target?.id || spaces.value[0]?.id || '';
    }
  };

  const loadTags = async () => {
    const sequence = ++tagRequestSequence;
    try {
      const loaded = await materialApi.tags(spaceId.value || undefined);
      if (sequence !== tagRequestSequence) return;
      tags.value = loaded;
    } catch {
      if (sequence !== tagRequestSequence) return;
      tags.value = [];
    }
    const available = new Set(tags.value.map((item) => item.tag));
    selectedTags.value = selectedTags.value.filter((tag) => available.has(tag));
  };

  const initialize = async () => {
    await loadSpaces();
    await loadTags();
    return load();
  };

  const selectSpace = async (nextSpaceId: string) => {
    spaceId.value = nextSpaceId;
    selectedTags.value = [];
    pagination.page = 1;
    await loadTags();
    return load();
  };

  const toggleTag = (tag: string) => {
    selectedTags.value = selectedTags.value.includes(tag)
      ? selectedTags.value.filter((item) => item !== tag)
      : [...selectedTags.value, tag];
    return search();
  };

  return {
    list,
    loading,
    loadError,
    keyword,
    type,
    spaces,
    spaceId,
    tags,
    selectedTags,
    pagination,
    load,
    search,
    changePage,
    selectType,
    loadSpaces,
    loadTags,
    initialize,
    selectSpace,
    toggleTag,
  };
}
