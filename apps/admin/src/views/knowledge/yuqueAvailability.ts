import { ref } from 'vue';
import type { YuqueStatus } from '@/api';
import { getYuqueStatusApi } from '@/api';

export const YUQUE_UNAVAILABLE_HINT = '语雀未启用或未配置，请联系管理员开启后再使用。';

/**
 * 与 Confluence 各自独立判断：两个来源的配置项完全不同（语雀是 base-url + cookie，
 * Confluence 是 token），合并成一个「外部文档源」开关会让任一方故障连带锁死另一方。
 */
const unavailable = ref(false);
const unavailableReason = ref('');
const status = ref<YuqueStatus | null>(null);
let statusRequest: Promise<YuqueStatus | null> | null = null;

export const yuqueUnavailable = unavailable;
/** 后端给出的中文原因（configured=false 时），原样展示；缺失才用兜底文案 */
export const yuqueUnavailableReason = unavailableReason;
/** 当前同步的知识库 / 目录，用于在按钮旁显示「当前库」 */
export const yuqueStatus = status;

export function markYuqueUnavailable(reason?: string): void {
  unavailable.value = true;
  if (reason) unavailableReason.value = reason;
}

/**
 * 只读探测：打开文档页时调一次。失败（接口尚未部署 / 网络故障）不改变入口状态，
 * 留给首次调用按 1205 识别，避免探测故障把正常入口也锁死。
 */
export function loadYuqueStatus(force = false): Promise<YuqueStatus | null> {
  if (statusRequest && !force) return statusRequest;
  statusRequest = getYuqueStatusApi()
    .then((value) => {
      status.value = value;
      unavailable.value = !value.enabled || !value.configured;
      unavailableReason.value = value.reason || '';
      return value;
    })
    .catch(() => {
      statusRequest = null;
      return null;
    });
  return statusRequest;
}
