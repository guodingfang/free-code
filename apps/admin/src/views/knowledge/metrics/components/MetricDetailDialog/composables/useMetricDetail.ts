import { computed, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import type { ModuleItem } from '@free-code/types';
import { copyText } from '@free-code/ui';
import {
  deleteLinkApi,
  getLinksApi,
  getMetricDetailApi,
  type LinkItem,
  type MetricDetail,
  type MetricItem,
} from '@/api';
import { confirmAction } from '@/utils/confirm';
import { SECTION_META, type MetricSectionKey } from '../constants';

interface UseMetricDetailOptions {
  visible: () => boolean;
  metricId: () => string;
  /** 外部编辑保存后 +1，让仍打开的详情重新取数 */
  refreshKey: () => number;
  modules: () => ModuleItem[];
  onChanged: () => void;
  onEdit: (metric: MetricItem) => void;
}

/** 指标详情的数据与动作：面板只按分区渲染，请求、失效判定与复制都在这里 */
export function useMetricDetail(options: UseMetricDetailOptions) {
  const loading = ref(false);
  const detail = ref<MetricDetail | null>(null);
  const links = ref<LinkItem[]>([]);
  const linksLoading = ref(false);
  const bindVisible = ref(false);
  const activeSection = ref<MetricSectionKey>('overview');

  const title = computed(() => detail.value?.name || '指标详情');
  const dataSourceLinks = computed(() => links.value.filter((link) => link.targetType === 'dataSource'));
  const documentLinks = computed(() => links.value.filter((link) => link.targetType === 'document'));
  const staleLinks = computed(() => links.value.filter((link) => link.stale));
  const fieldMappingCount = computed(() =>
    dataSourceLinks.value.reduce((total, link) => total + (link.fieldMappings?.length ?? 0), 0),
  );
  const isRemote = computed(() => detail.value?.calcMode === 'remote');
  const formulaLabel = computed(() =>
    detail.value?.calcMode === 'metric_service' ? '指标服务引用' : '公式 / 取值引用',
  );
  const sections = computed(() =>
    SECTION_META.map((section) => ({
      ...section,
      count:
        section.key === 'datasources'
          ? dataSourceLinks.value.length
          : section.key === 'documents'
            ? documentLinks.value.length
            : undefined,
    })),
  );

  const moduleName = (id?: string | null) =>
    id ? options.modules().find((module) => module.id === id)?.name || id : '全局';

  const loadLinks = async () => {
    if (!options.metricId()) return;
    linksLoading.value = true;
    try {
      links.value = await getLinksApi({ sourceType: 'metric', sourceId: options.metricId() });
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    } finally {
      linksLoading.value = false;
    }
  };

  const load = async () => {
    if (!options.metricId()) return;
    loading.value = true;
    try {
      detail.value = await getMetricDetailApi(options.metricId());
      await loadLinks();
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    } finally {
      loading.value = false;
    }
  };

  let visibleBefore = false;
  let loadedMetricId = '';
  watch(
    () => [options.visible(), options.metricId(), options.refreshKey()] as const,
    ([visible]) => {
      const reopened = visible && !visibleBefore;
      visibleBefore = visible;
      if (!visible || !options.metricId()) return;
      // refreshKey 只静默重取：重置分区会让表单一保存就把详情弹回概览
      if (reopened || loadedMetricId !== options.metricId()) {
        activeSection.value = 'overview';
        detail.value = null;
        links.value = [];
      }
      loadedMetricId = options.metricId();
      load();
    },
  );

  const copyValue = async (value: string | null | undefined, label = '内容') => {
    if (!value) return;
    const copied = await copyText(value);
    if (copied) ElMessage.success(`${label}已复制`);
    else ElMessage.warning('复制失败，请手动选择');
  };

  const handleUnbind = async (link: LinkItem) => {
    const confirmed = await confirmAction(`确定解除与「${link.targetName || link.targetId}」的关联吗？`, {
      title: '解除关联',
      confirmText: '解除',
    });
    if (!confirmed) return;
    try {
      await deleteLinkApi(link.id);
      ElMessage.success('已解除');
      loadLinks();
      options.onChanged();
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    }
  };

  const handleBound = () => {
    loadLinks();
    options.onChanged();
  };

  const openEdit = () => {
    if (!detail.value) return;
    options.onEdit(detail.value as MetricItem);
  };

  return {
    loading,
    detail,
    links,
    linksLoading,
    bindVisible,
    activeSection,
    title,
    dataSourceLinks,
    documentLinks,
    staleLinks,
    fieldMappingCount,
    isRemote,
    formulaLabel,
    sections,
    moduleName,
    load,
    loadLinks,
    copyValue,
    handleUnbind,
    handleBound,
    openEdit,
  };
}

export type MetricDetailState = ReturnType<typeof useMetricDetail>;
