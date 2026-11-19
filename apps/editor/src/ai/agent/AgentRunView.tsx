import { defineComponent, PropType } from 'vue';
import { RefreshCw, RotateCcw, TriangleAlert } from '@free-code/icons';
import type { AgentRun, AgentStep } from '@free-code/ai/agent';
import { AGENT_STATUS_LABELS } from '@free-code/ai/agent';
import { agentFailureText, agentRunningHint } from './reply';
import type { AgentPhase } from './useAgentRun';
import AgentResultView from './AgentResultView';
import AgentStepTimeline from './AgentStepTimeline';
import { hintClass, secondaryButtonClass, statusBadgeClass, statusDotClass } from './styles';

const wrapClass = 'flex flex-col gap-3 min-w-0';

const progressCardClass = 'rounded-xl border border-border-light bg-background px-3.5 py-3';

const progressHeaderClass = 'flex items-center gap-2 pb-2';

const progressTitleClass = 'text-[12px] font-semibold leading-4 text-foreground-emphasis';

/**
 * 失败告警：左侧色条 + 极淡底色，一行说完「没完成 + 原因 + 重试」。
 * 标题与原因同字号同 line-height——不同字号共用一行会让两段文字错开半行。
 */
const errorClass = 'flex items-center gap-2 rounded-lg border-l-2 border-l-danger bg-danger/[0.06] py-2 pl-2.5 pr-1.5';

const errorTextClass = 'min-w-0 flex-1 text-[12px] leading-5 text-foreground-secondary break-words';

const errorTitleClass = 'font-medium text-danger';

const retryButtonClass =
  'shrink-0 h-6 px-2 border-0 rounded-md bg-transparent font-[inherit] text-[11.5px] leading-4 text-primary cursor-pointer transition-colors duration-150 hover:bg-primary/10 disabled:opacity-45 disabled:cursor-not-allowed';

/**
 * 一轮运行的「回复」：执行中只显示步骤时间线，结束后附上结果卡片（含「应用到画布」）。
 * 对话流里目标已由用户气泡呈现，这里不再重复 goal / runId。
 */
export default defineComponent({
  name: 'AgentRunView',
  props: {
    phase: { type: String as PropType<AgentPhase>, default: 'idle' },
    loading: { type: Boolean, default: false },
    steps: { type: Array as PropType<AgentStep[]>, default: () => [] },
    run: { type: Object as PropType<AgentRun | null>, default: null },
    errorMessage: { type: String, default: '' },
    applying: { type: Boolean, default: false },
    /** 历史消息里已写过失败原因时置 false，避免两处同义提示 */
    showFailureAlert: { type: Boolean, default: true },
    /** 本地 SSE 在跑（与「Run 状态是 running」不同） */
    streaming: { type: Boolean, default: false },
    /** 正在轮询历史 Run */
    polling: { type: Boolean, default: false },
    pollStoppedReason: { type: String as PropType<'' | 'timeout' | 'expired'>, default: '' },
  },
  emits: ['applyToCanvas', 'refresh', 'retry'],
  setup(props, { emit }) {
    return () => {
      const running = props.phase === 'running';
      const failed = props.phase === 'failed';
      const hasSteps = props.steps.length > 0;
      const failureText = failed ? agentFailureText(props.errorMessage, props.run?.error) : '';
      const idle = props.phase === 'idle' && !props.run && !props.errorMessage && !props.loading;
      if (idle) return null;

      const canRefresh = running && !props.streaming && !props.polling;
      const showProgress = !props.loading && (running || hasSteps);

      return (
        <div class={wrapClass}>
          {props.loading ? <p class={hintClass}>正在加载这一轮的结果…</p> : null}

          {showProgress ? (
            <div class={progressCardClass}>
              <div class={progressHeaderClass}>
                {running ? (
                  <span class="flex items-center gap-1.5 text-[12px] font-medium leading-4 text-primary">
                    <span class="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                    {agentRunningHint(props)}
                  </span>
                ) : (
                  <span class="flex items-center gap-1.5">
                    <span class={statusDotClass(props.run?.status ?? 'cancelled')} />
                    <span class={progressTitleClass}>执行过程</span>
                    <span class={statusBadgeClass(props.run?.status ?? 'cancelled')}>
                      {AGENT_STATUS_LABELS[props.run?.status ?? 'cancelled']}
                    </span>
                  </span>
                )}
                {canRefresh ? (
                  <button type="button" class={`${secondaryButtonClass} ml-auto`} onClick={() => emit('refresh')}>
                    <RefreshCw size={11} />
                    刷新状态
                  </button>
                ) : null}
              </div>
              <AgentStepTimeline steps={props.steps} running={running && props.streaming} />
            </div>
          ) : null}

          {failed && !props.loading && props.showFailureAlert ? (
            <div class={errorClass}>
              <TriangleAlert size={14} class="shrink-0 text-danger" />
              <p class={errorTextClass}>
                <span class={errorTitleClass}>这一轮没有完成</span>
                <span class="mx-1.5 text-foreground-disabled">·</span>
                {failureText}
              </p>
              <button type="button" class={retryButtonClass} onClick={() => emit('retry')}>
                重试
              </button>
            </div>
          ) : null}

          {props.run ? (
            <AgentResultView
              run={props.run}
              applying={props.applying}
              canApplyToCanvas={!props.streaming}
              onApplyToCanvas={() => emit('applyToCanvas')}
            />
          ) : null}
        </div>
      );
    };
  },
});
