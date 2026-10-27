import { computed, ref, watch, type ComputedRef, type Ref } from 'vue';
import { DataLine, Document, Download, Setting, SetUp, Upload } from '@element-plus/icons-vue';
import type { ApiSourceType } from '@free-code/types';
import type { ApiPanelSection } from '../types';
import { sourceTypeContentHint } from '../utils';

export interface ApiNavigationOptions {
  readonly: () => boolean;
  editableContract: () => boolean;
  initialTab: () => string;
  isEdit: () => boolean;
  sourceType: () => ApiSourceType;
  resultData: () => string;
  interceptorRuleCount: ComputedRef<number>;
  contractFieldCount: ComputedRef<number>;
}

export interface ApiNavigationApi {
  activeTab: Ref<string>;
  panelScrollRef: Ref<{ setScrollTop: (top: number) => void } | undefined>;
  sections: ComputedRef<ApiPanelSection[]>;
  activeSection: ComputedRef<ApiPanelSection>;
  canEditContract: ComputedRef<boolean>;
  viewOnly: ComputedRef<boolean>;
  contractReadonly: ComputedRef<boolean>;
  title: ComputedRef<string>;
  setActiveTab: (key: string) => void;
  /** 打开时回到 initialTab */
  resetTab: () => void;
  /** 当前分区在该类型下不存在时换到默认分区 */
  ensureTab: () => void;
}

/** 左侧分区导航、标题与只读语义（分开装的是「谁能编辑契约」这条判断） */
export function useApiNavigation(options: ApiNavigationOptions): ApiNavigationApi {
  const activeTab = ref(options.initialTab() || 'request');
  const panelScrollRef = ref<{ setScrollTop: (top: number) => void }>();

  /** 契约可编辑：仅 api 类型放开（static/expression/database 无契约概念，reference 仍是纯查看） */
  const canEditContract = computed(() => options.editableContract() && options.sourceType() === 'api');
  /** 整窗纯查看（契约也锁）才叫「查看」；reference 放开契约编辑时走编辑语义（显示保存） */
  const viewOnly = computed(() => options.readonly() && !canEditContract.value);
  const contractReadonly = computed(() => options.readonly() && !canEditContract.value);

  const title = computed(() => {
    if (viewOnly.value) return '查看数据源';
    return options.isEdit() ? '编辑数据源' : '新增数据源';
  });

  const extraHint = computed(() => sourceTypeContentHint(options.sourceType()));

  /** 左侧导航分区（对齐 admin 模块详情页：图标 + 名称 + 数量） */
  const sections = computed<ApiPanelSection[]>(() => {
    const list: ApiPanelSection[] = [
      { key: 'basic', label: '基础信息', description: '数据源名称、类型与加载策略。', icon: Setting },
    ];
    if (options.sourceType() === 'api') {
      list.push(
        {
          key: 'request',
          label: '入参',
          description: '实际请求怎么发：地址、方法、请求参数（表达式）与静态基础值。',
          icon: Upload,
        },
        {
          key: 'response',
          label: '出参',
          description: '响应信封如何解包，以及返回 data 的哪些字段写入页面变量。',
          icon: Download,
        },
        {
          key: 'interceptor',
          label: '拦截器',
          description: '本接口规则可编辑；模块 L1 只读展示，展开生效链可查看模块 / 页面 / 本接口的叠加顺序。',
          icon: SetUp,
          count: options.interceptorRuleCount.value,
        },
        {
          key: 'contract',
          label: 'VO/DTO 契约',
          description: `作用于信封「${options.resultData() || 'data'}」解包后的那一层。`,
          icon: Document,
          count: options.contractFieldCount.value,
        },
      );
    } else {
      list.push({ key: 'content', label: '数据内容', description: extraHint.value, icon: DataLine });
    }
    return list;
  });

  const activeSection = computed(
    () => sections.value.find((section) => section.key === activeTab.value) ?? sections.value[0],
  );

  const setActiveTab = (key: string) => {
    activeTab.value = key;
  };

  /** 当前类型下不存在该分区时换到的默认分区 */
  const defaultTabFor = () => (options.sourceType() === 'api' ? 'request' : 'content');

  const resetTab = () => {
    activeTab.value = options.initialTab() || 'request';
  };

  const ensureTab = () => {
    if (!sections.value.some((section) => section.key === activeTab.value)) {
      activeTab.value = defaultTabFor();
    }
  };

  /** 切换数据源类型后当前分区可能已不存在（如 api → static），换到该类型的默认分区 */
  watch(options.sourceType, ensureTab);

  /** 切换分区时右侧内容回到顶部，避免沿用上一分区的滚动位置 */
  watch(activeTab, () => {
    panelScrollRef.value?.setScrollTop(0);
  });

  return {
    activeTab,
    panelScrollRef,
    sections,
    activeSection,
    canEditContract,
    viewOnly,
    contractReadonly,
    title,
    setActiveTab,
    resetTab,
    ensureTab,
  };
}
