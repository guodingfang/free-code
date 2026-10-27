import { computed, ref, watch } from 'vue';
import type { FlowNode } from '../../../types';
import { FLOW_COLORS } from '../../../utils/flowColors';
import { NODE_TYPE_ICONS, NODE_TYPE_LABELS } from '../constants';

interface NodeConfigOptions {
  node: () => FlowNode | null;
  onUpdate: (config: Record<string, any>) => void;
}

/** 节点属性面板：本地配置草稿（随选中节点重置）+ 面板头信息 */
export const useNodeConfig = (options: NodeConfigOptions) => {
  const localConfig = ref<Record<string, any>>({});

  watch(
    () => options.node()?.id,
    () => {
      const node = options.node();
      localConfig.value = node?.data?.config ? { ...node.data.config } : {};
    },
    { immediate: true },
  );

  const updateField = (key: string, value: any) => {
    localConfig.value[key] = value;
    options.onUpdate({ ...localConfig.value });
  };

  const shell = computed(() => {
    const data: any = options.node()?.data;
    const nodeType: string = data?.nodeType || '';
    const icon = typeof data?.icon === 'string' && data.icon ? data.icon : NODE_TYPE_ICONS[nodeType] || 'lucide:circle';
    return {
      title: String(data?.label ?? '节点属性'),
      icon,
      accent: (typeof data?.accent === 'string' && data.accent) || FLOW_COLORS.primary,
      typeLabel: NODE_TYPE_LABELS[nodeType] || '',
    };
  });

  return { localConfig, updateField, shell };
};
