import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import type {
  ComItemType,
  ModuleItem,
  PageEnv,
  PageMeta,
  PageSchema,
  PageStatus,
  PageVersionRecord,
  PageVersionValue,
  PreviewEnv,
  RequestInterceptors,
  StyleSet,
} from '@free-code/types';
import { createDefaultPageConfig, PAGE_ENVS, PAGE_ENV_LABELS } from '@free-code/types';
import { describePublishVersion, formatPageVersion } from '@free-code/utils';
import {
  copyPageApi,
  deployPageVersionApi,
  getModuleListApi,
  getPageAclMineApi,
  getPageApi,
  getPageListApi,
  getPageVersionsApi,
  getStyleSetListApi,
  offlinePageApi,
  publishPageApi,
  rollbackPageApi,
  savePageSchemaApi,
  setPageModuleApi,
  softDeletePageApi,
  type PageAclMine,
} from '@/api';
import { hasAuth } from '@/router/utils/auth';
import { openEditor, openPreview } from '@/utils/open';
import { confirmAction, confirmDanger } from '@/utils/confirm';
import { recallPageMeta, rememberPageMeta } from '../../pageMetaCache';
import { resolveEnvPointers } from '../../envPointers';
import { STYLE_SET_FOLLOW_MODULE_HINT, STYLE_SET_NONE_HINT } from '../constants';
import { sourceOriginLabel } from '../types';
import type { PageApiRow, PageEnvPointerRow, PageSectionKey, PageStructureRow } from '../types';

function formatValue(value: unknown): string {
  if (value === undefined || value === null || value === '') return '—';
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  return String(value);
}

function flattenElements(elements: ComItemType[] | undefined, depth: number, rows: PageStructureRow[]): void {
  (elements || []).forEach((element) => {
    const slotChildren = (element.slots || []).flatMap((slot) => slot.elements || []);
    const children = [...(element.elements || []), ...slotChildren];
    rows.push({
      id: element.id,
      name: element.name === undefined || element.name === null ? element.type : String(element.name),
      type: element.type,
      depth,
      childCount: children.length,
    });
    flattenElements(children, depth + 1, rows);
  });
}

function cloneInterceptors(value?: RequestInterceptors | null): RequestInterceptors | null {
  if (!value) return null;
  return JSON.parse(JSON.stringify(value)) as RequestInterceptors;
}

