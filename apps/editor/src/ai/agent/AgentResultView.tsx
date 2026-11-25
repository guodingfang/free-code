import { computed, defineComponent, PropType, ref, watch } from 'vue';
import { ChevronRight, Layers } from '@free-code/icons';
import { JsonViewer } from '@free-code/ui/src/JsonViewer';
import type { AgentRun, AgentSchemaDiff, AgentStep } from '@free-code/ai/agent';
import { countSchemaElements, extractAgentDiff } from '@free-code/ai/agent';
import { cn } from '@/utils/cn';
import { buildSchemaOutline, describeAgentResult } from './resultSummary';
import { hintClass, primaryButtonClass, toggleClass } from './styles';

const wrapClass = 'flex flex-col gap-3';

const cardClass = 'overflow-hidden rounded-xl border border-border-light bg-background shadow-token-sm';

const cardHeaderClass = 'flex items-center gap-2 px-3.5 pt-2.5 pb-2';

const cardTitleClass = 'text-[12.5px] font-semibold leading-4 text-foreground-emphasis';

const cardBodyClass = 'flex flex-col gap-2.5 px-3.5 pb-3';

const metricsClass = 'flex flex-wrap gap-1.5';

const metricClass =
  'inline-flex items-baseline gap-1 rounded-lg bg-background-subtle px-2 py-1 text-[11.5px] leading-4';

const metricLabelClass = 'text-foreground-secondary';

const metricValueClass = 'font-medium text-foreground-emphasis';

/** 每层缩进宽度；行间不留 gap，竖线才能从上到下连成一根 */
const OUTLINE_INDENT = 13;
/** 再深的层级不再继续缩进，否则长名字会被挤没 */
const OUTLINE_MAX_DEPTH = 6;

/** 长结构不能把结果卡片撑到几千像素：超出内滚动，行数本身另有 60 行上限 */
const outlineClass =
  'max-h-[300px] overflow-y-auto overflow-x-hidden rounded-lg border border-border-light bg-background-subtle px-2 py-1.5 editor-thin-scroll';

const outlineRowClass = 'flex items-stretch min-w-0 h-[20px]';

// 引导线用 border-strong：subtle 底上 border-light / border 都几乎看不见，层级就白缩进了
const outlineGuideClass = 'shrink-0 border-l border-border-strong';

const outlineLabelCellClass = 'flex min-w-0 flex-1 items-center gap-1.5 pl-1';

const outlineTypeClass = 'shrink-0 self-center pr-0.5 font-mono text-[10px] text-foreground-disabled';

const outlineTruncatedClass = 'pl-1 pt-1 text-[10.5px] leading-4 text-foreground-disabled';

const diffListClass = 'flex flex-col gap-1 rounded-lg border border-border-light bg-background-subtle px-2 py-1.5';

const diffGroupClass = 'flex flex-col gap-0.5';

const diffGroupLabelClass = 'text-[10.5px] font-medium leading-4 text-foreground-secondary';

const diffRowClass = 'flex items-center gap-1.5 min-w-0 text-[11.5px] leading-[18px]';

const diffMarkClass: Record<'added' | 'modified' | 'removed', string> = {
  added: 'shrink-0 font-mono text-[10.5px] text-success',
  modified: 'shrink-0 font-mono text-[10.5px] text-primary',
  removed: 'shrink-0 font-mono text-[10.5px] text-danger',
};

const DIFF_GROUPS = [
  { key: 'added', label: '新增', mark: '+' },
  { key: 'modified', label: '修改', mark: '~' },
  { key: 'removed', label: '删除', mark: '-' },
] as const;

/** 层级越深越淡、越细：顶层是容器（要能一眼抓住），叶子只是内容 */
function outlineNameClass(depth: number): string {
  if (depth <= 1) return 'text-[12px] font-medium text-foreground-emphasis';
  if (depth === 2) return 'text-[11.5px] text-foreground';
  return 'text-[11.5px] text-foreground-secondary';
}

const citationListClass = 'flex flex-col gap-1.5';

const citationItemClass = 'rounded-lg bg-background-subtle px-2.5 py-1.5';

const citationTitleClass = 'flex min-w-0 items-baseline gap-1.5';

const citationNameClass = 'truncate text-[11.5px] font-medium leading-[17px] text-foreground-emphasis';

const citationPathClass = 'min-w-0 flex-1 truncate text-[10.5px] leading-[17px] text-foreground-disabled';

const citationSnippetClass = 'mt-0.5 line-clamp-2 text-[11px] leading-[16px] text-foreground-secondary';

const noteListClass = 'flex flex-col gap-1 pl-4';

const noteItemClass = 'list-disc text-[11.5px] leading-[17px] text-foreground-secondary';

const noticeClass =
  'rounded-lg border border-border-light bg-background-subtle px-2.5 py-2 text-[11.5px] leading-[17px] text-foreground-secondary';

