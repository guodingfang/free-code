import { normalizePageData } from '@free-code/store';
import type {
  ApiDefinition,
  ApiSourceType,
  DictEntry,
  ModuleItem,
  PageDictRef,
  PageSchema,
  PageVariable,
  StyleSet,
} from '@free-code/types';
import { resolvePageConfig } from '@free-code/types';
import {
  asArray,
  normalizeApiDefinitions,
  toEnabledStatus,
  toModuleEnvs,
  toStringArray,
  toStringId,
} from '../normalize';
import { toStyleSetItem } from './styleSet';
import type { StyleSetApi } from './styleSet';
import type { PublishedPageApi } from './publishedPage';

export interface PublishedPageRuntime {
  page: PageSchema;
  module: ModuleItem | null;
  styleSets: StyleSet[];
}

function toPageSchema(snapshot: PublishedPageApi.PageSnapshot): PageSchema {
  const elementsMap = snapshot.elementsMap;
  const apis = snapshot.apis;
  return {
    ...snapshot,
    pageId: toStringId(snapshot.pageId),
    pageName: typeof snapshot.pageName === 'string' ? snapshot.pageName : '',
    moduleId:
      snapshot.moduleId === null || snapshot.moduleId === undefined ? snapshot.moduleId : String(snapshot.moduleId),
    config: resolvePageConfig(snapshot.config),
    events: asArray(snapshot.events),
    variables: asArray(snapshot.variables),
    dicts: asArray(snapshot.dicts),
    elements: Array.isArray(snapshot.elements) ? snapshot.elements : [],
    elementsMap:
      elementsMap && typeof elementsMap === 'object' && !Array.isArray(elementsMap)
        ? (elementsMap as PageSchema['elementsMap'])
        : {},
    apis: normalizeApiDefinitions(apis),
  };
}

/**
 * 渲染器也要过一次页面归一（与编辑器 `setPageData` 同一个函数）。
 *
 * 不归一时结构节点可能只有 `id` + `elements`（编辑器靠 elementsMap 补 type 所以看不出问题），
 * 而 FreeRender 直接读 `element.type`，整棵子树会被静默跳过 —— 日志只有一条
 * 「未注册的组件类型: undefined」。归一是幂等的，对已经完整的快照无副作用。
 */
function normalizeSnapshot(page: PageSchema): PageSchema {
  try {
    const normalized = normalizePageData(page) as unknown as PageSchema;
    return {
      ...page,
      elements: normalized.elements,
      elementsMap: normalized.elementsMap,
    };
  } catch (error) {
    // 归一失败不能让整个页面白屏：退回原快照，行为与归一前一致
    console.warn('[renderer] 页面归一失败，按原快照渲染', error);
    return page;
  }
}

function toPublishedModule(module: PublishedPageApi.PublicModuleVO): ModuleItem {
  const rawStatus: unknown = module.status;
  return {
    id: toStringId(module.id),
    code: module.code ?? '',
    name: module.name ?? '',
    status: toEnabledStatus(rawStatus),
    icon: module.icon,
    envs: toModuleEnvs(module.envs),
    interceptors: module.interceptors as unknown as ModuleItem['interceptors'],
    styleSetIds: toStringArray(module.styleSetIds),
    createdAt: '',
    updatedAt: '',
  };
}

function toDictEntries(items: PublishedPageApi.PublicDictItemVO[] | null | undefined): DictEntry[] {
  return (items ?? [])
    .filter((item) => typeof item?.code === 'string' && item.code)
    .map((item) => {
      const sort = Number(item.sort);
      return {
        code: item.code as string,
        label: item.label || (item.code as string),
        ...(Number.isFinite(sort) ? { sort } : {}),
        ...(item.ext ? { ext: item.ext } : {}),
      };
    });
}

function toDictRefs(dicts: PublishedPageApi.PublicDictVO[] | null | undefined): PageDictRef[] {
  return (dicts ?? [])
    .filter((dict) => typeof dict?.dictType === 'string' && dict.dictType)
    .map((dict) => ({
      dictType: dict.dictType as string,
      dictTypeName: dict.dictTypeName || (dict.dictType as string),
      items: toDictEntries(dict.items),
    }));
}

function mergeDicts(pageDicts: unknown, publishedDicts: PageDictRef[]): PageDictRef[] {
  const merged = new Map<string, PageDictRef>();
  publishedDicts.forEach((dict) => merged.set(dict.dictType, dict));
  const pageLocalDicts: PageDictRef[] = Array.isArray(pageDicts) ? pageDicts : [];
  pageLocalDicts.forEach((dict) => {
    if (!dict?.dictType) return;
    const aggregated = merged.get(dict.dictType);
    const localItems = Array.isArray(dict.items) && dict.items.length ? dict.items : undefined;
    merged.set(dict.dictType, {
      ...(aggregated ?? { dictType: dict.dictType, dictTypeName: dict.dictType }),
      ...dict,
      items: localItems ?? aggregated?.items,
    });
  });

  return [...merged.values()].map((dict) => ({
    ...dict,
    items: dict.items ?? [],
    source: dict.source ? { ...dict.source, mode: 'snapshot' } : undefined,
  }));
}

