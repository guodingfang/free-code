import { computed, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import { copyText } from '@free-code/ui';
import { getKnowledgeComponentDetailApi, type ComponentCapabilityDetail } from '@/api';
import { countOf, SECTION_META, type ComponentSectionKey, type PropRow } from '../constants';

interface UseComponentDetailOptions {
  visible: () => boolean;
  componentType: () => string;
}

/** 组件契约详情的数据与分区计数；面板只负责渲染各自分区 */
export function useComponentDetail(options: UseComponentDetailOptions) {
  const loading = ref(false);
  const detail = ref<ComponentCapabilityDetail | null>(null);
  const activeSection = ref<ComponentSectionKey>('overview');
  const propKeyword = ref('');
  const bindingOnly = ref(false);

  const title = computed(() => detail.value?.name || detail.value?.type || '组件能力详情');
  const propRows = computed<PropRow[]>(() => {
    const schema = detail.value?.propsSchema;
    if (!schema) return [];
    return Object.entries(schema).map(([key, descriptor]) => ({
      ...descriptor,
      key,
      pathLabel: Array.isArray(descriptor.path) && descriptor.path.length ? descriptor.path.join('.') : key,
    }));
  });
  const filteredPropRows = computed(() => {
    const keyword = propKeyword.value.trim().toLowerCase();
    return propRows.value.filter((row) => {
      if (bindingOnly.value && !row.binding) return false;
      if (!keyword) return true;
      return [row.pathLabel, row.control, row.group, row.label].some(
        (field) => typeof field === 'string' && field.toLowerCase().includes(keyword),
      );
    });
  });
  const sections = computed(() =>
    SECTION_META.map((section) => ({
      ...section,
      count:
        section.key === 'props'
          ? propRows.value.length
          : section.key === 'events'
            ? countOf(detail.value?.eventsSchema)
            : section.key === 'slots'
              ? countOf(detail.value?.slotsSchema)
              : section.key === 'binding'
                ? countOf(detail.value?.bindingSchema)
                : section.key === 'style'
                  ? countOf(detail.value?.styleDefaults)
                  : section.key === 'examples'
                    ? countOf(detail.value?.examples)
                    : undefined,
    })),
  );

  const load = async () => {
    if (!options.componentType()) return;
    loading.value = true;
    try {
      detail.value = await getKnowledgeComponentDetailApi(options.componentType());
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    } finally {
      loading.value = false;
    }
  };

  watch(
    () => [options.visible(), options.componentType()] as const,
    ([visible]) => {
      if (!visible || !options.componentType()) return;
      activeSection.value = 'overview';
      propKeyword.value = '';
      bindingOnly.value = false;
      detail.value = null;
      load();
    },
  );

  const copyType = async () => {
    if (!detail.value?.type) return;
    const copied = await copyText(detail.value.type);
    if (copied) ElMessage.success('组件类型已复制');
    else ElMessage.warning('复制失败，请手动选择');
  };

  return {
    loading,
    detail,
    activeSection,
    propKeyword,
    bindingOnly,
    title,
    propRows,
    filteredPropRows,
    sections,
    load,
    copyType,
  };
}

export type ComponentDetailState = ReturnType<typeof useComponentDetail>;
