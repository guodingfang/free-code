import { computed, ref } from 'vue';
import {
  AiStreamApiError,
  streamAiChatEvents,
  type AiStreamDone,
  type AiStreamSceneRequest,
} from '@free-code/ai/stream';
import { getAccessToken } from '@free-code/utils';
import { getAiConfigApi, type AiApi } from '@/api';
import { buildStyleSetAiContext, findStyleSetScene, parseStyleSetAiResult, type StyleSetAiDraft } from './styleSetAi';

/** 一轮生成（一条用户需求 + 对应的模型输出） */
export interface StyleSetAiTurn {
  prompt: string;
  status: 'streaming' | 'done' | 'error' | 'aborted';
  /** 流式正文（模型原始输出，通常是 JSON；用于「生成中」的即时反馈） */
  content: string;
  reasoningChars: number;
  draft: StyleSetAiDraft | null;
  error: string;
  /** done.truncated：结果不完整，只能预览不能应用 */
  truncated: boolean;
}

/**
 * 样式集 AI 生成的状态与请求编排。
 *
 * 场景必须来自 `/ai/config` 的返回（文档要求不要发送未知 scene）。
 * 服务端尚未登记样式集场景时，`disabledReason` 会给出可读原因，入口保持可见但不可发送。
 */
export function useStyleSetAi() {
  const config = ref<AiApi.AiConfig | null>(null);
  const configLoaded = ref(false);
  const configError = ref('');
  const loading = ref(false);
  const turn = ref<StyleSetAiTurn | null>(null);
  const conversationId = ref('');

  let controller: AbortController | null = null;
  let deltaBuffer = '';
  let deltaTimer: ReturnType<typeof setTimeout> | null = null;

  const scene = computed(() => findStyleSetScene(config.value?.scenes));

  const disabledReason = computed(() => {
    if (configError.value) return configError.value;
    if (!configLoaded.value) return '正在检测 AI 能力…';
    if (!config.value) return 'AI 配置缺失，暂不可用';
    if (!config.value.enabled) return config.value.reason || 'AI 能力未启用';
    if (!scene.value) {
      const available = (config.value.scenes || []).map((item) => item.name || item.code).join('、');
      return available ? `AI 服务未开通样式集生成场景（当前可用：${available}）` : 'AI 服务未开通样式集生成场景';
    }
    return '';
  });

  const canApply = computed(() => turn.value?.status === 'done' && !!turn.value.draft && !turn.value.truncated);

  const loadConfig = async (force = false) => {
    if (configLoaded.value && !force) return;
    configLoaded.value = false;
    configError.value = '';
    try {
      config.value = await getAiConfigApi();
    } catch {
      // 传输层错误已由 errorMessageResponseInterceptor 提示，这里只留内联文案
      configError.value = 'AI 配置加载失败，请稍后重试';
    } finally {
      configLoaded.value = true;
    }
  };

  const flushDelta = () => {
    if (deltaTimer) {
      clearTimeout(deltaTimer);
      deltaTimer = null;
    }
    if (turn.value && deltaBuffer) {
      turn.value.content += deltaBuffer;
      deltaBuffer = '';
    }
  };

  const queueDelta = (chunk: string) => {
    deltaBuffer += chunk;
    if (deltaTimer) return;
    // 模型按 token 流出，50ms 批量刷一次，避免每帧都触发整块预览重渲染
    deltaTimer = setTimeout(() => {
      deltaTimer = null;
      flushDelta();
    }, 50);
  };

  const applyDone = (current: StyleSetAiTurn, done: AiStreamDone) => {
    flushDelta();
    const parsed = parseStyleSetAiResult(done);
    current.truncated = Boolean(done.truncated);
    current.draft = parsed.draft;
    if (!current.content.trim()) current.content = done.result?.content || done.content || '';
    if (done.reasoningChars) current.reasoningChars = done.reasoningChars;

    if (current.truncated) {
      current.status = parsed.draft ? 'done' : 'error';
      current.error = 'AI 输出被截断，结果不完整，请重试';
      return;
    }
    current.status = parsed.draft ? 'done' : 'error';
    current.error = parsed.error;
  };

  /** 发送一条需求；带上当前草稿时，后端按「在现有样式集上调整」处理 */
  const generate = async (prompt: string) => {
    const message = String(prompt || '').trim();
    if (!message || loading.value) return;
    if (disabledReason.value || !scene.value) return;

    const previousDraft = turn.value?.draft ?? null;
    turn.value = {
      prompt: message,
      status: 'streaming',
      content: '',
      reasoningChars: 0,
      draft: null,
      error: '',
      truncated: false,
    };
    // 必须读写 ref 上的响应式代理：直接改原始对象不会触发 computed（canApply 会一直停在 false）
    const current = turn.value!;
    deltaBuffer = '';
    loading.value = true;

    controller = new AbortController();
    const request: AiStreamSceneRequest = {
      ...(conversationId.value ? { conversationId: conversationId.value } : {}),
      scene: scene.value.code,
      message,
      context: buildStyleSetAiContext(previousDraft),
    };

    try {
      for await (const event of streamAiChatEvents(request, {
        accessToken: getAccessToken(),
        apiBaseURL: import.meta.env.VITE_BASE_URL || '/api',
        signal: controller.signal,
      })) {
        switch (event.type) {
          case 'meta':
            conversationId.value = event.data.conversationId;
            break;
          case 'reasoning':
            current.reasoningChars += (event.data.content || '').length;
            break;
          case 'delta':
            queueDelta(event.data.content || '');
            break;
          case 'done':
            applyDone(current, event.data);
            break;
          default:
            break;
        }
        if (event.type === 'done') break;
      }
      // 生成器正常结束却没有 done：按失败处理（与 AiChat 的兜底一致）
      if (current.status === 'streaming') {
        flushDelta();
        current.status = 'error';
        current.error = 'AI 未返回完整结果，请重试';
      }
    } catch (error) {
      flushDelta();
      const apiError = error instanceof AiStreamApiError ? error : null;
      if (apiError?.stage === 'aborted') {
        current.status = 'aborted';
      } else {
        current.status = 'error';
        const baseMessage = apiError?.message || (error as Error)?.message || 'AI 请求失败';
        current.error = apiError?.partial ? `${baseMessage}（已生成部分内容）` : baseMessage;
      }
    } finally {
      loading.value = false;
      controller = null;
    }
  };

  const stop = () => {
    if (!controller) return;
    controller.abort();
  };

  /** 清空本次会话（关闭弹框 / 重新开始） */
  const reset = () => {
    stop();
    if (deltaTimer) {
      clearTimeout(deltaTimer);
      deltaTimer = null;
    }
    deltaBuffer = '';
    turn.value = null;
    conversationId.value = '';
  };

  return {
    config,
    configLoaded,
    loading,
    turn,
    scene,
    disabledReason,
    canApply,
    loadConfig,
    generate,
    stop,
    reset,
  };
}