function mergeVariables(
  pageVariables: PageVariable[] | undefined,
  publishedVariables: PublishedPageApi.PublicVariableVO[],
): PageVariable[] {
  const variables = Array.isArray(pageVariables) ? pageVariables : [];
  if (!publishedVariables.length) return variables;
  const byCode = new Map<string, PublishedPageApi.PublicVariableVO>();
  publishedVariables.forEach((variable) => {
    if (variable?.code) byCode.set(variable.code, variable);
  });
  return variables.map((variable) => {
    const remote = variable.source?.mode === 'reference' ? byCode.get(variable.name) : undefined;
    if (!remote) return variable;
    return {
      ...variable,
      defaultValue: remote.value !== undefined ? remote.value : variable.defaultValue,
      type: remote.valueType ?? variable.type,
      description: remote.description ?? variable.description,
    };
  });
}

const API_SOURCE_TYPES: ApiSourceType[] = ['api', 'database', 'static', 'expression'];

function toApiWire(dataSource: PublishedPageApi.PublicDataSourceVO): Partial<ApiDefinition> {
  const wire: Partial<ApiDefinition> = {};
  if (dataSource.name) wire.name = dataSource.name;
  // 存量数据源的 sourceType 是 dataSource，运行时只认 api；在 wire 边界收敛，别扩类型
  const sourceType = dataSource.sourceType === 'dataSource' ? 'api' : dataSource.sourceType;
  if (typeof sourceType === 'string' && (API_SOURCE_TYPES as string[]).includes(sourceType)) {
    wire.sourceType = sourceType as ApiSourceType;
  }
  if (dataSource.url !== undefined) wire.url = dataSource.url;
  if (
    dataSource.method === 'GET' ||
    dataSource.method === 'POST' ||
    dataSource.method === 'PUT' ||
    dataSource.method === 'DELETE'
  ) {
    wire.method = dataSource.method;
  }
  if (dataSource.headers) wire.headers = dataSource.headers as Record<string, string>;
  if (dataSource.params !== undefined) wire.params = dataSource.params as ApiDefinition['params'];
  if (dataSource.body !== undefined) wire.body = dataSource.body;
  if (dataSource.result) wire.result = dataSource.result as ApiDefinition['result'];
  if (dataSource.mockData !== undefined) wire.mockData = dataSource.mockData;
  if (dataSource.interceptors) {
    wire.interceptors = dataSource.interceptors as unknown as ApiDefinition['interceptors'];
  }
  return wire;
}

function mergeReferenceApis(
  apis: Record<string, ApiDefinition> | undefined,
  dataSources: PublishedPageApi.PublicDataSourceVO[],
): Record<string, ApiDefinition> {
  const merged: Record<string, ApiDefinition> = { ...(apis ?? {}) };
  if (!dataSources.length) return merged;
  const byId = new Map<string, PublishedPageApi.PublicDataSourceVO>();
  dataSources.forEach((dataSource) => {
    if (dataSource?.id !== undefined && dataSource.id !== null) byId.set(String(dataSource.id), dataSource);
  });
  Object.entries(merged).forEach(([key, api]) => {
    if (api?.source?.mode !== 'reference') return;
    const remote = byId.get(String(api.id || key));
    if (!remote) return;
    merged[key] = { ...api, ...toApiWire(remote) };
  });
  return merged;
}

export function toPublishedPageRuntime(data: PublishedPageApi.PublishedPageVO): PublishedPageRuntime | null {
  if (!data?.page || typeof data.page !== 'object' || Array.isArray(data.page)) return null;

  const page = toPageSchema(data.page);
  // 与编辑器同一套归一：补齐结构节点的 type / name，之后再把运行时资产合并进来
  const normalized = normalizeSnapshot(page);
  const dataSources = Array.isArray(data.dataSources) ? data.dataSources : [];
  normalized.dicts = mergeDicts(page.dicts, toDictRefs(data.dicts));
  normalized.variables = mergeVariables(page.variables, Array.isArray(data.variables) ? data.variables : []);
  normalized.apis = mergeReferenceApis(page.apis, dataSources);

  return {
    page: normalized,
    module: data.module ? toPublishedModule(data.module) : null,
    styleSets: Array.isArray(data.styleSets) ? data.styleSets.map(toStyleSetItem) : [],
  };
}
