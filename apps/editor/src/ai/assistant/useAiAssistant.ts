/**
 * 编辑器 AI 助手的业务侧：能力探测、场景推导、请求组装、结果校验与应用。
 *
 * 传输细节在 `@free-code/ai` 的 `streamAiChatEvents`；这里只负责把编辑器上下文
 * （页面结构 / 选中元素 / 组件清单）装进请求，并把模型结果归一成可应用的结构。
 */
import { computed, ref, shallowRef } from 'vue';
import { ElMessage } from 'element-plus';
import type {
  AiChatApplyPayload,
  AiChatMessage,
  AiChatValidationResult,
  AiStreamApiError,
  AiStreamDone,
  AiStreamEvent,
  AiStreamMeta,
  AiStreamRequest,
} from '@free-code/ai';
import { streamAiChatEvents } from '@free-code/ai/stream';
import { useEditorStore, usePageStore, useUserStore } from '@free-code/store';
import type { ApiDefinition, ComItemType, ComponentEntryType } from '@free-code/types';
import { getAccessToken } from '@free-code/utils';
import { getAiConfigApi, type AiApi } from '@/api';
import {
  buildAiPageContextSchema,
  prepareAiPageSchema,
  type AiPageSchemaResult,
  type AiPageSchemaContext,
} from '../pageSchema';
import { AI_SCHEMA_CONTRACT, aiComponentCatalog, getAiComponentName } from '../registry';
import { describeAvailableScenes } from '@free-code/ai/scenes';
import { applyScopedPageSchema } from '../applyScope';

export type AiAssistantScene = 'page_generate' | 'page_modify';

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
  scene: AiAssistantScene;
  elements: ComItemType[];
  elementsMap: Record<string, ComponentEntryType>;
  apis: Record<string, ApiDefinition>;
  selectedElementId?: string;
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

  /** 已有会话沿用创建时的 scene（后端要求一致）；没有会话时按当前页是否为空推导 */
  const scene = computed<AiAssistantScene>(() => {
    if (conversationScene.value === 'page_generate' || conversationScene.value === 'page_modify') {
      return conversationScene.value;
    }
    return pageStore.elements.length ? 'page_modify' : 'page_generate';
  });

  const sceneAvailable = computed(() => Boolean(config.value?.scenes?.some((item) => item.code === scene.value)));

  /**
   * 会话创建时的 scene 决定后续每条请求的 scene（后端要求一致，不一致返回 1200）。
   * 历史列表不按场景过滤，其它功能（接口配置 / Mock / 文案…）建的会话也会出现在这里，
   * 这类会话只能看历史，不能续聊——续聊必然 1200，不如提前把输入框禁掉并说明原因。
   */
  const conversationSceneUnsupported = computed(
    () =>
      Boolean(conversationScene.value) &&
      conversationScene.value !== 'page_generate' &&
      conversationScene.value !== 'page_modify',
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
    return `将只修改选中元素：${getAiComponentName(selected.type)}（其余部分保持不变）`;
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
    const selectedElementId = editorStore.selectedElement?.id;
    return {
      pageId: pageStore.pageId,
      pageName: pageStore.pageName,
      scene: scene.value,
      elements: pageStore.elements,
      elementsMap: pageStore.elementsMap,
      apis: pageStore.apis || {},
      ...(selectedElementId ? { selectedElementId } : {}),
    };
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

  function buildContext(): Record<string, unknown> {
    const projection = buildAiPageContextSchema(
      {
        pageId: pageStore.pageId,
        pageName: pageStore.pageName,
        config: pageStore.config,
        events: pageStore.events,
        apis: pageStore.apis || {},
        variables: pageStore.variables || [],
        dicts: pageStore.dicts || [],
        elements: pageStore.elements,
        elementsMap: pageStore.elementsMap,
      },
      config.value?.limits?.maxContextBytes || 128 * 1024,
    );
    if (projection.exceedsLimit && !contextWarningShown) {
      contextWarningShown = true;
      ElMessage.warning('页面内容较大，可能超过服务端上下文限制，AI 结果可能不完整。');
    }
    return projection.schema;
  }

  /** 组装并返回 SSE 事件流；`AiChat` 在每次发送时调用 */
  function streamRequest(content: string, requestContext: { signal: AbortSignal }): AsyncIterable<AiStreamEvent> {
    snapshot = takeSnapshot();
    const current = snapshot;
    const request: AiStreamRequest = {
      ...(conversationId.value ? { conversationId: conversationId.value } : {}),
      scene: current.scene,
      message: content,
      ...(current.pageId ? { pageId: current.pageId } : {}),
      context: {
        pageSchema: buildContext(),
        ...(current.selectedElementId ? { selectedElementId: current.selectedElementId } : {}),
        componentCatalog: aiComponentCatalog,
        schemaContract: AI_SCHEMA_CONTRACT,
        locale: 'zh-CN',
      },
    };
    const heartbeatSeconds = config.value?.stream?.heartbeatSeconds || 15;
    return streamAiChatEvents(request, {
      accessToken: getAccessToken() || '',
      apiBaseURL: import.meta.env.VITE_BASE_URL || '/api',
      signal: requestContext.signal,
      // 心跳默认 15s；空闲超时留 2~3 个心跳的余量
      idleTimeoutMs: Math.max(30_000, heartbeatSeconds * 3000),
    });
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
      validation: prepared.validation,
      ...(prepared.schema ? { schema: prepared.schema as unknown as Record<string, unknown> } : {}),
    };
  }

  /**
   * 应用归一化结果：有选中元素时只替换它的子树（选区外改动忽略），否则整页替换；
   * 接口始终只增不改。
   */
  async function applyHandler(payload: AiChatApplyPayload) {
    const schema = payload.schema as unknown as Partial<AiPageSchemaResult> | undefined;
    if (!schema || !Array.isArray(schema.elements) || !schema.elementsMap) {
      return { ok: false, message: '结果结构不完整，无法应用' };
    }
    if (payload.truncated) return { ok: false, message: '结果被截断，不能应用' };

    const scopedId = snapshot?.scene === 'page_modify' ? snapshot.selectedElementId : undefined;
    if (scopedId) {
      const scoped = applyScopedPageSchema({
        currentElements: pageStore.elements,
        currentElementsMap: pageStore.elementsMap,
        incomingElements: schema.elements,
        incomingElementsMap: schema.elementsMap,
        rootId: scopedId,
      });
      if (!scoped.ok) return { ok: false, message: scoped.message };
      editorStore.applyPageSchema({
        elements: scoped.elements,
        elementsMap: scoped.elementsMap,
        apis: schema.apis || {},
        keepSelection: true,
      });
      ElMessage.info('已只应用选中组件的修改，其余部分保持不变');
      return { ok: true };
    }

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
    streamRequest,
    validateResult,
    applyHandler,
    handleMeta,
    handleStreamError,
    resetConversation,
    setConversation,
  };
}
