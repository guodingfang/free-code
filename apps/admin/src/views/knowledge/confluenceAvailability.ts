import { ref } from 'vue';
import { getConfluenceStatusApi, type ConfluenceStatus } from '@/api';

export const CONFLUENCE_UNAVAILABLE_HINT = 'Confluence 未启用或未配置，请联系管理员开启后再使用。';

/** 可用性探测 / 1201 命中后本会话禁用入口，避免用户反复点开同一个失败 */
const unavailable = ref(false);
const unavailableReason = ref('');
const allowedHosts = ref<string[]>([]);
let statusRequest: Promise<ConfluenceStatus | null> | null = null;

export const confluenceUnavailable = unavailable;
/** 后端给出的中文原因（configured=false 时），可直接放进 tooltip */
export const confluenceUnavailableReason = unavailableReason;
export const confluenceAllowedHosts = allowedHosts;

export function markConfluenceUnavailable(reason?: string): void {
  unavailable.value = true;
  if (reason) unavailableReason.value = reason;
}

/**
 * 只读探测：打开文档页时调一次。失败（例如后端尚未部署该接口）不改变入口状态，
 * 留给首次调用按 1201 识别，避免探测故障把正常入口也锁死。
 */
export function loadConfluenceStatus(force = false): Promise<ConfluenceStatus | null> {
  if (statusRequest && !force) return statusRequest;
  statusRequest = getConfluenceStatusApi()
    .then((status) => {
      unavailable.value = !status.enabled || !status.configured;
      unavailableReason.value = status.reason || '';
      allowedHosts.value = status.allowedHosts ?? [];
      return status;
    })
    .catch(() => {
      statusRequest = null;
      return null;
    });
  return statusRequest;
}
