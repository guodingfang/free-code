import { computed, ref, watch, type ComputedRef, type Ref } from 'vue';
import { refDebounced } from '@vueuse/core';
import { isIconifyName } from '@free-code/icons';
import { fetchIconsData } from '../iconCollections';

export interface IconPickerOptions {
  modelValue: () => string;
  prefix: () => string;
  icons: () => string[];
  autoFetch: () => boolean;
  pageSize: () => number;
}

export type IconPickerEmit = {
  (event: 'update:modelValue', value: string): void;
  (event: 'change', value: string): void;
};

export interface IconPickerApi {
  visible: Ref<boolean>;
  keyword: Ref<string>;
  loading: Ref<boolean>;
  currentPage: Ref<number>;
  selectedName: ComputedRef<string>;
  hasPreview: ComputedRef<boolean>;
  filtered: ComputedRef<string[]>;
  pagedIcons: ComputedRef<string[]>;
  setValue: (value: string) => void;
  choose: (icon: string) => void;
}

/**
 * 图标候选与弹层状态：按 prefix 拉取 iconify 集合（缓存 / 在途去重见 iconCollections），
 * 与宿主传入的本地兜底清单合并后做关键字过滤与分页。
 */
export function useIconPicker(options: IconPickerOptions, emit: IconPickerEmit): IconPickerApi {
  const visible = ref(false);
  const keyword = ref('');
  /** 300ms 防抖：集合可能有上千个图标，逐字符重算过滤没必要 */
  const keywordDebounced = refDebounced(keyword, 300);
  const remoteIcons = ref<string[]>([]);
  const loading = ref(false);
  const currentPage = ref(1);

  /** 兼容后端常见的 `ep/document` 写法，只用于预览与高亮比对，不改写 modelValue */
  const normalize = (icon: string) => (icon || '').trim().replace('/', ':');
  const selectedName = computed(() => normalize(options.modelValue()));
  /** 冒号两侧都要有名字才渲染预览：打字过程中的 `ep:` 不该去请求一个空图标 */
  const hasPreview = computed(
    () => isIconifyName(selectedName.value) && /^[^:]+:[^:]+$/.test(selectedName.value),
  );

  const candidates = computed(() => Array.from(new Set([...options.icons(), ...remoteIcons.value])));
  const filtered = computed(() => {
    const query = keywordDebounced.value.trim().toLowerCase();
    if (!query) return candidates.value;
    return candidates.value.filter((name) => name.toLowerCase().includes(query));
  });
  const pagedIcons = computed(() => {
    const start = (currentPage.value - 1) * options.pageSize();
    return filtered.value.slice(start, start + options.pageSize());
  });

  const load = async (prefix: string) => {
    if (!options.autoFetch() || !prefix) {
      remoteIcons.value = [];
      return;
    }
    loading.value = true;
    remoteIcons.value = await fetchIconsData(prefix);
    loading.value = false;
  };

  watch(
    options.prefix,
    (prefix) => {
      currentPage.value = 1;
      void load(prefix);
    },
    { immediate: true },
  );
  watch(keywordDebounced, () => {
    currentPage.value = 1;
  });

  const setValue = (value: string) => emit('update:modelValue', value);
  const choose = (icon: string) => {
    emit('update:modelValue', icon);
    emit('change', icon);
    visible.value = false;
  };

  return {
    visible,
    keyword,
    loading,
    currentPage,
    selectedName,
    hasPreview,
    filtered,
    pagedIcons,
    setValue,
    choose,
  };
}
