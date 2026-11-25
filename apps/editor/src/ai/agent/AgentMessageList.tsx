import { defineComponent, PropType } from 'vue';
import { ChevronRight } from '@free-code/icons';
import type { AgentConversationMessage, AgentMessageImage, AgentResultSummary, AgentRun } from '@free-code/ai/agent';
import { AGENT_STATUS_LABELS } from '@free-code/ai/agent';
import AiMarkdown from '@free-code/ai/markdown';
import { cn } from '@/utils/cn';
import { statusDotClass, toggleClass } from './styles';
import AgentBubbleImage from './AgentBubbleImage';

const wrapClass = 'flex flex-col gap-6';

const rowClass = 'flex min-w-0';

const userRowClass = 'flex justify-end min-w-0';

const userBubbleClass =
  'max-w-full rounded-2xl rounded-tr-md bg-primary/10 px-3.5 py-2 text-[13px] leading-[1.7] text-foreground whitespace-pre-wrap break-words';

const bodyClass = 'min-w-0 flex-1';

const turnActionClass = cn(toggleClass, 'mt-1.5');

const summaryCardClass =
  'mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 rounded-lg bg-background-subtle px-2.5 py-1.5';

const summaryLeadClass = 'text-[11.5px] font-medium leading-[17px] text-foreground-emphasis';

const summaryMetricClass = 'text-[11px] leading-[17px] text-foreground-secondary';

const summaryDotClass = 'text-foreground-disabled';

const KIND_LABELS: Record<string, string> = {
  page: '页面查询',
  search: '知识检索',
  components: '组件目录',
  metrics: '指标定义',
  plan: '规划',
  page_draft: '页面草稿',
  page_modify: '页面修改',
  noop: '无结果',
};

const turnResultClass = 'mt-3';

/** 气泡内的参考图：与气泡同侧右对齐，点开是大图 */
const bubbleImagesClass = 'mb-1.5 flex flex-wrap justify-end gap-1.5';

const turnHintClass = 'mt-1.5 text-[11.5px] leading-4 text-foreground-disabled';

const turnErrorClass = 'text-[11px] leading-4 text-danger';

/**
 * 气泡里的图片：历史轮次来自后端 `messages[].images`（只有 imageId 与可选元数据），
 * 刚发送的那一轮带本地 `previewUrl`（objectURL，由面板持有并负责 revoke）。
 */
export interface BubbleImage extends AgentMessageImage {
  previewUrl?: string;
}

export type DisplayMessage = Omit<AgentConversationMessage, 'images'> & { images?: BubbleImage[] };

/**
 * 会话消息：用户气泡右对齐，助手不套气泡（Markdown 需要整行宽度才好读）。
 * `live` 插槽放当前这一轮的执行进度 / 结果，跟着消息末尾一起滚动。
 */