const footerClass =
  'flex flex-wrap items-center gap-2.5 border-t border-border-light bg-background-subtle/60 px-3.5 py-2.5';

/**
 * 运行结果卡片：按 kind 渲染摘要，page_draft / page_modify 可直接应用到画布（可撤销）。
 * 正文（`run.answer`）已作为助手消息渲染，这里不再重复一遍。
 * 原始 artifacts 默认折叠——完整 schema 可能上百 KB，不能整段进 DOM。
 */
export default defineComponent({
  name: 'AgentResultView',
  props: {
    run: { type: Object as PropType<AgentRun | null>, default: null },
    /** 正在运行 / 正在应用时禁用应用按钮 */
    applying: { type: Boolean, default: false },
    canApplyToCanvas: { type: Boolean, default: true },
  },
  emits: ['applyToCanvas'],
  setup(props, { emit }) {
    const rawOpen = ref(false);
    const outlineOpen = ref(false);
    const diffOpen = ref(false);
    const display = computed(() =>
      describeAgentResult(props.run?.result ?? null, (props.run?.steps || []) as AgentStep[]),
    );
    /** 结构大纲：比「N 个组件」更能说明生成了什么 */
    const outline = computed(() => {
      const schema = props.run?.result?.artifacts.schema;
      const value = describeAgentResult(props.run?.result ?? null, []);
      if (value?.kind !== 'page_draft' && value?.kind !== 'page_modify') return [];
      return buildSchemaOutline(
        (schema && typeof schema === 'object' ? schema : null) as null | Record<string, unknown>,
      );
    });
    /** 大纲最多列 60 行；总数更多时提示还有多少没显示，避免以为页面只有这些 */
    const outlineTruncated = computed(() => {
      const schema = props.run?.result?.artifacts.schema;
      if (!schema || typeof schema !== 'object') return 0;
      const total = countSchemaElements(schema as Record<string, unknown>);
      return Math.max(total - outline.value.length, 0);
    });
    /** 改动明细：只有 page_modify 有 diff，计数之外还要能看清改了哪些元素 */
    const diff = computed<AgentSchemaDiff | null>(() => {
      if (props.run?.result?.kind !== 'page_modify') return null;
      return extractAgentDiff(props.run.result);
    });
    const hasArtifacts = computed(() => {
      const artifacts = props.run?.result?.artifacts;
      return !!artifacts && Object.keys(artifacts).length > 0;
    });

    watch(
      () => props.run?.id,
      () => {
        rawOpen.value = false;
        outlineOpen.value = false;
        diffOpen.value = false;
      },
    );

    /** 改动明细：按新增 / 修改 / 删除分组，只列名字与类型（数量由卡片上的「改动」行给） */
    const renderDiff = () => {
      const value = diff.value;
      if (!value) return null;
      const groups = DIFF_GROUPS.map((group) => ({ ...group, items: value[group.key] })).filter(
        (group) => group.items.length,
      );
      if (!groups.length) return null;
      return (
        <div class="flex flex-col gap-1.5">
          <button type="button" class={toggleClass} onClick={() => (diffOpen.value = !diffOpen.value)}>
            <ChevronRight
              size={12}
              class={cn('transition-transform duration-150', diffOpen.value ? 'rotate-90' : '')}
            />
            {diffOpen.value ? '收起改动明细' : '查看改动明细'}
          </button>
          {diffOpen.value ? (
            <div class={diffListClass}>
              {groups.map((group) => (
                <div key={group.key} class={diffGroupClass}>
                  <p class={diffGroupLabelClass}>
                    {group.label}（{group.items.length}）
                  </p>
                  {group.items.map((item) => (
                    <div key={`${group.key}-${item.id}`} class={diffRowClass} title={`${item.name} · ${item.type}`}>
                      <span class={diffMarkClass[group.key]}>{group.mark}</span>
                      <span class="min-w-0 flex-1 truncate text-foreground">{item.name}</span>
                      <span class={outlineTypeClass}>{item.type}</span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          ) : null}
        </div>
      );
    };

    const renderOutline = () => {
      if (!outline.value.length) return null;
      return (
        <div class="flex flex-col gap-1.5">
          <button type="button" class={toggleClass} onClick={() => (outlineOpen.value = !outlineOpen.value)}>
            <ChevronRight
              size={12}
              class={cn('transition-transform duration-150', outlineOpen.value ? 'rotate-90' : '')}
            />
            {outlineOpen.value ? '收起页面结构' : `查看页面结构（${outline.value.length} 个节点）`}
          </button>
          {outlineOpen.value ? (
            <div class={outlineClass}>
              {outline.value.map((node) => {
                const guides = Math.min(Math.max(node.depth - 1, 0), OUTLINE_MAX_DEPTH);
                return (
                  <div key={`${node.id}-${node.depth}`} class={outlineRowClass} title={`${node.name} · ${node.type}`}>
                    {Array.from({ length: guides }, (_, index) => (
                      <span key={index} class={outlineGuideClass} style={{ width: `${OUTLINE_INDENT}px` }} />
                    ))}
                    <span class={outlineLabelCellClass}>
                      <span class={cn('min-w-0 truncate', outlineNameClass(node.depth))}>{node.name}</span>
                      {node.slot ? (
                        <span class="shrink-0 rounded bg-primary/10 px-1 text-[10px] leading-4 text-primary">
                          {node.slot}
                        </span>
                      ) : null}
                    </span>
                    <span class={outlineTypeClass}>{node.type}</span>
                  </div>
                );
              })}
              {outlineTruncated.value ? (
                <p class={outlineTruncatedClass}>还有 {outlineTruncated.value} 个节点未显示</p>
              ) : null}
            </div>
          ) : null}
        </div>
      );
    };

    /**
     * 应用区永不静默隐藏：page_draft 给按钮或「为什么不能应用」，
     * 其它 kind（查询 / 规划）给出结论，避免出现「结果回来了却没有动静」。
     */
    const renderApply = () => {
      const value = display.value;
      if (!value) return null;
      if (value.kind !== 'page_draft' && value.kind !== 'page_modify') {
        return value.applyBlockedReason ? (
          <div class={cn(footerClass, 'block')}>
            <p class={noticeClass}>{value.applyBlockedReason}</p>
          </div>
        ) : null;
      }
      // 只有 succeeded 的产物才可用（文档 §13）：失败 / 取消的运行即使残留 schema 也不许覆盖画布
      if (props.run?.status !== 'succeeded') {
        return (
          <div class={cn(footerClass, 'block')}>
            <p class={noticeClass}>这一轮没有成功完成，不能应用到画布</p>
          </div>
        );
      }
      if (!value.canApply) {
        return (
          <div class={cn(footerClass, 'block')}>
            <p class={noticeClass}>{value.applyBlockedReason || '这份草稿不能应用到画布'}</p>
          </div>
        );
      }
      return (
        <div class={footerClass}>
          <button
            type="button"
            class={primaryButtonClass}
            disabled={props.applying || !props.canApplyToCanvas}
            onClick={() => emit('applyToCanvas')}
          >
            <Layers size={14} />
            {props.applying ? '应用中…' : value.applyLabel}
          </button>
          <span class={hintClass}>
            {value.schemaShape && value.schemaShape !== 'page' ? `已按 ${value.schemaShape} 结构摊平；` : ''}
            覆盖当前画布，可 Ctrl+Z 撤销
          </span>
        </div>
      );
    };

    const renderSummary = () => {
      const value = display.value;
      if (!value) return null;
      return (
        <div class={cardClass}>
          <div class={cardHeaderClass}>
            <span class={cardTitleClass}>{value.title}</span>
          </div>
          <div class={cardBodyClass}>
            {value.rows.length ? (
              <div class={metricsClass}>
                {value.rows.map((row) => (
                  <span key={row.label} class={metricClass}>
                    <span class={metricLabelClass}>{row.label}</span>
                    <span class={metricValueClass}>{row.value}</span>
                  </span>
                ))}
              </div>
            ) : null}
            {value.citations.length ? (
              <div class={citationListClass}>
                {value.citations.map((citation, index) => (
                  <div
                    key={`${citation.title}-${index}`}
                    class={citationItemClass}
                    title={citation.reason || citation.snippet || citation.title}
                  >
                    <p class={citationTitleClass}>
                      <span class={citationNameClass}>{citation.title}</span>
                      {citation.headingPath ? <span class={citationPathClass}>{citation.headingPath}</span> : null}
                    </p>
                    {citation.snippet ? <p class={citationSnippetClass}>{citation.snippet}</p> : null}
                  </div>
                ))}
              </div>
            ) : null}
            {renderDiff()}
            {renderOutline()}
            {value.notes.length ? (
              <ul class={noteListClass}>
                {value.notes.map((note, index) => (
                  <li key={index} class={noteItemClass}>
                    {note}
                  </li>
                ))}
              </ul>
            ) : null}
            {hasArtifacts.value ? (
              <div>
                <button type="button" class={toggleClass} onClick={() => (rawOpen.value = !rawOpen.value)}>
                  <ChevronRight
                    size={12}
                    class={cn('transition-transform duration-150', rawOpen.value ? 'rotate-90' : '')}
                  />
                  {rawOpen.value ? '收起原始结果' : '查看原始结果'}
                </button>
                {rawOpen.value ? (
                  <div class="mt-1.5 rounded-lg overflow-hidden border border-border-light">
                    <JsonViewer value={props.run?.result?.artifacts} boxed expandDepth={2} copyable height="260px" />
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          {renderApply()}
        </div>
      );
    };

    return () => {
      if (!props.run) return null;
      return <div class={wrapClass}>{renderSummary()}</div>;
    };
  },
});
