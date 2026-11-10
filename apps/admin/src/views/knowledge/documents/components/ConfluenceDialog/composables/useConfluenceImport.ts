import { computed, onUnmounted, reactive, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import { ApiError } from '@free-code/utils';
import {
  importConfluencePageApi,
  isConfluenceConflictError,
  isConfluenceUnavailableError,
  syncConfluenceSpaceApi,
  type ConfluenceSyncResult,
} from '@/api';
import { DOC_TYPE_LABEL, SENSITIVITY_LABEL } from '../../../../constants';
import {
  CONFLUENCE_UNAVAILABLE_HINT,
  confluenceAllowedHosts,
  markConfluenceUnavailable,
} from '../../../../confluenceAvailability';
import { announceImportResult } from '../../../importResult';
import { describeKnowledgeError } from '../../../requestError';
import { createConfluenceForm, formatElapsed, SPACE_KEY_PATTERN, type ConfluenceMode } from '../constants';

interface UseConfluenceImportOptions {
  visible: () => boolean;
  onSaved: () => void;
  onClose: () => void;
}

/** Confluence 单页导入与空间同步的请求编排：空间同步是同步接口，可能跑几分钟，期间锁住弹窗 */
export function useConfluenceImport(options: UseConfluenceImportOptions) {
  const mode = ref<ConfluenceMode>('page');
  const submitting = ref(false);
  const syncing = ref(false);
  const syncConflict = ref(false);
  const errorText = ref('');
  const result = ref<ConfluenceSyncResult | null>(null);
  const elapsed = ref(0);
  /** 当前请求携带的 start，用于同步中提示是「从头」还是「续扫」 */
  const activeStart = ref(0);
  const form = reactive(createConfluenceForm());

  const busy = computed(() => submitting.value || syncing.value);

  const resetForm = () => {
    Object.assign(form, createConfluenceForm());
  };

  watch(options.visible, (visible) => {
    if (!visible) return;
    mode.value = 'page';
    submitting.value = false;
    syncing.value = false;
    syncConflict.value = false;
    errorText.value = '';
    result.value = null;
    elapsed.value = 0;
    activeStart.value = 0;
    resetForm();
  });

  // 1103 只和当前空间有关：改了 spaceKey 就允许重试，不必重开弹窗
  watch(
    () => form.spaceKey,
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

  /** 只做前置提示，不拦截提交：最终判定仍以服务端 1001 为准 */
  const pageUrlHostWarning = computed(() => {
    const raw = form.pageUrl.trim();
    if (!raw || !confluenceAllowedHosts.value.length) return '';
    try {
      const host = new URL(raw).hostname.toLowerCase();
      const allowed = confluenceAllowedHosts.value.some((item) => item.toLowerCase() === host);
      return allowed ? '' : `域名 ${host} 不在允许列表（${confluenceAllowedHosts.value.join('、')}），后端会拒绝导入。`;
    } catch {
      return '';
    }
  });

  const metadataPayload = () => ({
    ...(form.moduleId ? { moduleId: form.moduleId } : {}),
    docType: form.docType,
    sensitivity: form.sensitivity,
    ...(normalizeTags().length ? { tags: normalizeTags() } : {}),
  });

  /** 后端已拆码：1201 功能不可用（禁用入口），1202 上游失败（可重试），1200 其它业务失败 */
  const confluenceErrorMessage = (error: unknown) => {
    if (isConfluenceUnavailableError(error)) {
      markConfluenceUnavailable(error instanceof ApiError ? error.message : undefined);
      return error instanceof ApiError ? error.message : CONFLUENCE_UNAVAILABLE_HINT;
    }
    return describeKnowledgeError(error);
  };

  const submitPage = async () => {
    const pageId = form.pageId.trim();
    const pageUrl = form.pageUrl.trim();
    if (!pageId && !pageUrl) {
      ElMessage.warning('请填写页面 ID 或页面链接');
      return;
    }
    if (pageId && !/^\d{1,32}$/.test(pageId)) {
      ElMessage.warning('页面 ID 必须是 1–32 位数字');
      return;
    }
    errorText.value = '';
    submitting.value = true;
    try {
      const imported = await importConfluencePageApi({
        ...(pageId ? { pageId } : { pageUrl }),
        ...metadataPayload(),
      });
      announceImportResult(imported);
      options.onSaved();
      options.onClose();
    } catch (error) {
      errorText.value = confluenceErrorMessage(error);
    } finally {
      submitting.value = false;
    }
  };

  const submitSync = async (start = 0) => {
    const spaceKey = form.spaceKey.trim();
    if (!SPACE_KEY_PATTERN.test(spaceKey)) {
      ElMessage.warning('空间 Key 必填，只能包含字母、数字和 _ ~ . -，最长 64 位');
      return;
    }
    if (!Number.isFinite(form.limit) || form.limit < 1 || form.limit > 200) {
      ElMessage.warning('本次上限必须在 1–200 之间');
      return;
    }
    errorText.value = '';
    result.value = null;
    activeStart.value = start;
    syncing.value = true;
    startTimer();
    try {
      result.value = await syncConfluenceSpaceApi({
        spaceKey,
        ...(form.label.trim() ? { label: form.label.trim() } : {}),
        limit: form.limit,
        ...(start > 0 ? { start } : {}),
        ...metadataPayload(),
        failFast: form.failFast,
        archiveMissing: form.archiveMissing,
      });
      options.onSaved();
    } catch (error) {
      if (isConfluenceConflictError(error)) {
        syncConflict.value = true;
        errorText.value = `${describeKnowledgeError(error)}；请等待当前任务结束后再试。`;
      } else if (isConfluenceUnavailableError(error)) {
        markConfluenceUnavailable(error instanceof ApiError ? error.message : undefined);
        errorText.value = error instanceof ApiError ? error.message : CONFLUENCE_UNAVAILABLE_HINT;
      } else if (error instanceof ApiError) {
        // 1200（failFast 中断）与 1202 的 message 已带「已处理 N 页」或脱敏原因，直接展示
        errorText.value = error.message;
      } else {
        errorText.value = `${describeKnowledgeError(error)}；如为网络中断或超时，同步可能仍在后台执行，请刷新列表或在「任务记录」查看 confluence_sync。`;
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
    if (syncConflict.value) return '该空间已有同步任务正在执行，请稍后重试';
    if (mode.value === 'page') {
      return `当前设置：${DOC_TYPE_LABEL[form.docType]} · ${SENSITIVITY_LABEL[form.sensitivity]}`;
    }
    return '同步结果会展示部分成功、失败明细与续扫游标';
  });

  return {
    mode,
    submitting,
    syncing,
    syncConflict,
    errorText,
    result,
    elapsed,
    activeStart,
    form,
    busy,
    pageUrlHostWarning,
    footerHint,
    submitPage,
    submitSync,
    close,
  };
}

export type ConfluenceImportState = ReturnType<typeof useConfluenceImport>;
