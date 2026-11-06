/**
 * 编辑器 AI 助手的业务侧：能力探测、场景推导、请求组装、结果校验与应用。
 *
 * 传输细节在 `@free-code/ai` 的 `streamAiChatEvents`；这里只负责把编辑器上下文
 * （页面结构 / 选中元素 / 组件清单）装进请求，并把模型结果归一成可应用的结构。
 */
import { computed, ref, shallowRef } from 'vue';
import { cloneDeep } from 'lodash-es';
import { ElMessage } from 'element-plus';
import type {
  AiChatApplyPayload,
  AiChatMessage,
  AiChatPlanSession,
  AiChatReplanPayload,
  AiChatValidationResult,
  AiStreamDone,
  AiStreamEvent,
  AiStreamMeta,
  PagePlan,
  PagePlanRequest,
  PagePlanVO,
} from '@free-code/ai';
import { AiStreamApiError, resolveAiPageGenerateUrl, streamAiChatEvents } from '@free-code/ai/stream';
import { mergeBackendValidation } from '@free-code/ai/plan';
import { useEditorStore, usePageStore, useUserStore } from '@free-code/store';
import type {
  ApiDefinition,
  ComItemType,
  ComponentEntryType,
  PageConfig,
  PageDictRef,
  PageVariable,
} from '@free-code/types';
import { getAccessToken } from '@free-code/utils';
import { confirmPagePlanApi, createPagePlanApi, getAiConfigApi, rejectPagePlanApi, type AiApi } from '@/api';
import {
  buildAiPageContextSchema,
  prepareAiPageSchema,
  type AiPageSchemaResult,
  type AiPageSchemaContext,
} from '../pageSchema';
import { getAiComponentName, registerAiComponentTypes } from '../registry';
import { describeAvailableScenes } from '@free-code/ai/scenes';
import { usePublishedComponents } from '@/composables/usePublishedComponents';

export type AiAssistantScene = 'page_generate' | 'page_modify';

/** P1 规划会话的 scene：历史会话按它判定是否可续聊 */
const PLAN_SCENE = 'page_generate_from_plan';

export type AiConfigState = 'idle' | 'loading' | 'ready' | 'error';

/** `AiChat` 通过 defineExpose 暴露的方法（模板 ref 的类型手写，避免依赖组件内部的 setup 返回类型） */
export interface AiChatExpose {
  stop: () => void;
  clear: () => void;
  send: (text: string) => void;
  replaceMessages: (messages: AiChatMessage[]) => void;
  getMessages: () => AiChatMessage[];
}

/** 一次请求的上下文快照：校验与应用必须基于同一份，不能在流进行中重新取页面 */
interface RequestContextSnapshot {
  pageId: string;
  pageName: string;
  config: PageConfig;
  events: Array<{ name: string; value: string }>;
  apis: Record<string, ApiDefinition>;
  variables: PageVariable[];
  dicts: PageDictRef[];
  elements: ComItemType[];
  elementsMap: Record<string, ComponentEntryType>;
}

