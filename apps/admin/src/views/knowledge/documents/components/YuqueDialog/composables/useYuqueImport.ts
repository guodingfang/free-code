import { computed, onUnmounted, reactive, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import { ApiError } from '@free-code/utils';
import {
  importYuqueDocApi,
  isYuqueConflictError,
  isYuqueUnavailableError,
  syncYuqueApi,
  type YuqueSyncResult,
} from '@/api';
import { DOC_TYPE_LABEL, SENSITIVITY_LABEL } from '../../../../constants';
import { markYuqueUnavailable, YUQUE_UNAVAILABLE_HINT, yuqueStatus } from '../../../../yuqueAvailability';
import { announceImportResult } from '../../../importResult';
import { describeKnowledgeError } from '../../../requestError';
import { createYuqueForm, formatElapsed, resolveDocKey, YUQUE_SYNC_MAX_LIMIT, type YuqueMode } from '../constants';
import {
  EMPTY_YUQUE_TOTALS,
  mergeYuqueBatch,
  nextYuqueStart,
  yuqueSyncOutcome,
  type YuqueSyncTotals,
} from '../yuqueSyncProgress';

interface UseYuqueImportOptions {
  visible: () => boolean;
  onSaved: () => void;
  onClose: () => void;
}

/** 语雀单篇导入与子树同步：同步按 nextStart 自动续扫到不截断，期间锁住弹窗 */
export function useYuqueImport(options: UseYuqueImportOptions) {
  const mode = ref<YuqueMode>('doc');
  const submitting = ref(false);
  const syncing = ref(false);
  const syncConflict = ref(false);
  const errorText = ref('');
  const totals = ref<YuqueSyncTotals>({ ...EMPTY_YUQUE_TOTALS });
  const elapsed = ref(0);
  const form = reactive(createYuqueForm());

  const busy = computed(() => submitting.value || syncing.value);
  const outcome = computed(() => yuqueSyncOutcome(totals.value));
  /** 跨批累计进度：scanned 是单批的，直接显示会停在 limit 上 */
  const progressText = computed(() => {
    const { scanned, total } = totals.value;
    return total > 0 ? `已处理 ${scanned} / 共 ${total}` : `已处理 ${scanned}`;
  });

  const resetForm = () => {
    Object.assign(form, createYuqueForm());
  };

  watch(options.visible, (visible) => {
    if (!visible) return;
    mode.value = 'doc';
    submitting.value = false;
    syncing.value = false;
    syncConflict.value = false;
    errorText.value = '';
    totals.value = { ...EMPTY_YUQUE_TOTALS };
    elapsed.value = 0;
    resetForm();
  });

  // 1103 只和知识库有关：换库或重开弹窗即可重试，不必等状态变化
  watch(
    () => form.limit,
    () => {
      syncConflict.value = false;
    },
  );

  let elapsedTimer: number | undefined;
  const startTimer = () => {
    stopTimer();
    elapsed.value = 0;
    elapsedTimer = window.setInterval(() => {
      elapsed.value += 1;
    }, 1000);
  };
  const stopTimer = () => {
    if (elapsedTimer !== undefined) {
      window.clearInterval(elapsedTimer);
      elapsedTimer = undefined;
    }
  };
  onUnmounted(stopTimer);

  const normalizeTags = () => [...new Set(form.tags.map((tag) => tag.trim()).filter(Boolean))];

  const metadataPayload = () => ({
    ...(form.moduleId ? { moduleId: form.moduleId } : {}),
    docType: form.docType,
    sensitivity: form.sensitivity,
    ...(normalizeTags().length ? { tags: normalizeTags() } : {}),
  });

  /** 1205 功能不可用（置灰入口，不引导重试）；1206 上游失败可重试；其余走统一文案 */
  const yuqueErrorMessage = (error: unknown) => {
    if (isYuqueUnavailableError(error)) {
      markYuqueUnavailable(error instanceof ApiError ? error.message : undefined);
      return error instanceof ApiError ? error.message : YUQUE_UNAVAILABLE_HINT;
    }
    return describeKnowledgeError(error);
  };

  const submitDoc = async () => {
    const docUrl = form.docUrl.trim();
    const key = resolveDocKey(form.docKey);
    if (!docUrl && !key.docId && !key.slug) {
      ElMessage.warning('请粘贴语雀文档链接，或填写文档 slug / ID');
      return;
    }
    errorText.value = '';
    submitting.value = true;
    try {
      // docUrl 优先：其解析出的 namespace / slug 会覆盖请求里的同名字段
      const imported = await importYuqueDocApi({
        ...(docUrl ? { docUrl } : key),
        ...metadataPayload(),
      });
      announceImportResult(imported);
      options.onSaved();
      options.onClose();
    } catch (error) {
      errorText.value = yuqueErrorMessage(error);
    } finally {
      submitting.value = false;
    }
  };

  /**
   * 一次点击跑完整棵子树：`truncated=true` 就用 `nextStart` 继续，
   * 不能自己算 `start + limit`——跳过篇目不计入偏移，手算会错位。
   */
  const submitSync = async () => {
    if (!Number.isFinite(form.limit) || form.limit < 1 || form.limit > YUQUE_SYNC_MAX_LIMIT) {
      ElMessage.warning(`本次上限必须在 1–${YUQUE_SYNC_MAX_LIMIT} 之间`);
      return;
    }
    errorText.value = '';
    totals.value = { ...EMPTY_YUQUE_TOTALS };
    syncing.value = true;
    startTimer();
    let start = 0;
    try {
      while (true) {
        const batch: YuqueSyncResult = await syncYuqueApi({
          limit: form.limit,
          ...(start > 0 ? { start } : {}),
          ...metadataPayload(),
          failFast: form.failFast,
        });
        totals.value = mergeYuqueBatch(totals.value, batch);
        options.onSaved();
        const next = nextYuqueStart(batch);
        if (next == null) break;
        start = next;
      }
    } catch (error) {
      if (isYuqueConflictError(error)) {
        syncConflict.value = true;
        errorText.value = `${describeKnowledgeError(error)}；请等待当前任务结束后再试。`;
      } else if (isYuqueUnavailableError(error)) {
        markYuqueUnavailable(error instanceof ApiError ? error.message : undefined);
        errorText.value = error instanceof ApiError ? error.message : YUQUE_UNAVAILABLE_HINT;
      } else if (error instanceof ApiError) {
        // 1200（failFast 中断）与 1206 的 message 已带已处理数或脱敏原因，直接展示
        errorText.value = error.message;
      } else {
        // 后端确认：客户端断开不会中断已在跑的批次，所以超时 / 断流时任务很可能仍在继续
        errorText.value = `${describeKnowledgeError(error)}；服务端可能仍在继续执行，请稍后在「任务记录」查看 yuque_sync。`;
      }
    } finally {
      syncing.value = false;
      stopTimer();
    }
  };

  const close = () => {
    if (!busy.value) options.onClose();
  };

  const footerHint = computed(() => {
    if (syncing.value) return `同步中，已用时 ${formatElapsed(elapsed.value)}`;
    if (syncConflict.value) return '该知识库已有同步任务正在执行，请稍后重试';
    if (mode.value === 'doc') {
      return `当前设置：${DOC_TYPE_LABEL[form.docType]} · ${SENSITIVITY_LABEL[form.sensitivity]}`;
    }
    const namespace = yuqueStatus.value?.namespace;
    return namespace ? `当前库：${namespace}` : '按服务端配置的知识库整库同步';
  });

  return {
    mode,
    submitting,
    syncing,
    syncConflict,
    errorText,
    totals,
    outcome,
    progressText,
    elapsed,
    form,
    busy,
    footerHint,
    submitDoc,
    submitSync,
    close,
  };
}

export type YuqueImportState = ReturnType<typeof useYuqueImport>;