export default defineComponent({
  name: 'AgentMessageList',
  props: {
    messages: { type: Array as PropType<DisplayMessage[]>, default: () => [] },
    /** 已取回的历史轮次 Run（message.runId → Run）；打开会话时会自动补齐 */
    turnRuns: { type: Object as PropType<Record<string, AgentRun>>, default: () => ({}) },
    /** 正在拉取的轮次（可同时有多条） */
    loadingTurnIds: { type: Array as PropType<string[]>, default: () => [] },
    /** 拉取失败的轮次原因：保留按钮让用户重试，而不是静默只剩一句话 */
    turnErrors: { type: Object as PropType<Record<string, string>>, default: () => ({}) },
    /** 当前实时轮次的 runId：结果已由 live 区块渲染，这里跳过避免重复 */
    liveRunId: { type: String, default: '' },
    applying: { type: Boolean, default: false },
  },
  emits: ['inspectTurn', 'previewImage'],
  setup(props, { slots, emit }) {
    /**
     * 历史消息自带 `kind` + `summary` 快照（文档 §17），不请求 Run 也能渲染结论；
     * 升级前的老消息没有这两个字段，返回 null 时只显示 content。
     */
    const renderSummary = (message: AgentConversationMessage) => {
      if (!message.kind && !message.summary) return null;
      const summary: AgentResultSummary = message.summary ?? {};
      const metrics: string[] = [];
      // topLevelElementCount 是**顶层** elements 数量（通常 1），拿它当组件数会误导；结构看区块名
      if (summary.blockNames?.length) metrics.push(summary.blockNames.slice(0, 4).join('、'));
      else if (summary.blockCount !== undefined) metrics.push(`${summary.blockCount} 个区块`);
      if (summary.diffCount !== undefined) metrics.push(`${summary.diffCount} 处改动`);
      if (summary.total !== undefined) metrics.push(`命中 ${summary.total} 条`);
      if (summary.citationCount !== undefined) metrics.push(`${summary.citationCount} 条引用`);
      if (summary.sectionCount !== undefined) metrics.push(`${summary.sectionCount} 个章节`);
      // 两种 kind 都会下发校验；缺省 = 本次未开启校验，不能补成「未通过」
      if (summary.validated !== undefined) metrics.push(summary.validated ? '校验通过' : '校验未通过');
      if (summary.warningCount) metrics.push(`${summary.warningCount} 条警告`);
      if (!message.kind && !metrics.length) return null;

      return (
        <div class={summaryCardClass}>
          {message.runStatus ? <span class={statusDotClass(message.runStatus)} /> : null}
          <span class={summaryLeadClass}>{KIND_LABELS[message.kind ?? ''] ?? message.kind ?? '运行结果'}</span>
          {metrics.map((metric) => (
            <span key={metric} class="flex items-center">
              <span class={summaryDotClass}>·</span>
              <span class={summaryMetricClass}>{metric}</span>
            </span>
          ))}
          {message.runStatus && message.runStatus !== 'succeeded' ? (
            <span class={summaryMetricClass}>{AGENT_STATUS_LABELS[message.runStatus]}</span>
          ) : null}
        </div>
      );
    };

    return () => {
      const hasLive = Boolean(slots.live);
      if (!props.messages.length && !hasLive) return null;
      return (
        <div class={wrapClass}>
          {props.messages.map((message, index) => {
            const isUser = message.role === 'user';
            const key = message.id || `${message.role}-${index}`;

            if (isUser) {
              const attached = message.images ?? [];
              return (
                <div key={key} class={userRowClass}>
                  <div class="flex max-w-[82%] min-w-0 flex-col items-end">
                    {attached.length ? (
                      <div class={bubbleImagesClass}>
                        {attached.map((image, imageIndex) => (
                          <AgentBubbleImage
                            key={image.imageId || `local-${imageIndex}`}
                            imageId={image.imageId}
                            previewUrl={image.previewUrl}
                            filename={image.filename}
                            width={image.width}
                            height={image.height}
                            expiresAt={image.expiresAt}
                            onPreview={(preview) => emit('previewImage', preview)}
                          />
                        ))}
                      </div>
                    ) : null}
                    <p class={userBubbleClass}>{message.content}</p>
                  </div>
                </div>
              );
            }

            const runId = message.runId || '';
            const loaded = runId ? props.turnRuns[runId] : undefined;
            // 实时轮次的结果由末尾的 live 区块渲染，这里不再重复一份
            const isLiveRun = Boolean(runId) && runId === props.liveRunId;
            const loading = Boolean(runId) && props.loadingTurnIds.includes(runId);
            const turnError = runId ? props.turnErrors[runId] || '' : '';

            return (
              <div key={key} class={rowClass}>
                <div class={bodyClass}>
                  <AiMarkdown markdown={message.content} enableMermaid={false} />
                  {/**
                   * 有完整结果就不再显示摘要条：结果卡片本身带页名 / 组件 / 区块 / 校验，
                   * 两条并排只是把同一组数字说两遍。
                   */}
                  {loaded || isLiveRun ? null : renderSummary(message)}
                  {isLiveRun ? null : loaded ? (
                    <div class={turnResultClass}>{slots.turnResult?.(loaded)}</div>
                  ) : loading ? (
                    <p class={turnHintClass}>正在加载这一轮结果…</p>
                  ) : runId ? (
                    <div class="mt-1.5 flex items-center gap-2">
                      <button type="button" class={turnActionClass} onClick={() => emit('inspectTurn', runId)}>
                        <ChevronRight size={12} />
                        {turnError ? '重新加载这一轮结果' : '查看这一轮结果'}
                      </button>
                      {turnError ? <span class={turnErrorClass}>{turnError}</span> : null}
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })}
          {hasLive ? (
            <div class={rowClass}>
              <div class={bodyClass}>{slots.live?.()}</div>
            </div>
          ) : null}
        </div>
      );
    };
  },
});
