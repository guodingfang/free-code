import { onUnmounted, ref } from 'vue';
import { getTaskDetailApi } from '@/api';
export { resolvePageCount } from './pageCount';
import type { KnowledgeTaskItem } from '@/api';

/** 后端实测单页 2–3 秒，8 页扫描件 20–30 秒；间隔 3 秒既能看进度又不至于压垮服务 */
export const OCR_POLL_INTERVAL_MS = 3000;
/** 上限 5 分钟：超过就停轮询并让用户去任务记录看，而不是无限转圈 */
export const OCR_POLL_MAX_MS = 5 * 60 * 1000;

export interface OcrTaskSnapshot {
  status: KnowledgeTaskItem['status'];
  progress: number;
  stage: string;
  lastError: string;
}

const toSnapshot = (task: KnowledgeTaskItem): OcrTaskSnapshot => ({
  status: task.status,
  progress: task.progress,
  stage: task.stage,
  lastError: task.lastError,
});

export type OcrPollOutcome = 'succeeded' | 'failed' | 'timeout' | 'cancelled';

/**
 * 异步 OCR 任务轮询：`succeeded` 之后由调用方刷新文档详情（version 会从 0 变 1）。
 * 只轮询、不改文档状态；卸载或弹框关闭时务必 `stop()`，否则定时器会一直留着。
 */
export function createOcrTaskWatcher() {
  const taskId = ref('');
  const snapshot = ref<OcrTaskSnapshot | null>(null);
  const polling = ref(false);
  let timer: number | undefined;
  let startedAt = 0;

  const stopTimer = () => {
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timer = undefined;
    }
  };

  const stop = () => {
    stopTimer();
    polling.value = false;
  };

  const watchTask = (id: string, onDone: (outcome: OcrPollOutcome, task: OcrTaskSnapshot | null) => void) => {
    stop();
    if (!id) return;
    taskId.value = id;
    snapshot.value = null;
    polling.value = true;
    startedAt = Date.now();

    const tick = async () => {
      let task: KnowledgeTaskItem | null;
      try {
        task = await getTaskDetailApi(id);
      } catch {
        // 单次失败不算终态：后端可能只是瞬时抖动，继续下一轮
        task = null;
      }
      if (!polling.value) return;
      if (task) {
        snapshot.value = toSnapshot(task);
        if (task.status === 'succeeded') {
          stop();
          onDone('succeeded', snapshot.value);
          return;
        }
        if (task.status === 'failed' || task.status === 'cancelled') {
          stop();
          onDone(task.status === 'failed' ? 'failed' : 'cancelled', snapshot.value);
          return;
        }
      }
      if (Date.now() - startedAt >= OCR_POLL_MAX_MS) {
        stop();
        onDone('timeout', snapshot.value);
        return;
      }
      timer = window.setTimeout(() => void tick(), OCR_POLL_INTERVAL_MS);
    };

    void tick();
  };

  onUnmounted(stop);

  return { taskId, snapshot, polling, watchTask, stop };
}
