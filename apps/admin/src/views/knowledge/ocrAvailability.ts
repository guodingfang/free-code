import { ref } from 'vue';
import type { OcrStatus } from '@/api';
import { getOcrStatusApi } from '@/api';

/** 1203 = OCR 未启用 / 未配置 / 引擎未就绪：置灰入口，不要引导重试 */
export const OCR_UNAVAILABLE_CODE = 1203;
/** 1204 = 上游超时 / 限流：可重试 */
export const OCR_UPSTREAM_CODE = 1204;

export const OCR_UNAVAILABLE_HINT = 'OCR 未启用或引擎不可达，请联系管理员检查服务端配置。';

/**
 * OCR 可用性：进上传页拉一次，后端侧缓存 30 秒，这里也缓存一次探测结果。
 * `configured` 与 `reachable` 任一为 false 就要置灰图片 / 扫描件入口 ——
 * 否则用户传完几十页扫描件才收到 1203，白等一场。
 */
const status = ref<OcrStatus | null>(null);
const unavailable = ref(false);
const unavailableReason = ref('');
let statusRequest: Promise<OcrStatus | null> | null = null;

export const ocrStatus = status;
export const ocrUnavailable = unavailable;
/** 后端给出的原因，原样展示；缺失才用兜底文案 */
export const ocrUnavailableReason = unavailableReason;

export function markOcrUnavailable(reason?: string): void {
  unavailable.value = true;
  if (reason) unavailableReason.value = reason;
}

/** 失败（接口未部署 / 网络故障）不改变入口状态，留给首次上传按 1203 识别 */
export function loadOcrStatus(force = false): Promise<OcrStatus | null> {
  if (statusRequest && !force) return statusRequest;
  statusRequest = getOcrStatusApi()
    .then((value) => {
      status.value = value;
      unavailable.value = !value.enabled || !value.configured || !value.reachable;
      unavailableReason.value = value.reason || '';
      return value;
    })
    .catch(() => {
      statusRequest = null;
      return null;
    });
  return statusRequest;
}

/** 前端预校验用：没探测到就不要瞎猜上限 */
export function ocrImageMaxBytes(): number | undefined {
  return status.value?.maxImageBytes;
}

/** `pageMarkers=false` 时切块没有页码，前端不要显示「跳到第 N 页」 */
export function ocrSupportsPageMarkers(): boolean {
  return status.value?.pageMarkers !== false;
}
