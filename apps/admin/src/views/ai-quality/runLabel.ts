/**
 * 趋势图 x 轴标签。
 *
 * 抽成不依赖 `@/api` 的纯模块：测试侧 `@/*` 指向 editor，
 * 这里一旦 import 类型就会把 editor 依赖拖进 `typecheck:tests`。
 */

/** 只需要 runId，用结构类型收窄入参，AiEvalApi.DriftTrendPoint 也满足 */
export interface RunLabelSource {
  runId?: string | null;
}

/**
 * `runId` 形如 `2026-11-21-145746`。
 *
 * 老实现靠 `generatedAt` 取日期，而入库前的 run 该字段为 null —— 于是回落成**完整 runId**，
 * 8 个标签必然重叠。这里始终从 runId 拆日期与时间；同一天多次运行时只显示时分。
 * 完整 runId 放 tooltip。
 */
export function toRunLabel(point: RunLabelSource, sameDay = false): string {
  const runId = String(point.runId ?? '');
  const parts = runId.split('-');
  if (parts.length < 4) return runId;
  const date = `${parts[1]}-${parts[2]}`;
  const clock = parts[3];
  if (!date || clock.length < 6) return runId;
  const time = `${clock.slice(0, 2)}:${clock.slice(2, 4)}`;
  return sameDay ? time : `${date} ${time}`;
}

/** 一组趋势点是否同一天：同一天时 x 轴只留时分更易读 */
export function isSameRunDay(points: RunLabelSource[]): boolean {
  const days = new Set(
    points
      .map((point) =>
        String(point.runId ?? '')
          .split('-')
          .slice(0, 3)
          .join('-'),
      )
      .filter(Boolean),
  );
  return days.size === 1;
}

const pad = (value: number) => String(value).padStart(2, '0');

/**
 * 基线生成时间。
 *
 * 后端把 `generatedAt` 从「本地时间字符串」改成了 ISO（`2026-11-23T00:48:45.115Z`），
 * 直接拼到页面上就是 `2026-11-23T00:48:45.115Z`。这里统一成本地 `YYYY-MM-DD HH:mm`。
 */
export function toRunTimeLabel(value?: string | null): string {
  if (!value) return '';
  if (!value.includes('T')) return value.slice(0, 16).replace('T', ' ');
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
