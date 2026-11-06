import { computed, ref, shallowRef } from 'vue';
import { AiStreamApiError, streamAiChatEvents } from '../stream/chatStream';
import type { AiStreamBody, AiStreamDone } from '../stream/types';
import { describeAvailableScenes, findAiScene, type AiSceneRule } from '../scenes';
import type { AiDraftParser } from '../drafts/types';
import { getAiRuntime, type AiRuntimeConfig } from './runtime';
import type { AiGenerateTurn } from './types';

interface AiGenerateOptions {
  sceneRule: () => AiSceneRule;
  /** 发送时现取：画布/表单在面板打开后仍可能变化 */
  buildContext: () => Record<string, unknown>;
  parse: AiDraftParser;
}

/**
 * 结构化生成场景的公共编排：能力探测、场景匹配、流式状态、结果归一。
 * 传输细节在 `../stream`；业务形状由调用方的 `parse` 负责。
 */
export function useAiGenerate(options: AiGenerateOptions) {
  const config = shallowRef<AiRuntimeConfig | null>(null);
  const configLoaded = ref(false);
  const configError = ref('');
  const loading = ref(false);
  const turn = ref<AiGenerateTurn | null>(null);
  const conversationId = ref('');

  let controller: AbortController | null = null;
  let deltaBuffer = '';
  let deltaTimer: ReturnType<typeof setTimeout> | null = null;
  let pendingConfig: Promise<void> | null = null;

  const scene = computed(() => findAiScene(config.value?.scenes, options.sceneRule()));

  const disabledReason = computed(() => {
    if (configError.value) return configError.value;
    if (!configLoaded.value) return '正在检测 AI 能力…';
    if (!config.value) return 'AI 配置缺失，暂不可用';
    if (!config.value.enabled) return config.value.reason || 'AI 能力未启用';
    if (!scene.value) {
      const available = describeAvailableScenes(config.value.scenes);
      const label = options.sceneRule().label;
      return available ? `AI 服务未开通${label}场景（当前可用：${available}）` : `AI 服务未开通${label}场景`;
    }
    return '';
  });

  const canApply = computed(
    () => turn.value?.status === 'done' && turn.value.value !== null && !turn.value.truncated && !turn.value.error,
  );

  /**
   * 失败不置 configLoaded：否则一次网络抖动就把「AI 不可用」缓存到页面刷新为止，
   * 之后每次打开面板都直接跳过重试，用户只能看到同一句错误。
   */
  const loadConfig = async (force = false): Promise<void> => {
    if (configLoaded.value && !force) return;
    if (pendingConfig) return pendingConfig;
    configError.value = '';
    pendingConfig = getAiRuntime()
      .fetchConfig()
      .then((next) => {
        config.value = next;
        configLoaded.value = true;
      })
      .catch(() => {
        configError.value = 'AI 配置加载失败，请稍后重试';
      })
      .finally(() => {
        pendingConfig = null;
      });
    return pendingConfig;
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
    // 模型按 token 流出，50ms 批量刷一次，避免每帧重渲染整块预览
    deltaTimer = setTimeout(() => {
      deltaTimer = null;
      flushDelta();
    }, 50);
  };

  const applyDone = (current: AiGenerateTurn, done: AiStreamDone) => {
    flushDelta();
    const parsed = options.parse(done);
    current.truncated = Boolean(done.truncated);
    current.value = parsed.value;
    current.warnings = parsed.warnings || [];
    if (!current.content.trim()) current.content = done.result?.content || done.content || '';
    current.reasoningChars = done.reasoningChars || current.reasoningChars;

    if (current.truncated) {
      current.status = parsed.value === null ? 'error' : 'done';
      current.error = 'AI 输出被截断，结果不完整，请重试';
      return;
    }
    current.status = parsed.value === null ? 'error' : 'done';
    current.error = parsed.value === null ? parsed.error || 'AI 没有返回可识别的结果' : '';
  };

  const generate = async (prompt: string) => {
    const message = String(prompt || '').trim();
    if (!message || loading.value || disabledReason.value || !scene.value) return;

    turn.value = {
      prompt: message,
      status: 'streaming',
      content: '',
      reasoningChars: 0,
      value: null,
      warnings: [],
      error: '',
      truncated: false,
    };
    const current = turn.value!;
    deltaBuffer = '';
    loading.value = true;
    controller = new AbortController();

    // 组装请求也放进 try：buildContext 抛错时若不兜住，loading 会永远停在 true，面板再也发不出请求
    try {
      const runtime = getAiRuntime();
      const request: AiStreamBody = {
        ...(conversationId.value ? { conversationId: conversationId.value } : {}),
        scene: scene.value.code || '',
        message,
        context: options.buildContext(),
      };

      for await (const event of streamAiChatEvents(request, {
        accessToken: runtime.accessToken(),
        apiBaseURL: runtime.apiBaseURL || '/api',
        signal: controller.signal,
      })) {
        if (event.type === 'meta') {
          conversationId.value = event.data.conversationId;
        } else if (event.type === 'reasoning') {
          current.reasoningChars += (event.data.content || '').length;
        } else if (event.type === 'delta') {
          queueDelta(event.data.content || '');
        } else if (event.type === 'done') {
          applyDone(current, event.data);
          break;
        }
      }
      if (current.status === 'streaming') {
        flushDelta();
        current.status = 'error';
        current.error = 'AI 未返回完整结果，请重试';
      }
    } catch (error) {
      flushDelta();
      const apiError = error instanceof AiStreamApiError ? error : null;
      if (apiError?.code === 1100) {
        // 会话已失效：丢掉 id，下一次发送自动新建
        conversationId.value = '';
        current.status = 'error';
        current.error = '原会话不存在或已删除，请重新发送。';
      } else if (apiError?.stage === 'aborted') {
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
    controller?.abort();
  };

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
