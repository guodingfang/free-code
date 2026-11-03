import { computed, reactive, ref } from 'vue';
import type {
  ComponentAsset,
  DataSource,
  DictItem,
  EnvKey,
  ModuleItem,
  ModuleVariable,
  PageMeta,
  RequestInterceptors,
  StyleSet,
} from '@free-code/types';
import { ENV_KEYS, readModuleEnv } from '@free-code/types';
import {
  getComponentListApi,
  getDataSourceListApi,
  getDictListApi,
  getModuleDetailApi,
  getPageListApi,
  getStyleSetListApi,
  getVariableListApi,
} from '@/api';
import { confirmDelete } from '@/utils/confirm';
import { fetchPageEnvPointers } from '@/views/pages/envPointers';
import type { PageEnvPointerRow } from '@/views/pages/envPointers';
import type { BasicForm, EnvForm, SectionKey } from '../types';
import { clone, emptyEnv } from '../utils';

/** 模块详情页的读取态：基本信息 / 环境配置草稿、各分区列表与关联样式顺序 */
export function useModuleDetail(moduleId: string) {
  const detail = ref<ModuleItem | null>(null);

  const activeTab = ref<SectionKey>('basic');

  const basicForm = reactive<BasicForm>({
    name: '',
    status: 'enabled',
    description: '',
    leader: '',
    icon: '',
  });

  const activeEnv = ref<EnvKey>('dev');
  const envForm = reactive<Record<EnvKey, EnvForm>>({
    dev: emptyEnv(),
    test: emptyEnv(),
    pre: emptyEnv(),
    prd: emptyEnv(),
  });

  /** 模块级 L1 拦截器草稿（单个 Object，不区分环境） */
  const interceptorDraft = ref<RequestInterceptors | null>(null);

  const dictList = ref<DictItem[]>([]);
  const dictLoading = ref(false);

  const pages = ref<PageMeta[]>([]);
  const pageLoading = ref(false);
  /** 页面分区的「发布信息」列：PageMeta 没有环境字段，按页面逐条查版本记录 */
  const pageEnvPointers = ref<Record<string, PageEnvPointerRow[]>>({});
  const pageEnvPointersLoading = ref(false);

  const styleSets = ref<StyleSet[]>([]);
  const styleSetLoading = ref(false);
  /** 已关联样式集 id，顺序即叠加顺序（越靠后优先级越高） */
  const styleSetIds = ref<string[]>([]);
  const pendingStyleSetId = ref('');

  const dataSources = ref<DataSource[]>([]);
  const dataSourceLoading = ref(false);

  const components = ref<ComponentAsset[]>([]);
  const componentLoading = ref(false);

  const variables = ref<ModuleVariable[]>([]);
  const variableLoading = ref(false);

  const load = async () => {
    try {
      const module = await getModuleDetailApi(moduleId);
      // 拿不到模块（不存在 / 请求失败）就保持空白，不要把半截数据灌进表单
      if (!module) return;
      detail.value = module;
      basicForm.name = module.name;
      basicForm.status = module.status;
      basicForm.description = module.description || '';
      basicForm.leader = module.leader || '';
      basicForm.icon = module.icon || '';
      styleSetIds.value = [...(module.styleSetIds || [])];
      ENV_KEYS.forEach((envKey) => {
        const env = readModuleEnv(module.envs, envKey);
        envForm[envKey].apiPrefix = env?.apiPrefix || '';
        envForm[envKey].baseUrl = env?.baseUrl || '';
        envForm[envKey].timeout = env?.timeout;
        // 显式标成 Record<string, string>：`env?.headers || {}` 的联合类型会把 Object.entries 推成 unknown
        const headers: Record<string, string> = env?.headers || {};
        envForm[envKey].headerRows = Object.entries(headers).map(([key, value]) => ({ key, value }));
      });
      // L1 只在模块顶层，不存在 envs[env].interceptors 的写法
      interceptorDraft.value = module.interceptors ? clone(module.interceptors) : null;
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    }
  };

  const loadDicts = async () => {
    dictLoading.value = true;
    try {
      const { list } = await getDictListApi({ moduleIds: [moduleId], page: 1, pageSize: 100 });
      dictList.value = list.filter((dict) => dict.moduleIds.includes(moduleId));
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    } finally {
      dictLoading.value = false;
    }
  };

  /** 发布信息要逐页查版本记录，按需加载：打开模块详情时不该先打出一串请求 */
  let pageEnvPointersRequested = false;
  const loadPageEnvPointers = async () => {
    if (pageEnvPointersRequested) return;
    pageEnvPointersRequested = true;
    pageEnvPointersLoading.value = true;
    try {
      pageEnvPointers.value = await fetchPageEnvPointers(pages.value.map((page) => String(page.id)));
    } finally {
      pageEnvPointersLoading.value = false;
    }
  };

  const loadPages = async () => {
    pageLoading.value = true;
    try {
      const { list } = await getPageListApi({ moduleId, page: 1, pageSize: 100 });
      // 后端 PageListDTO 支持 moduleId 前会忽略该参数并返回全量，这里按模块兜底过滤，避免串入其它模块页面
      pages.value = list.filter((page) => String(page.moduleId) === moduleId);
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    } finally {
      pageLoading.value = false;
    }
  };

  const loadStyleSets = async () => {
    styleSetLoading.value = true;
    try {
      styleSets.value = (await getStyleSetListApi({ page: 1, pageSize: 100 })).list;
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    } finally {
      styleSetLoading.value = false;
    }
  };

  const loadDataSources = async () => {
    dataSourceLoading.value = true;
    try {
      dataSources.value = (await getDataSourceListApi({ moduleIds: [moduleId], page: 1, pageSize: 100 })).list;
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    } finally {
      dataSourceLoading.value = false;
    }
  };

  const loadComponents = async () => {
    componentLoading.value = true;
    try {
      components.value = (await getComponentListApi({ moduleId, page: 1, pageSize: 100 })).list;
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    } finally {
      componentLoading.value = false;
    }
  };

  const loadVariables = async () => {
    variableLoading.value = true;
    try {
      variables.value = (await getVariableListApi({ moduleIds: [moduleId], page: 1, pageSize: 100 })).list;
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    } finally {
      variableLoading.value = false;
    }
  };

  const styleSetMap = computed(() => new Map(styleSets.value.map((styleSet) => [String(styleSet.id), styleSet])));
  /** 保持模块保存的原始顺序；目录里查不到的 id 仍保留，避免保存时被静默丢弃 */
  const linkedStyleSets = computed(() => styleSetIds.value.map((id) => ({ id, styleSet: styleSetMap.value.get(id) })));
  const availableStyleSets = computed(() =>
    styleSets.value.filter((styleSet) => !styleSetIds.value.includes(String(styleSet.id))),
  );

  const addStyleSet = () => {
    if (!pendingStyleSetId.value) return;
    if (!styleSetIds.value.includes(pendingStyleSetId.value)) styleSetIds.value.push(pendingStyleSetId.value);
    pendingStyleSetId.value = '';
  };

  const removeStyleSet = async (styleSetId: string) => {
    const targetLink = linkedStyleSets.value.find((link) => link.id === styleSetId);
    const ok = await confirmDelete(`确定移除样式集「${targetLink?.styleSet?.name || styleSetId}」吗？`);
    if (!ok) return;
    styleSetIds.value = styleSetIds.value.filter((styleSetIdValue) => styleSetIdValue !== styleSetId);
  };

  const moveStyleSet = (index: number, offset: number) => {
    const targetIndex = index + offset;
    if (targetIndex < 0 || targetIndex >= styleSetIds.value.length) return;
    const nextIds = [...styleSetIds.value];
    [nextIds[index], nextIds[targetIndex]] = [nextIds[targetIndex], nextIds[index]];
    styleSetIds.value = nextIds;
  };

  return {
    detail,
    activeTab,
    basicForm,
    activeEnv,
    envForm,
    interceptorDraft,
    dictList,
    dictLoading,
    pages,
    pageLoading,
    pageEnvPointers,
    pageEnvPointersLoading,
    styleSets,
    styleSetLoading,
    styleSetIds,
    pendingStyleSetId,
    dataSources,
    dataSourceLoading,
    components,
    componentLoading,
    variables,
    variableLoading,
    linkedStyleSets,
    availableStyleSets,
    load,
    loadDicts,
    loadPages,
    loadPageEnvPointers,
    loadStyleSets,
    loadDataSources,
    loadComponents,
    loadVariables,
    addStyleSet,
    removeStyleSet,
    moveStyleSet,
  };
}
