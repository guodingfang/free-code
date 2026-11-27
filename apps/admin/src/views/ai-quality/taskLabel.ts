/**
 * 评测任务的阶段文案规则。
 *
 * 抽成纯模块（不 import `@/api`）：测试侧 `@/*` 指向 editor，
 * 引了类型就会把整条 editor 依赖拖进 `typecheck:tests`。
 */

/** 与后端 `GET /ai/eval/runs/stages` 同一份枚举 */
export type TaskStage =
  'queued' | 'generate' | 'render' | 'ab_baseline' | 'ab_candidate' | 'ab_decide' | 'done' | 'cancelled';

/** stage → 兜底中文。只在 `stageText` 为 null 的极老数据上用到 */
const STAGE_FALLBACK: Record<TaskStage, string> = {
  // 这三个与状态标签（排队中 / 已完成 / 已取消）同义，返回空串避免重复显示
  queued: '',
  done: '',
  cancelled: '',
  generate: '生成中',
  render: '渲染烟测中',
  ab_baseline: '臂A：基线',
  ab_candidate: '臂B：候选',
  ab_decide: '自动裁决中',
};

export interface TaskStageInput {
  stage: TaskStage | null;
  /** 后端给的中文文案，可含动态内容（「已完成 P2-G09」）；极老数据为 null */
  stageText: string | null;
}

/**
 * 阶段文案。
 *
 * **`stageText` 优先**：它带动态内容（「已完成 P2-G09」「渲染 P2-G07」「臂A（基线，不注入）」），
 * 比静态枚举文案有用得多。`stageText` 为 null 时才按枚举兜底。
 *
 * 排队 / 完成 / 取消返回空串：这三态与左边的状态标签同义，同时显示会变成「排队中 · 排队中」。
 */
export function taskStageLabel(input: TaskStageInput | null | undefined): string {
  if (!input) return '';
  const { stage, stageText } = input;
  if (stage === 'queued' || stage === 'done' || stage === 'cancelled') return '';
  if (stageText) return stageText;
  return stage ? (STAGE_FALLBACK[stage] ?? '') : '';
}

/**
 * 阶段文案里是否已经带了这条用例的 id。
 *
 * 后端 `stageText` 会是「渲染 P2-G07」「已完成 P2-G09」这种含 id 的句子，
 * 而 `currentCase` 也是同一个 id —— 两个都画会变成「渲染 P2-G07 · P2-G07」。
 */
export function stageTextCoversCase(stageLabel: string, currentCase: string | null): boolean {
  if (!stageLabel || !currentCase) return false;
  return stageLabel.includes(currentCase);
}