/** 页面详情页的读取态与操作：schema / 元信息 / 版本 / 样式集，以及发布、回滚、删除等行级操作 */
export function usePageDetail(pageId: string) {
  const router = useRouter();

  const meta = ref<PageMeta | null>(recallPageMeta(pageId));
  const schema = ref<PageSchema | null>(null);
  const loading = ref(false);
  const loaded = ref(false);
  const activeTab = ref<PageSectionKey>('basic');

  const versions = ref<PageVersionRecord[]>([]);
  const versionLoading = ref(false);

  const modules = ref<ModuleItem[]>([]);

  const styleSets = ref<StyleSet[]>([]);
  const styleSetLoading = ref(false);

  /** 页面级 L2 拦截器草稿（存在 schema.config.props.interceptors 里） */
  const interceptorDraft = ref<RequestInterceptors | null>(null);
  const interceptorBaseline = ref('');
  const interceptorSaving = ref(false);

  const moduleIdDraft = ref(meta.value?.moduleId ? String(meta.value.moduleId) : '');
  const baselineModuleId = ref(moduleIdDraft.value);
  const moduleSaving = ref(false);
  const publishing = ref(false);
  /** 发布 / 部署都要先看清目标环境与当前指针，确认动作放进弹窗 */
  const publishDialogVisible = ref(false);
  const deployTarget = ref<PageVersionRecord | null>(null);
  const deploying = ref(false);
  /** 存为模板需要用户填名称，动作拆到弹窗里提交 */
  const templateDialogVisible = ref(false);

  /** 页面级 ACL（/pages/acl/mine）；null = 还未取到或取失败，此时只按功能权限放行 */
  const pageAcl = ref<PageAclMine | null>(null);
  const aclDialogVisible = ref(false);

  const setMeta = (next: PageMeta) => {
    meta.value = next;
    rememberPageMeta(next);
  };

  const loadSchema = async () => {
    loading.value = true;
    try {
      const detail = await getPageApi(pageId);
      schema.value = detail;
      if (detail) {
        const moduleId = detail.moduleId ? String(detail.moduleId) : '';
        moduleIdDraft.value = moduleId;
        baselineModuleId.value = moduleId;
        interceptorDraft.value = cloneInterceptors(detail.config?.props?.interceptors);
        interceptorBaseline.value = JSON.stringify(interceptorDraft.value ?? null);
      }
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    } finally {
      loading.value = false;
      loaded.value = true;
    }
  };

  /**
   * 没有按 id 查元信息的端点：优先用 sessionStorage 缓存，直连链接才退回列表首屏查找。
   */
  const loadMetaFallback = async () => {
    if (meta.value) return;
    try {
      const { list } = await getPageListApi({ page: 1, pageSize: 100 });
      const found = list.find((row) => String(row.id) === pageId);
      if (!found) return;
      setMeta(found);
      if (!schema.value) {
        moduleIdDraft.value = found.moduleId ? String(found.moduleId) : '';
        baselineModuleId.value = moduleIdDraft.value;
      }
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    }
  };

  const loadVersions = async () => {
    versionLoading.value = true;
    try {
      versions.value = await getPageVersionsApi(pageId);
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    } finally {
      versionLoading.value = false;
    }
  };

  const loadModules = async () => {
    try {
      modules.value = (await getModuleListApi({ page: 1, pageSize: 100 })).list;
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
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

  /** `/pages/acl/mine` 取不到时不拦：权限服务异常不该让整个详情页变成无权限页 */
  const loadAcl = async () => {
    try {
      pageAcl.value = await getPageAclMineApi(pageId);
    } catch {
      pageAcl.value = null;
    }
  };

  const load = async () => {
    await Promise.all([loadSchema(), loadMetaFallback(), loadVersions(), loadModules(), loadStyleSets(), loadAcl()]);
  };

  const pageName = computed(() => schema.value?.pageName || meta.value?.name || '页面详情');
  const status = computed<PageStatus | null>(() => meta.value?.status ?? null);
  const version = computed<PageVersionValue | null>(() => meta.value?.version ?? versions.value[0]?.version ?? null);
  const author = computed(() => meta.value?.author || versions.value[0]?.operator || '—');
  const updatedAt = computed(() => meta.value?.updatedAt || versions.value[0]?.createdAt || '—');

  /** 访问路径：列表元信息是最新的；直连打开时 schema 里也留了一份（随页面保存写入） */
  const pagePath = computed(() => meta.value?.path || (schema.value?.config?.props as any)?.path || '');

  /** 环境指针以 versions[].envs 为准（页面 meta.version 只是最近一次发布的汇总值） */
  const envPointers = computed<PageEnvPointerRow[]>(() => resolveEnvPointers(versions.value));

  /** 名称来源：列表返回的 moduleName 最新，其次是 schema 里的（已废弃）历史字段 */
  const moduleName = computed(() => {
    const direct = meta.value?.moduleName || schema.value?.moduleName;
    if (direct) return direct;
    const currentId = moduleIdDraft.value;
    return modules.value.find((module) => String(module.id) === currentId)?.name || '';
  });

  const moduleOptions = computed(() => {
    const options = modules.value.map((module) => ({ id: String(module.id), name: module.name }));
    const currentId = moduleIdDraft.value;
    const currentName = meta.value?.moduleName || schema.value?.moduleName;
    if (currentId && currentName && !options.some((option) => option.id === currentId)) {
      options.unshift({ id: currentId, name: currentName });
    }
    return options;
  });

  const moduleDirty = computed(() => moduleIdDraft.value !== baselineModuleId.value);

  const interceptorDirty = computed(() => JSON.stringify(interceptorDraft.value ?? null) !== interceptorBaseline.value);

  /** 功能按钮权限（actionPermissions）与页面 ACL 必须同时通过，缺一不可 */
  const canView = computed(() => pageAcl.value?.view !== false);
  const canEdit = computed(() => canView.value && pageAcl.value?.edit !== false && hasAuth('page:update'));
  const canPublish = computed(() => canView.value && pageAcl.value?.publish !== false && hasAuth('page:publish'));
  const canDelete = computed(() => canView.value && pageAcl.value?.delete !== false && hasAuth('page:delete'));
  const canRollback = computed(() => canEdit.value && hasAuth('page:rollback'));
  const canAcl = computed(() => hasAuth('page:acl'));
  /** 复制 = 新建一份页面，功能权限用 page:create；页面 ACL 只要能看到就能复制 */
  const canCopy = computed(() => canView.value && hasAuth('page:create'));
  /** 存为模板要改页面元数据，按编辑权限收；未发布时按钮置灰由 header 处理 */
  const canTemplate = computed(() => canEdit.value);

  const openAcl = () => {
    aclDialogVisible.value = true;
  };

  const apiRows = computed<PageApiRow[]>(() =>
    Object.values(schema.value?.apis || {}).map((api) => ({
      id: api.id,
      name: api.name,
      sourceType: api.sourceType,
      method: api.sourceType === 'api' ? api.method || 'GET' : '—',
      url: api.url || '—',
      autoLoad: Boolean(api.autoLoad),
      description: api.description || '',
    })),
  );

  const variableRows = computed(() =>
    (schema.value?.variables || []).map((variable) => ({
      name: variable.name,
      type: String(variable.type || 'string'),
      defaultValue: formatValue(variable.defaultValue),
      origin: sourceOriginLabel(variable.source),
      description: variable.description || '',
    })),
  );

  const dictRows = computed(() =>
    (schema.value?.dicts || []).map((dict) => ({
      dictType: dict.dictType,
      dictTypeName: dict.dictTypeName,
      itemCount: dict.items?.length ?? 0,
      origin: sourceOriginLabel(dict.source),
      description: dict.description || '',
    })),
  );

  const styleSetMap = computed(() => new Map(styleSets.value.map((styleSet) => [String(styleSet.id), styleSet])));

  const styleSetRows = computed(() =>
    (schema.value?.styleSetIds || []).map((id, index) => {
      const styleSet = styleSetMap.value.get(String(id));
      return {
        order: index + 1,
        id: String(id),
        name: styleSet?.name || String(id),
        code: styleSet?.code || '',
        status: styleSet?.status || 'missing',
        description: styleSet?.description || '',
      };
    }),
  );

  /** null / 缺省 = 跟随模块，[] = 显式不使用；空状态文案区分这两种语义 */
  const styleSetHint = computed(() => {
    const ids = schema.value?.styleSetIds;
    if (!Array.isArray(ids)) return STYLE_SET_FOLLOW_MODULE_HINT;
    return ids.length ? '' : STYLE_SET_NONE_HINT;
  });

  const structureRows = computed(() => {
    const rows: PageStructureRow[] = [];
    flattenElements(schema.value?.elements, 0, rows);
    return rows;
  });

  const edit = () => openEditor(pageId);
  /** 默认看开发环境：未发布的页面只有它可预览，已发布时也最接近当前工作副本 */
  const preview = (env: PreviewEnv = 'dev') => openPreview(pageId, env);

  /** 发布动作本身不再弹确认：目标环境在发布弹窗里选，确认按钮就是唯一出口 */
  const publish = async (env: PageEnv, version: string) => {
    const envLabel = PAGE_ENV_LABELS[env];
    publishing.value = true;
    try {
      const published = await publishPageApi(pageId, env, version);
      // 响应是聚合快照：只保证新版本号，元信息用本地当前值补上发布后的已知状态
      if (meta.value) {
        setMeta({
          ...meta.value,
          status: 'published',
          version: published.version ?? meta.value.version,
        });
      }
      const notice = describePublishVersion(version, published.version, envLabel);
      if (notice.mismatch) ElMessage.warning(notice.text);
      else ElMessage.success(notice.text);
      publishDialogVisible.value = false;
      await loadVersions();
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示；弹窗保持打开便于重试 */
    } finally {
      publishing.value = false;
    }
  };

  /** env 缺省 = 下线全部环境（影响面最大，由调用方做更重的二次确认） */
  const offline = async (env?: PageEnv) => {
    const envLabel = env ? PAGE_ENV_LABELS[env] : '';
    const confirmed = await confirmDanger(
      env
        ? `确定将页面从「${envLabel}」环境下线吗？其它环境不受影响。`
        : '确定下线全部环境吗？页面将变为「已下线」，所有访客都无法访问。',
      { title: '下线确认', confirmText: '下线' },
    );
    if (!confirmed) return; // 用户取消
    publishing.value = true;
    try {
      const updated = await offlinePageApi(pageId, env);
      setMeta(updated);
      ElMessage.success(env ? `已下线「${envLabel}」环境` : '已下线全部环境');
      await loadVersions();
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    } finally {
      publishing.value = false;
    }
  };

  /** 部署已有版本：只挪环境指针，不产生新版本、不改工作副本。按环境逐个调用，单个失败不阻断其余环境 */
  const deploy = async (envs: PageEnv[]) => {
    const record = deployTarget.value;
    if (!record || !envs.length) return;
    deploying.value = true;
    const succeeded: PageEnv[] = [];
    try {
      for (const env of PAGE_ENVS.filter((candidate) => envs.includes(candidate))) {
        try {
          await deployPageVersionApi({ id: pageId, version: record.version, env });
          succeeded.push(env);
        } catch {
          /* 单个环境的错误已由拦截器提示，继续处理剩余环境 */
        }
      }
      if (succeeded.length) {
        const labels = succeeded.map((env) => PAGE_ENV_LABELS[env]).join('、');
        ElMessage.success(`${formatPageVersion(record.version)} 已部署到「${labels}」环境`);
      }
      // 全部成功才关弹窗；部分失败时保留现场，便于对失败环境重试
      if (succeeded.length === envs.length) deployTarget.value = null;
      await loadVersions();
    } finally {
      deploying.value = false;
    }
  };
  const closeDeployDialog = () => {
    if (!deploying.value) deployTarget.value = null;
  };
  const openDeployDialog = (record: PageVersionRecord) => {
    deployTarget.value = record;
  };
  const openPublishDialog = () => {
    publishDialogVisible.value = true;
  };

  const copy = async () => {
    try {
      const copied = await copyPageApi(pageId);
      ElMessage.success(`已复制为「${copied.name}」`);
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    }
  };

  const saveAsTemplate = () => {
    templateDialogVisible.value = true;
  };

  const remove = async () => {
    const confirmed = await confirmDanger(`确定删除页面「${pageName.value}」吗？删除后可在回收站恢复。`);
    if (!confirmed) return;
    try {
      await softDeletePageApi(pageId);
    } catch {
      return;
    }
    ElMessage.success('已移入回收站');
    router.push('/admin/pages');
  };

  const saveModule = async () => {
    if (!moduleDirty.value) return;
    moduleSaving.value = true;
    try {
      const updated = await setPageModuleApi(pageId, moduleIdDraft.value || null);
      setMeta(updated);
      baselineModuleId.value = moduleIdDraft.value;
      if (schema.value) {
        schema.value.moduleId = moduleIdDraft.value || null;
        // 跟着写回名称，否则清空模块后 header 仍会从 schema 的历史字段里读到旧模块名
        schema.value.moduleName = updated.moduleName ?? null;
      }
      ElMessage.success('归属模块已保存');
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    } finally {
      moduleSaving.value = false;
    }
  };

  /**
   * 页面拦截器存在 schema.config 里，没有独立端点，只能整份 schema 回写，基底用最近一次 load。
   */
  const saveInterceptors = async () => {
    if (!schema.value) return;
    interceptorSaving.value = true;
    try {
      const config = schema.value.config || createDefaultPageConfig();
      const props = config.props || {};
      if (interceptorDraft.value) {
        props.interceptors = cloneInterceptors(interceptorDraft.value) ?? undefined;
      } else {
        delete props.interceptors;
      }
      config.props = props;
      schema.value.config = config;
      const updated = await savePageSchemaApi({ pageId, schema: schema.value });
      setMeta(updated);
      interceptorBaseline.value = JSON.stringify(interceptorDraft.value ?? null);
      ElMessage.success('请求拦截器已保存');
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    } finally {
      interceptorSaving.value = false;
    }
  };

  const rollback = async (record: PageVersionRecord) => {
    const confirmed = await confirmAction(
      `确定回滚到 ${formatPageVersion(record.version)} 吗？将覆盖当前工作副本并置为草稿。`,
      {
        title: '版本回滚',
        confirmText: '回滚',
      },
    );
    if (!confirmed) return;
    try {
      await rollbackPageApi(pageId, record.version);
      // 回滚响应形状未核实，不拿它覆盖 meta；但状态必然回到草稿
      if (meta.value) setMeta({ ...meta.value, status: 'draft' });
      ElMessage.success(`已回滚到 ${formatPageVersion(record.version)}`);
      await Promise.all([loadSchema(), loadVersions()]);
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    }
  };

  return {
    meta,
    schema,
    loading,
    loaded,
    activeTab,
    versions,
    versionLoading,
    modules,
    styleSets,
    styleSetLoading,
    interceptorDraft,
    interceptorSaving,
    interceptorDirty,
    moduleIdDraft,
    moduleSaving,
    publishing,
    publishDialogVisible,
    deployTarget,
    deploying,
    templateDialogVisible,
    pageAcl,
    aclDialogVisible,
    canView,
    canEdit,
    canPublish,
    canDelete,
    canRollback,
    canAcl,
    canCopy,
    canTemplate,
    openAcl,
    loadAcl,
    pageName,
    status,
    version,
    author,
    updatedAt,
    pagePath,
    envPointers,
    moduleName,
    moduleOptions,
    moduleDirty,
    apiRows,
    variableRows,
    dictRows,
    styleSetRows,
    styleSetHint,
    structureRows,
    load,
    edit,
    preview,
    publish,
    offline,
    deploy,
    closeDeployDialog,
    openDeployDialog,
    openPublishDialog,
    copy,
    saveAsTemplate,
    remove,
    saveModule,
    saveInterceptors,
    rollback,
  };
}