export function useAiAssistant() {
  const pageStore = usePageStore();
  const editorStore = useEditorStore();
  const userStore = useUserStore();

  const config = shallowRef<AiApi.AiConfig | null>(null);
  const configState = ref<AiConfigState>('idle');

  /** 当前会话：meta.conversationId 回填，历史详情打开时由调用方设置 */
  const conversationId = ref('');
  const conversationScene = ref('');

  let contextWarningShown = false;
  let snapshot: RequestContextSnapshot | null = null;

  /**
   * P1 起对话只用于「先规划后生成」：规划接口不区分生成 / 修改，scene 只用来判断场景是否开通，
   * 因此直接按当前页是否为空推导，不再跟随会话创建时的 scene。
   */
  const scene = computed<AiAssistantScene>(() => (pageStore.elements.length ? 'page_modify' : 'page_generate'));

  const sceneAvailable = computed(() => Boolean(config.value?.scenes?.some((item) => item.code === scene.value)));

  /**
   * 历史列表不按场景过滤，其它功能（接口配置 / Mock / 文案…）建的会话也会出现在这里，
   * 这类会话只能看历史，不能续聊——续聊必然 1200，不如提前把输入框禁掉并说明原因。
   * P1 的规划会话 scene 是 `page_generate_from_plan`，属于页面助手可续聊的范围。
   */
  const conversationSceneUnsupported = computed(
    () =>
      Boolean(conversationScene.value) &&
      conversationScene.value !== 'page_generate' &&
      conversationScene.value !== 'page_modify' &&
      conversationScene.value !== PLAN_SCENE,
  );

  const conversationSceneLabel = computed(() => {
    const code = conversationScene.value;
    return config.value?.scenes?.find((item) => item.code === code)?.name || code;
  });

  const disabled = computed(
    () =>
      configState.value !== 'ready' ||
      !config.value?.enabled ||
      conversationSceneUnsupported.value ||
      !sceneAvailable.value,
  );

  const disabledReason = computed(() => {
    if (!userStore.isLogin) return '登录后才能使用 AI 助手。';
    if (configState.value === 'loading') return '正在检测 AI 服务…';
    if (configState.value === 'error') return 'AI 配置加载失败，请稍后重试。';
    if (configState.value === 'ready' && !config.value) return 'AI 服务未返回配置，请联系管理员。';
    if (config.value && !config.value.enabled) return config.value.reason || 'AI 助手暂未启用。';
    if (conversationSceneUnsupported.value) {
      return `该会话属于「${conversationSceneLabel.value}」，不能在页面助手里继续，请新建会话。`;
    }
    if (config.value?.enabled && !sceneAvailable.value) {
      const label = scene.value === 'page_generate' ? '页面生成' : '页面修改';
      const available = describeAvailableScenes(config.value.scenes);
      return available ? `AI 服务未开通${label}场景（当前可用：${available}）` : `AI 服务未开通${label}场景`;
    }
    return '';
  });

  const contextHint = computed(() => {
    const selected = editorStore.selectedElement;
    if (!selected || scene.value !== 'page_modify') return '';
    // 规划接口只收整页结构，选中元素仅作提示，不会随请求限定改动范围
    return `已选中 ${getAiComponentName(selected.type)}；AI 仍基于整页结构生成规划，请直接描述要改成什么`;
  });

  /** 探测 AI 能力；`force` 用于用户手动重试或 token 刷新后重新判定 */
  async function ensureConfig(force = false): Promise<AiApi.AiConfig | null> {
    if (!force && configState.value === 'ready') return config.value;
    if (!userStore.isLogin) {
      configState.value = 'idle';
      return null;
    }
    configState.value = 'loading';
    try {
      const next = await getAiConfigApi();
      config.value = next;
      configState.value = 'ready';
      return next;
    } catch {
      // 业务失败由 requestClient 的拦截器提示过；这里只落状态，面板按 disabledReason 展示
      configState.value = 'error';
      return null;
    }
  }

  function takeSnapshot(): RequestContextSnapshot {
    // elementsMap / apis 在编辑器里是原地改的：不深拷贝，「快照」会跟着画布一起变，
    // 校验和 diff 就失去了基准
    return cloneDeep({
      pageId: pageStore.pageId,
      pageName: pageStore.pageName,
      config: pageStore.config,
      events: pageStore.events,
      apis: pageStore.apis || {},
      variables: pageStore.variables || [],
      dicts: pageStore.dicts || [],
      elements: pageStore.elements,
      elementsMap: pageStore.elementsMap,
    });
  }

  function toValidationContext(current: RequestContextSnapshot): AiPageSchemaContext {
    return {
      pageId: current.pageId,
      pageName: current.pageName,
      currentElements: current.elements,
      currentElementsMap: current.elementsMap,
      currentApis: current.apis,
    };
  }

  /** 用请求快照构造 pageSchema：生成 / 校验 / 应用三者必须同一份页面 */
  function buildContext(current: RequestContextSnapshot): Record<string, unknown> {
    const projection = buildAiPageContextSchema(
      {
        pageId: current.pageId,
        pageName: current.pageName,
        config: current.config,
        events: current.events,
        apis: current.apis,
        variables: current.variables,
        dicts: current.dicts,
        elements: current.elements,
        elementsMap: current.elementsMap,
      },
      config.value?.limits?.maxContextBytes || 128 * 1024,
    );
    if (projection.exceedsLimit && !contextWarningShown) {
      contextWarningShown = true;
      ElMessage.warning('页面内容较大，可能超过服务端上下文限制，AI 结果可能不完整。');
    }
    return projection.schema;
  }

  /** 从 request 抛出的错误里取业务码（信封可能在 response.data 或 data 上） */
  function errorCodeOf(error: unknown): number | undefined {
    const cause = error as
      { code?: unknown; data?: { code?: number }; response?: { data?: { code?: number } } } | undefined;
    const envelope = cause?.response?.data ?? cause?.data;
    if (typeof envelope?.code === 'number') return envelope.code;
    return typeof cause?.code === 'number' ? cause.code : undefined;
  }

  /** 普通接口失败 → 聊天组件的统一错误通道（`AiChat` 只认 AiStreamApiError 的 stage / code） */
  function toPlanError(error: unknown, fallbackMessage: string): AiStreamApiError {
    if (error instanceof AiStreamApiError) return error;
    // 业务失败由 request 抛的是 AxiosResponse 的浅拷贝（信封在 response.data / data 里），
    // 网络层失败才是普通 Error，所以逐层取 code 与 message
    const cause = error as
      | {
          code?: unknown;
          message?: string;
          data?: { code?: number; message?: string };
          response?: { data?: { code?: number; message?: string } };
        }
      | undefined;
    const envelope = cause?.response?.data ?? cause?.data;
    const code = typeof envelope?.code === 'number' ? envelope.code : 5000;
    return new AiStreamApiError(
      code === 1100 ? '规划已过期，请重新发送' : envelope?.message || cause?.message || fallbackMessage,
      {
        code,
        stage: 'preflight',
        retryable: code === 1200 || code === 5000,
      },
    );
  }

  /**
   * 组合 / 业务组件不在静态清单里，本地校验需要它们（生成结果里可能出现），
   * 否则会被判成 unknown_type。列表拉不到只影响这类组件能否通过校验，不阻断 AI 主链路。
   */
  async function ensureDynamicComponentTypes(): Promise<void> {
    const composite = usePublishedComponents('composite');
    const business = usePublishedComponents('business');
    try {
      await Promise.all([composite.load(), business.load()]);
    } catch {
      // 拉取失败按空列表处理，下次规划会重试（usePublishedComponents 失败不缓存）
    }
    registerAiComponentTypes([...composite.list.value, ...business.list.value]);
  }

  /**
   * P1 先规划后生成：先同步拿 Plan，用户确认后再走 `/ai/page/generate` 的 SSE。
   * 快照在规划时抓取，生成 / 校验 / 应用都以它为基准——用户可能改完 Plan 隔一会儿才确认。
   */
  async function requestPlan(
    payload: PagePlanRequest,
    requestContext: { signal: AbortSignal },
  ): Promise<AiChatPlanSession | null> {
    // componentCatalog 不再随请求下发：传了会严格约束模型选型，交给后端自动补全；
    // 本地校验另用动态组件白名单兜底
    await ensureDynamicComponentTypes();
    const captured: RequestContextSnapshot = takeSnapshot();
    snapshot = captured;
    let planResult: PagePlanVO;
    try {
      planResult = await createPagePlanApi(
        {
          ...payload,
          ...(conversationId.value ? { conversationId: conversationId.value } : {}),
          context: {
            ...(captured.pageId ? { pageId: captured.pageId } : {}),
            // 模块归属参与后端知识检索过滤；页面详情里才有，不写进 PageSchema
            ...(pageStore.moduleId ? { moduleId: String(pageStore.moduleId) } : {}),
            pageSchema: buildContext(captured),
            locale: 'zh-CN',
          },
        },
        requestContext.signal,
      );
    } catch (error) {
      if (requestContext.signal.aborted) {
        throw new AiStreamApiError('已停止生成', { code: 0, stage: 'aborted' });
      }
      throw toPlanError(error, '规划失败，请重试');
    }

    const planId = planResult.planId;
    return {
      plan: planResult,
      generate: (plan, context) => generateFromPlan(planId, plan, captured, context),
      reject: () => rejectPagePlanApi(planId).then(() => undefined),
    };
  }

  function planRequest(content: string, requestContext: { signal: AbortSignal }) {
    return requestPlan({ message: content }, requestContext);
  }

  /** 用户补充 openQuestions 答案 / 其他要求后重新规划，生成仍以本次快照为准 */
  function replanRequest(payload: AiChatReplanPayload, requestContext: { signal: AbortSignal }) {
    return requestPlan(
      {
        planId: payload.planId,
        basePlan: payload.basePlan,
        answers: payload.answers,
        feedback: payload.feedback,
      },
      requestContext,
    );
  }

  /**
   * 确认（整份覆盖）后生成。
   * 只有 1100（草稿过期 / 不存在）可以降级成「带 plan 继续」——plan 本身仍然有效；
   * 1002 / 5000 这类失败必须抛回错误通道，否则会被 SSE 的失败盖住，用户看不到真实原因。
   */
  async function* generateFromPlan(
    planId: string,
    plan: PagePlan,
    captured: RequestContextSnapshot,
    context: { signal: AbortSignal },
  ): AsyncIterable<AiStreamEvent> {
    snapshot = captured;
    let effectivePlanId: string | undefined = planId;
    try {
      await confirmPagePlanApi(planId, plan, context.signal);
    } catch (error) {
      if (context.signal.aborted) {
        throw new AiStreamApiError('已停止生成', { code: 0, stage: 'aborted' });
      }
      if (errorCodeOf(error) !== 1100) {
        throw toPlanError(error, '规划确认失败，请重试');
      }
      effectivePlanId = undefined;
    }

    const heartbeatSeconds = config.value?.stream?.heartbeatSeconds || 15;
    yield* streamAiChatEvents(
      {
        ...(effectivePlanId ? { planId: effectivePlanId } : {}),
        plan,
        ...(conversationId.value ? { conversationId: conversationId.value } : {}),
        ...(captured.pageId ? { pageId: captured.pageId } : {}),
        pageSchema: buildContext(captured),
        locale: 'zh-CN',
      },
      {
        accessToken: getAccessToken() || '',
        streamUrl: resolveAiPageGenerateUrl(import.meta.env.VITE_BASE_URL || '/api'),
        signal: context.signal,
        // 心跳默认 15s；空闲超时留 2~3 个心跳的余量
        idleTimeoutMs: Math.max(30_000, heartbeatSeconds * 3000),
      },
    );
  }

  /**
   * 校验模型结果。基于发送时抓的快照而不是当前 store：
   * 生成过程中用户可能继续编辑画布，diff 必须和请求里的上下文对得上。
   */
  function validateResult(done: AiStreamDone): AiChatValidationResult {
    const current = snapshot || takeSnapshot();
    if (!done.result?.schema) {
      return {
        validation: {
          ok: false,
          errors: [{ level: 'error', code: 'empty_schema', message: '模型没有返回页面结构' }],
          warnings: [],
        },
      };
    }
    const prepared = prepareAiPageSchema(done.result.schema, toValidationContext(current));
    return {
      // 后端校验（MISSING_RESOURCE / UNKNOWN_COMPONENT…）与本地结构归一合并；任一报错都禁止应用
      validation: mergeBackendValidation(prepared.validation, done),
      ...(prepared.schema ? { schema: prepared.schema as unknown as Record<string, unknown> } : {}),
    };
  }

  /**
   * 应用归一化结果：整页替换，接口只增不改。
   * 规划接口只接受整页 pageSchema（没有 selectedElementId），返回值也是整页，
   * 所以不能按选区做子树合并——否则模型对选区外的调整会被丢掉。
   */
  async function applyHandler(payload: AiChatApplyPayload) {
    const schema = payload.schema as unknown as Partial<AiPageSchemaResult> | undefined;
    if (!schema || !Array.isArray(schema.elements) || !schema.elementsMap) {
      return { ok: false, message: '结果结构不完整，无法应用' };
    }
    if (payload.truncated) return { ok: false, message: '结果被截断，不能应用' };

    editorStore.applyPageSchema({
      elements: schema.elements,
      elementsMap: schema.elementsMap,
      apis: schema.apis || {},
    });
    return { ok: true };
  }

  function handleMeta(meta: AiStreamMeta) {
    conversationId.value = meta.conversationId;
    if (meta.scene) conversationScene.value = meta.scene;
  }

  /** 流失败：1002 借普通接口触发一次 token 刷新；1100 丢弃失效会话 */
  function handleStreamError(error: unknown) {
    const apiError = error as AiStreamApiError | undefined;
    if (!apiError || apiError.stage === 'aborted') return;
    if (apiError.conversationId) conversationId.value = apiError.conversationId;
    if (apiError.code === 1002) {
      // 1002 说明这条流请求的令牌已过期：借普通接口走一遍换牌。
      // 刷新成功才提示重发；刷新彻底失败由全局过期处理器（确认框 / 跳登录）收尾，这里不重复提示。
      void getAiConfigApi()
        .then(() => ElMessage.warning('登录已过期，请重新发送。'))
        .catch(() => undefined);
      return;
    }
    if (apiError.code === 1100) {
      resetConversation();
      ElMessage.info('原会话不存在或已删除，已切换到新会话。');
    }
  }

  /** 清空当前会话（新建 / 删除 / 切页时调用）；下一条消息由 meta 回填新的 conversationId */
  function resetConversation() {
    conversationId.value = '';
    conversationScene.value = '';
    snapshot = null;
  }

  /** 打开历史会话：沿用它的 conversationId 与 scene */
  function setConversation(id: string, conversationSceneValue: string) {
    conversationId.value = id;
    conversationScene.value = conversationSceneValue || '';
  }

  return {
    config,
    configState,
    disabled,
    disabledReason,
    contextHint,
    scene,
    conversationId,
    conversationScene,
    ensureConfig,
    planRequest,
    replanRequest,
    validateResult,
    applyHandler,
    handleMeta,
    handleStreamError,
    resetConversation,
    setConversation,
  };
}
