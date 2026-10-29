import { computed, defineComponent, ref, type PropType } from 'vue';
import { CircleAlert, Info, TriangleAlert } from '@free-code/icons';
import {
  analyzePage,
  type IssueSeverity,
  type PageInspectorSnapshot,
  type PageInspectorStyleSet,
  type PageIssue,
  type RuntimeSelfCheckReport,
} from '@free-code/page-inspector';
import { AiInlineAssistant, type AiGenerateTurn } from '@free-code/ai/assistant';
import { DIAGNOSE_SCENE } from '@free-code/ai/scenes';
import {
  buildDiagnoseContext,
  parseDiagnoseDraft,
  type DiagnoseDraft,
  type DiagnoseFinding,
} from '@free-code/ai/drafts';

export type DiagnoseTarget = 'issues' | 'runtime';

const SEVERITY_STYLES: Record<IssueSeverity, { label: string; bar: string; icon: string; Icon: typeof CircleAlert }> = {
  error: { label: '错误', bar: 'bg-danger', icon: 'text-danger', Icon: CircleAlert },
  warning: { label: '警告', bar: 'bg-warning', icon: 'text-warning', Icon: TriangleAlert },
  info: { label: '提示', bar: 'bg-info', icon: 'text-info', Icon: Info },
};

/**
 * AI 页面诊断：把「页面检查 / 运行自检」的问题交给模型解释根因并给出修复顺序。
 * 结果只做展示与定位，不改页面数据。
 */
export default defineComponent({
  name: 'AiDiagnoseAssistant',
  props: {
    modelValue: { type: Boolean, default: false },
    anchor: { type: Object as PropType<HTMLElement | null>, default: null },
    target: { type: String as PropType<DiagnoseTarget>, default: 'issues' },
    page: { type: Object as PropType<PageInspectorSnapshot>, required: true },
    styleSets: { type: Array as PropType<PageInspectorStyleSet[]>, default: undefined },
    runtimeReport: { type: Object as PropType<RuntimeSelfCheckReport | null>, default: null },
  },
  emits: ['update:modelValue', 'locate'],
  setup(props, { emit }) {
    // 发送时的问题快照：解析结果要按同一份清单回填组件信息
    const sentIssues = ref<PageIssue[]>([]);

    const liveIssues = computed<PageIssue[]>(() => {
      if (props.target === 'runtime') return props.runtimeReport?.issues ?? [];
      return analyzePage(props.page, { styleSets: props.styleSets }).issues;
    });

    const scopeLine = computed(() => {
      const counts = { error: 0, warning: 0, info: 0 };
      liveIssues.value.forEach((issue) => (counts[issue.severity] += 1));
      const label = props.target === 'runtime' ? '运行自检' : '页面检查';
      const total = liveIssues.value.length;
      if (!total) return `${label}没有发现问题`;
      return `${label} ${total} 项 · 错误 ${counts.error} · 警告 ${counts.warning} · 提示 ${counts.info}`;
    });

    const blockedReason = computed(() => {
      if (props.target === 'runtime' && !props.runtimeReport) return '请先完成一次运行自检';
      if (!liveIssues.value.length) return '没有问题需要诊断';
      return '';
    });

    const buildContext = () => {
      const report = analyzePage(props.page, { styleSets: props.styleSets });
      const issues = props.target === 'runtime' ? (props.runtimeReport?.issues ?? []) : report.issues;
      sentIssues.value = issues;
      return buildDiagnoseContext({
        pageName: props.page.pageName,
        moduleName: props.page.moduleName || props.page.moduleId || '',
        health: report.health,
        issueCounts: report.issueCounts,
        metrics: report.metrics,
        issues,
        runtime: props.target === 'runtime' ? props.runtimeReport : null,
      });
    };

    const parse = (done: Parameters<typeof parseDiagnoseDraft>[0]) =>
      parseDiagnoseDraft(done, sentIssues.value, Object.keys(props.page.elementsMap || {}));

    const locate = (finding: DiagnoseFinding) => {
      if (!finding.elementId) return;
      emit('locate', { elementId: finding.elementId });
      emit('update:modelValue', false);
    };

    const renderFinding = (finding: DiagnoseFinding, index: number) => {
      const style = SEVERITY_STYLES[finding.severity];
      const Icon = style.Icon;
      return (
        <div
          key={`${finding.issueId || finding.title}:${index}`}
          class="relative overflow-hidden rounded-lg border border-border-light bg-background py-2 pl-3.5 pr-3"
        >
          <span class={`absolute inset-y-0 left-0 w-[3px] ${style.bar}`} />
          <div class="flex items-start gap-2">
            <span class={`mt-[2px] shrink-0 ${style.icon}`} title={style.label}>
              <Icon size={14} />
            </span>
            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="text-xs font-semibold text-foreground-emphasis">{finding.title}</span>
                {finding.elementName ? (
                  <span class="max-w-[220px] truncate rounded-full bg-[var(--el-color-primary-light-9)] px-1.5 text-[11px] leading-[18px] text-primary">
                    {finding.elementName}
                  </span>
                ) : null}
                {finding.elementId ? (
                  <button
                    type="button"
                    class="shrink-0 rounded-md border border-border-light px-2 text-[11px] leading-[20px] text-foreground-secondary transition-colors hover:border-primary hover:text-primary"
                    onClick={() => locate(finding)}
                  >
                    定位
                  </button>
                ) : null}
              </div>
              {finding.cause ? (
                <div class="mt-1 text-xs leading-5 text-foreground-secondary">原因：{finding.cause}</div>
              ) : null}
              {finding.fix ? <div class="mt-0.5 text-xs leading-5 text-foreground">修复：{finding.fix}</div> : null}
            </div>
          </div>
        </div>
      );
    };

    const renderResult = (turn: AiGenerateTurn) => {
      const draft = turn.value && typeof turn.value === 'object' ? (turn.value as DiagnoseDraft) : null;
      if (!draft) return <div class="text-xs text-foreground-secondary">没有返回可展示的诊断结果。</div>;
      return (
        <div class="flex flex-col gap-2">
          {draft.summary ? (
            <div class="whitespace-pre-wrap text-xs leading-5 text-foreground-emphasis">{draft.summary}</div>
          ) : null}
          {draft.findings.length ? <div class="flex flex-col gap-2">{draft.findings.map(renderFinding)}</div> : null}
        </div>
      );
    };

    return () => (
      <AiInlineAssistant
        modelValue={props.modelValue}
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
        anchor={props.anchor}
        title="AI 页面诊断"
        description={`${props.page.pageName || '未命名页面'} · ${scopeLine.value}`}
        hint="诊断只读取页面配置与检查结果，不会修改页面。"
        blockedReason={blockedReason.value}
        promptPlaceholder="可选：补充现象或目标，如「查询按钮点了没反应，列表也不刷新」"
        defaultPrompt="请诊断当前页面，按严重程度给出修复顺序。"
        requirePrompt={false}
        applyLabel=""
        width={520}
        sceneRule={DIAGNOSE_SCENE}
        buildContext={buildContext}
        parse={parse}
        v-slots={{ result: ({ turn }: { turn: AiGenerateTurn }) => renderResult(turn) }}
      />
    );
  },
});
