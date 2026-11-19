import { defineComponent, PropType } from 'vue';
import { CircleCheck, CircleDashed, CircleX, LoaderCircle } from '@free-code/icons';
import type { AgentStep } from '@free-code/ai/agent';
import { agentStepStatusLabel, agentToolLabel } from '@free-code/ai/agent';
import { cn } from '@/utils/cn';
import { formatDuration } from './format';

const listClass = 'flex flex-col';

const rowClass = 'relative flex gap-3 pb-3 last:pb-0';

/** 竖线画在图标下方；最后一行的线在 renderRow 里直接不渲染 */
const connectorClass = 'absolute left-[8px] top-[18px] bottom-0 w-px bg-border-light';

const iconWrapBase = 'relative z-[1] flex items-center justify-center w-[17px] h-[17px] shrink-0 rounded-full';

function iconWrapClass(status: string): string {
  if (status === 'succeeded') return cn(iconWrapBase, 'bg-success/12 text-success');
  if (status === 'failed') return cn(iconWrapBase, 'bg-danger/12 text-danger');
  if (status === 'running') return cn(iconWrapBase, 'bg-primary/12 text-primary');
  return cn(iconWrapBase, 'bg-background-hover text-foreground-secondary');
}

const bodyClass = 'flex-1 min-w-0';

const toolLineClass = 'flex items-baseline gap-2';

const toolNameClass = 'text-[12px] font-medium leading-4 text-foreground-emphasis';

const statusTextClass = 'text-[11px] leading-4 text-foreground-secondary';

const latencyClass = 'ml-auto text-[11px] leading-4 tabular-nums text-foreground-disabled';

const detailClass = 'mt-0.5 text-[11.5px] leading-[1.6] break-words text-foreground-secondary';

/** 步骤时间线：工具中文名 + 状态 + 耗时；运行中追加一行占位 */
export default defineComponent({
  name: 'AgentStepTimeline',
  props: {
    steps: { type: Array as PropType<AgentStep[]>, default: () => [] },
    running: { type: Boolean, default: false },
  },
  setup(props) {
    const renderIcon = (status: string) => {
      if (status === 'succeeded') return <CircleCheck size={11} />;
      if (status === 'failed') return <CircleX size={11} />;
      if (status === 'running') return <LoaderCircle size={11} class="animate-spin" />;
      return <CircleDashed size={11} />;
    };

    const renderRow = (step: AgentStep, isLast: boolean) => (
      <div key={step.index} class={rowClass}>
        {isLast ? null : <span class={connectorClass} />}
        <span class={iconWrapClass(step.status)}>{renderIcon(step.status)}</span>
        <div class={bodyClass}>
          <div class={toolLineClass}>
            <span class={toolNameClass}>{agentToolLabel(step.tool)}</span>
            <span class={statusTextClass}>{agentStepStatusLabel(step.status)}</span>
            {step.latencyMs != null ? <span class={latencyClass}>{formatDuration(step.latencyMs)}</span> : null}
          </div>
          {step.detail ? <p class={detailClass}>{step.detail}</p> : null}
        </div>
      </div>
    );

    return () => (
      <div class={listClass}>
        {props.steps.map((step, index) => renderRow(step, index === props.steps.length - 1 && !props.running))}
        {props.running ? (
          <div class={rowClass} key="__running__">
            <span class={iconWrapClass('running')}>
              <LoaderCircle size={11} class="animate-spin" />
            </span>
            <div class={bodyClass}>
              <div class={toolLineClass}>
                <span class={toolNameClass}>正在执行</span>
                <span class={statusTextClass}>生成通常需要 1–2 分钟</span>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    );
  },
});
