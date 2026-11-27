import { computed, defineComponent, onBeforeUnmount, onMounted, PropType, ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import CircleAlert from '~icons/lucide/circle-alert';
import FlaskConical from '~icons/lucide/flask-conical';
import { Button } from '@free-code/ui';
import {
  getActiveCaseSetApi,
  getEvalCostEstimateApi,
  getEvalTaskApi,
  startEvalRunApi,
  type EvalCostEstimate,
  type EvalTask,
} from '@/api';
import { cn } from '@/utils/cn';
import { stageTextCoversCase } from '../taskLabel';

/** A/B 至少 5 条用例：少于 5 条时两臂差异只反映模型随机性 */
const AB_MIN_CASES = 5;
const POLL_RUNNING_MS = 5000;
/** 没有 runner 领取时降到 15 秒 */
const POLL_QUEUED_MS = 15_000;

const isTerminal = (task: EvalTask | null) =>
  task != null && (task.status === 'succeeded' || task.status === 'failed' || task.status === 'cancelled');

/**
 * 变体 A/B：发起两臂对比并跟进度。
 *
 * 「标记测试中」只改一个字符串、不触发任何生成，用户以为测了其实什么都没发生；
 * 所以真正的入口是这里（后端 `runs/start` 的 `mode: 'ab'`）。
 * 抽成独立组件：它自带轮询与用例数探测，和详情展示无关。
 */
export default defineComponent({
  name: 'AiQualityVariantAbPanel',
  props: {
    variantId: { type: String, required: true },
    canOperate: { type: Boolean, default: false },
    /** A/B 结束（任一终态）后通知父级刷新变体 */
    onFinished: { type: Function as PropType<() => void>, default: undefined },
  },
  setup(props) {
    const caseCount = ref(0);
    const starting = ref(false);
    const task = ref<EvalTask | null>(null);
    const error = ref('');

    const running = computed(() => task.value != null && !isTerminal(task.value));

    /** 用例不足时不能发起：后端会直接 1001，前端要提前拦 */
    const blockedReason = computed(() => {
      if (caseCount.value === 0) return '用例集还没加载出来，稍后再试';
      if (caseCount.value < AB_MIN_CASES) return `A/B 至少要 ${AB_MIN_CASES} 条用例（当前 ${caseCount.value} 条）`;
      return '';
    });

    /**
     * 阶段描述：**优先用后端 `stageText`** —— A/B 的动态信息全在里面
     * （「臂A（基线，不注入）」「裁决：adopt」），自己按 status 造句会把它丢掉。
     */
    const stageLabel = computed(() => {
      const current = task.value;
      if (!current) return '';
      if (current.status === 'queued') return current.runnerOnline ? '已入队，等待开始' : '还没有 runner 领取任务';
      if (current.status === 'succeeded') return '已完成';
      if (current.status === 'failed') return '失败';
      if (current.status === 'cancelled') return '已取消';
      return current.stageText || '运行中';
    });

    let timer: ReturnType<typeof setTimeout> | null = null;
    const stopPolling = () => {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    };

    const poll = async () => {
      const current = task.value;
      if (!current || isTerminal(current)) return;
      try {
        const next = await getEvalTaskApi(current.taskId);
        if (next) {
          task.value = next;
          if (isTerminal(next)) {
            stopPolling();
            if (next.status === 'succeeded') ElMessage.success('A/B 已跑完，裁决结果已回写');
            else if (next.status === 'failed') error.value = next.error || 'A/B 任务失败';
            // 结果落在变体上（状态被自动裁决改写），不在任务上
            props.onFinished?.();
            return;
          }
        }
      } catch {
        // 单次轮询失败不终止，下一轮继续
      }
      timer = setTimeout(poll, task.value?.status === 'queued' ? POLL_QUEUED_MS : POLL_RUNNING_MS);
    };

    const loadCaseCount = async () => {
      try {
        const active = await getActiveCaseSetApi();
        caseCount.value = active?.sampleCount ?? active?.samples.length ?? 0;
      } catch {
        caseCount.value = 0;
      }
    };

    onMounted(loadCaseCount);
    onBeforeUnmount(stopPolling);

    const startAb = async () => {
      if (starting.value || running.value) return;
      if (blockedReason.value) {
        ElMessage.warning(blockedReason.value);
        return;
      }
      /*
       * 成本一律问后端：`mode=ab` 现在返回两臂口径（generations 已含 ×2），
       * 前端不要再自己乘「用例数 × 2」，否则接口一改口径就会对不上。
       */
      let estimate: EvalCostEstimate | null;
      try {
        estimate = await getEvalCostEstimateApi({ repeat: 1, mode: 'ab' });
      } catch {
        // 拿不到成本就不发起：不知道要烧多少 token 时不该让人点下去
        estimate = null;
      }
      if (!estimate) {
        ElMessage.warning('成本预告获取失败，请稍后重试');
        return;
      }
      const perArm = Math.max(1, Math.round(estimate.generations / (estimate.arms || 2)));
      try {
        await ElMessageBox.confirm(
          `会把变体跑两臂对比：\n` +
            `· 基线臂：变体不注入，约 ${perArm} 次生成\n` +
            `· 候选臂：变体注入，约 ${perArm} 次生成\n` +
            `共约 ${estimate.generations} 次生成、${estimate.minutes} 分钟、约 ${Math.round(estimate.tokens / 1000)} 千 tokens（±50%）。\n` +
            `跑完按阈值自动裁决（采纳 / 淘汰），期间不能发起其它评测。`,
          '发起变体 A/B',
          { type: 'warning', confirmButtonText: '开始', cancelButtonText: '取消' },
        );
      } catch {
        return;
      }
      starting.value = true;
      error.value = '';
      try {
        const result = await startEvalRunApi({ mode: 'ab', variantId: props.variantId, caseIds: [], repeat: 1 });
        if (result.task) {
          task.value = result.task;
          if (result.reused) ElMessage.info('已有相同参数的 A/B 在跑，已切到它的进度');
          stopPolling();
          timer = setTimeout(poll, POLL_RUNNING_MS);
        }
      } catch (thrown: any) {
        // 1200 = 已有运行中任务，错误文案已由请求层弹出
        error.value = thrown?.code === 1200 ? '已有评测任务在跑，等它结束再发起' : thrown?.message || '发起失败';
      } finally {
        starting.value = false;
      }
    };

    return () => {
      if (!props.canOperate) return null;
      return (
        <div class="flex flex-col gap-2 rounded-base border border-border-light bg-background-subtle/50 p-3">
          <div class="flex flex-wrap items-center gap-2">
            <span class="inline-flex items-center gap-1.5 text-[12px] font-medium leading-5 text-foreground-emphasis">
              <FlaskConical class="size-3.5 text-primary" />
              A/B 对比
            </span>
            <span class="text-[11px] leading-4 text-foreground-secondary">
              跑基线臂与候选臂各 {caseCount.value || '—'} 次生成
            </span>
            <span class="flex-1" />
            <Button
              type="primary"
              disabled={starting.value || running.value || !!blockedReason.value}
              title={blockedReason.value || '跑两臂后按阈值自动裁决'}
              onClick={() => void startAb()}
            >
              {running.value ? 'A/B 进行中' : '发起 A/B'}
            </Button>
          </div>

          {blockedReason.value && !running.value ? (
            <p class="m-0 text-[11px] leading-4 text-foreground-disabled">{blockedReason.value}</p>
          ) : null}

          {task.value ? (
            <div class="flex flex-col gap-1">
              <div class="flex flex-wrap items-center gap-2 text-[11px] leading-4 text-foreground-secondary">
                <span class="tabular-nums text-foreground-emphasis">{stageLabel.value}</span>
                {/* total 是「用例数 × 两臂」，所以文案是「次生成」而不是「条用例」 */}
                <span class="tabular-nums">
                  第 {task.value.done} / {task.value.total} 次生成
                </span>
                {task.value.currentCase && !stageTextCoversCase(task.value.stageText || '', task.value.currentCase) ? (
                  <span class="rounded bg-background-active px-1.5 py-px font-mono text-[10.5px]">
                    {task.value.currentCase}
                  </span>
                ) : null}
                <span class="h-1.5 w-24 overflow-hidden rounded-full bg-background-active">
                  <span
                    class={cn(
                      'block h-full rounded-full transition-[width] duration-300',
                      task.value.status === 'failed' ? 'bg-danger' : 'bg-primary',
                    )}
                    style={{ width: `${Math.min(Math.max(task.value.progress, 2), 100)}%` }}
                  />
                </span>
                <span class="tabular-nums text-foreground-disabled">{task.value.progress}%</span>
              </div>
              {task.value.status === 'queued' && !task.value.runnerOnline ? (
                <p class="m-0 flex items-start gap-1.5 text-[11px] leading-4 text-warning">
                  <CircleAlert class="mt-0.5 size-3 shrink-0" />
                  还没有 runner 领取任务，需要运维确认 runner 在线（不是前端服务）。
                </p>
              ) : null}
              {error.value || task.value.error ? (
                <p class="m-0 text-[11px] leading-4 text-danger">{error.value || task.value.error}</p>
              ) : null}
            </div>
          ) : null}

          <p class="m-0 text-[11px] leading-4 text-foreground-disabled">
            「标记测试中」只改状态、不跑任何生成，所以已换成这个入口。A/B 期间变体会临时注入候选臂，
            跑完无条件恢复为测试中，不会停在「已采纳」。
          </p>
        </div>
      );
    };
  },
});
