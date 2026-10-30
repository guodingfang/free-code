import { computed, defineComponent, PropType, ref } from 'vue';
import type { VNode } from 'vue';
import { ElSwitch } from 'element-plus';
import { Play, RotateCw, ShieldCheck } from '@free-code/icons';
import type { PageInspectorLocatePayload, PageInspectorSnapshot } from '../analyze/types';
import { DEFAULT_RUNTIME_SELF_CHECK_OPTIONS } from '../runtime/options';
import { buildRuntimeSelfCheckPreflight } from '../runtime/preflight';
import type {
  RuntimeSelfCheckReport,
  RuntimeSelfCheckRequestOutcome,
  RuntimeSelfCheckRunOptions,
} from '../runtime/types';
import IssueList from './IssueList';
import DiagnoseButton from './DiagnoseButton';
import {
  requestDurationClass,
  requestGroupHeadClass,
  requestMetaClass,
  requestNameClass,
  requestRowClass,
  requestTableClass,
  runButtonClass,
  runIconSpinClass,
  runtimeCardClass,
  runtimeCardHeadClass,
  runtimeCardMetaClass,
  runtimeCardTitleClass,
  runtimeCardTitleGroupClass,
  runtimeChipClass,
  runtimeChipDashedClass,
  runtimeChipEventClass,
  runtimeChipLabelClass,
  runtimeChipRowClass,
  runtimeCountErrorClass,
  runtimeCountInfoClass,
  runtimeCountOkClass,
  runtimeCountRowClass,
  runtimeCountWarningClass,
  runtimeEnvChipClass,
  runtimeErrorClass,
  runtimeIntroBodyClass,
  runtimeIntroClass,
  runtimeIntroIconClass,
  runtimeIntroTitleClass,
  runtimeMetricClass,
  runtimeMetricValueClass,
  runtimeMetricWarnClass,
  runtimeMetricsClass,
  runtimeOptionHintClass,
  runtimeOptionLabelClass,
  runtimeOptionRowClass,
  runtimeOptionWarnClass,
  runtimeOptionsClass,
  runtimeProgressBarClass,
  runtimeProgressRowClass,
  runtimeProgressTextClass,
  runtimeProgressTrackClass,
  runtimeStackClass,
  statusFailedClass,
  statusOkClass,
  statusPendingClass,
  statusSkippedClass,
} from './styles';
import { Button } from '@free-code/ui';

const STATUS_LABELS: Record<RuntimeSelfCheckRequestOutcome['status'], string> = {
  ok: '成功',
  failed: '失败',
  pending: '未完成',
  skipped: '跳过',
};

const STATUS_CLASSES: Record<RuntimeSelfCheckRequestOutcome['status'], string> = {
  ok: statusOkClass,
  failed: statusFailedClass,
  pending: statusPendingClass,
  skipped: statusSkippedClass,
};

function formatDuration(durationMs?: number): string {
  if (durationMs === undefined) return '';
  if (durationMs < 1000) return `${Math.round(durationMs)}ms`;
  return `${(durationMs / 1000).toFixed(1)}s`;
}

function formatTime(timestamp: number): string {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

/**
 * 运行时自检页签：自检范围（口径开关 + 清单）+ 运行结果；纯展示，编排在编辑器侧，
 * 这里只通过 onRun 发起、通过 report 展示。
 */
export default defineComponent({
  name: 'PageInspectorRuntimeTab',
  props: {
    page: {
      type: Object as PropType<PageInspectorSnapshot>,
      required: true,
    },
    env: {
      type: String,
      default: '',
    },
    report: {
      type: Object as PropType<RuntimeSelfCheckReport | null>,
      default: null,
    },
    running: {
      type: Boolean,
      default: false,
    },
    errorMessage: {
      type: String,
      default: '',
    },
    progress: {
      type: Object as PropType<{ finished: number; total: number; phase?: 'autoLoad' | 'event' }>,
      default: () => ({ finished: 0, total: 0 }),
    },
    onRun: {
      type: Function as PropType<(options: RuntimeSelfCheckRunOptions) => void>,
      default: undefined,
    },
    onLocate: {
      type: Function as PropType<(payload: PageInspectorLocatePayload) => void>,
      default: undefined,
    },
    /** 传入时在结果列表的筛选行右侧显示 AI 诊断入口 */
    onDiagnose: {
      type: Function as PropType<(event: MouseEvent) => void>,
      default: undefined,
    },
  },
  setup(props) {
    const preflight = computed(() => buildRuntimeSelfCheckPreflight(props.page, props.env, props.page.apis));

    // 自检口径：默认演练事件，但不动写请求（写请求会真的改数据）
    const includeEvents = ref(DEFAULT_RUNTIME_SELF_CHECK_OPTIONS.includeEvents);
    const includeWriteRequests = ref(DEFAULT_RUNTIME_SELF_CHECK_OPTIONS.includeWriteRequests);

    const runOptions = computed<RuntimeSelfCheckRunOptions>(() => ({
      includeEvents: includeEvents.value,
      includeWriteRequests: includeWriteRequests.value,
    }));

    /** 运行中的进度文案：阶段名跟画布遮罩保持一致 */
    const progressText = computed(() => {
      const { finished, total, phase } = props.progress;
      if (!total) return '正在准备画布…';
      return phase === 'event' ? `已演练 ${finished}/${total} 个事件` : `已重放 ${finished}/${total} 个数据源`;
    });

    const progressPercent = computed(() => {
      const { finished, total } = props.progress;
      if (!total) return 0;
      return Math.min(100, Math.round((finished / total) * 100));
    });

    /** 自检会覆盖到什么：写在按钮旁边，避免用户先点再猜 */
    const scopeHint = computed(() => {
      const eventCount = includeEvents.value ? preflight.value.eventCount : 0;
      const dataSourceCount = preflight.value.autoLoadCount + preflight.value.boundCount;
      if (!dataSourceCount && !eventCount) return '本页没有可自检的数据源或事件';
      return [
        dataSourceCount
          ? `${dataSourceCount} 个数据源${preflight.value.boundCount ? `（组件绑定 ${preflight.value.boundCount}）` : ''}`
          : '',
        eventCount ? `${eventCount} 个事件` : '',
      ]
        .filter(Boolean)
        .join(' · ');
    });

    const writeHint = computed(() => {
      const count = preflight.value.writeActionCount;
      if (!count) return '本页没有写请求动作';
      return includeWriteRequests.value ? `${count} 个动作会真实改动数据` : `${count} 个动作会被跳过`;
    });

    const lastRunMeta = computed(() => {
      const report = props.report;
      if (!report) return '';
      const parts = [
        `上次自检 ${formatTime(report.environment.startedAt)}`,
        `耗时 ${formatDuration(report.environment.durationMs)}`,
      ];
      if (report.timedOut) parts.push('等待超时');
      return parts.join(' · ');
    });

    const autoLoadRequests = computed(
      () => props.report?.requests.filter((request) => request.trigger === 'autoLoad') ?? [],
    );
    const bindingRequests = computed(
      () => props.report?.requests.filter((request) => request.trigger === 'binding') ?? [],
    );
    const eventRequests = computed(() => props.report?.requests.filter((request) => request.trigger === 'event') ?? []);

    const renderRequestRow = (request: RuntimeSelfCheckRequestOutcome) => (
      <div key={`${request.trigger}:${request.apiId}`} class={requestRowClass} title={request.message || request.name}>
        <span class={STATUS_CLASSES[request.status]}>{STATUS_LABELS[request.status]}</span>
        <span class={requestNameClass}>{request.name}</span>
        <span class={requestMetaClass}>{request.dataShape}</span>
        <span class={requestDurationClass}>{formatDuration(request.durationMs)}</span>
      </div>
    );

    /** 多类触发都有时才加分组标题，只有一类时标题是噪音 */
    const renderRequestTable = () => {
      const groups = [
        { key: 'autoLoad', label: '自动加载', requests: autoLoadRequests.value },
        { key: 'binding', label: '组件绑定', requests: bindingRequests.value },
        { key: 'event', label: '事件动作', requests: eventRequests.value },
      ].filter((group) => group.requests.length);
      const bothGroups = groups.length > 1;
      return (
        <div class={requestTableClass}>
          {groups.flatMap((group) => [
            bothGroups ? (
              <div key={`${group.key}-head`} class={requestGroupHeadClass}>
                {group.label} · {group.requests.length} 个
              </div>
            ) : null,
            ...group.requests.map(renderRequestRow),
          ])}
        </div>
      );
    };

    const renderNameChips = (label: string, names: string[], extraClass?: string) => (
      <div class={runtimeChipRowClass}>
        <span class={runtimeChipLabelClass}>{label}</span>
        {names.length ? (
          names.map((name) => (
            <span key={name} class={extraClass ? `${runtimeChipClass} ${extraClass}` : runtimeChipClass} title={name}>
              {name}
            </span>
          ))
        ) : (
          <span class={`${runtimeChipClass} ${runtimeChipDashedClass}`}>无</span>
        )}
      </div>
    );

    const renderResultCounts = () => {
      const report = props.report!;
      const counts = report.issueCounts;
      const chips: VNode[] = [];
      if (!counts.total) {
        chips.push(
          <span key="ok" class={runtimeCountOkClass}>
            运行正常
          </span>,
        );
      }
      if (counts.error) {
        chips.push(
          <span key="error" class={runtimeCountErrorClass}>
            错误 {counts.error}
          </span>,
        );
      }
      if (counts.warning) {
        chips.push(
          <span key="warning" class={runtimeCountWarningClass}>
            警告 {counts.warning}
          </span>,
        );
      }
      if (counts.info) {
        chips.push(
          <span key="info" class={runtimeCountInfoClass}>
            提示 {counts.info}
          </span>,
        );
      }
      if (report.environment.skippedWriteCount) {
        chips.push(
          <span key="skipped" class={runtimeCountInfoClass}>
            跳过写请求 {report.environment.skippedWriteCount}
          </span>,
        );
      }
      return <div class={runtimeCountRowClass}>{chips}</div>;
    };

    return () => {
      const summary = preflight.value;
      const report = props.report;
      const writeDisabled = !includeEvents.value || !summary.writeActionCount;

      return (
        <div class={runtimeStackClass}>
          <div class={runtimeCardClass}>
            <div class={runtimeCardHeadClass}>
              <div class={runtimeCardTitleGroupClass}>
                <span class={runtimeCardTitleClass}>自检范围</span>
                <span class={runtimeEnvChipClass}>环境 {summary.env || '默认'}</span>
                <span class={runtimeCardMetaClass}>{scopeHint.value}</span>
              </div>
              <Button
                type="primary"
                class={runButtonClass}
                disabled={props.running}
                onClick={() => props.onRun?.(runOptions.value)}
              >
                {props.running ? <RotateCw size={13} class={runIconSpinClass} /> : <Play size={13} />}
                <span>{props.running ? '自检中…' : report ? '重新自检' : '开始自检'}</span>
              </Button>
            </div>

            <div class={runtimeMetricsClass}>
              <span class={runtimeMetricClass}>
                <span class={runtimeMetricValueClass}>{summary.autoLoadCount}</span>
                自动加载
              </span>
              {summary.boundCount ? (
                <span class={runtimeMetricClass}>
                  <span class={runtimeMetricValueClass}>{summary.boundCount}</span>
                  组件绑定
                </span>
              ) : null}
              <span class={runtimeMetricClass}>
                <span
                  class={
                    summary.realRequestCount
                      ? `${runtimeMetricValueClass} ${runtimeMetricWarnClass}`
                      : runtimeMetricValueClass
                  }
                >
                  {summary.realRequestCount}
                </span>
                真实请求
              </span>
              <span class={runtimeMetricClass}>
                <span class={runtimeMetricValueClass}>{includeEvents.value ? summary.eventCount : 0}</span>
                事件动作
              </span>
              {summary.mountedCount ? (
                <span class={runtimeMetricClass}>
                  <span class={runtimeMetricValueClass}>{summary.mountedCount}</span>
                  挂载型
                </span>
              ) : null}
              {summary.mockCount + summary.expressionCount + summary.staticCount ? (
                <span class={runtimeMetricClass}>
                  <span class={runtimeMetricValueClass}>
                    {summary.mockCount + summary.expressionCount + summary.staticCount}
                  </span>
                  本地 / Mock
                </span>
              ) : null}
            </div>

            {renderNameChips('自动加载', summary.autoLoadNames)}
            {summary.boundCount ? renderNameChips('组件绑定', summary.boundNames) : null}
            {includeEvents.value ? renderNameChips('事件', summary.eventNames, runtimeChipEventClass) : null}
            {summary.skippedNames.length ? renderNameChips('跳过', summary.skippedNames) : null}

            <div class={runtimeOptionsClass}>
              <div class={runtimeOptionRowClass}>
                <ElSwitch v-model={includeEvents.value} size="small" disabled={props.running} />
                <span class={runtimeOptionLabelClass}>触发事件动作</span>
                <span class={runtimeOptionHintClass}>
                  {includeEvents.value
                    ? summary.eventCount
                      ? '按声明顺序执行，结束后恢复数据'
                      : '本页没有声明事件动作'
                    : '只重放自动加载数据源'}
                </span>
              </div>
              <div class={runtimeOptionRowClass}>
                <ElSwitch v-model={includeWriteRequests.value} size="small" disabled={props.running || writeDisabled} />
                <span class={runtimeOptionLabelClass}>包含写请求</span>
                <span
                  class={
                    includeWriteRequests.value && summary.writeActionCount
                      ? `${runtimeOptionHintClass} ${runtimeOptionWarnClass}`
                      : runtimeOptionHintClass
                  }
                >
                  {writeHint.value}
                </span>
              </div>
            </div>

            {props.running ? (
              <div class={runtimeProgressRowClass}>
                <div class={runtimeProgressTrackClass}>
                  <div class={runtimeProgressBarClass} style={{ width: `${progressPercent.value}%` }} />
                </div>
                <span class={runtimeProgressTextClass}>{progressText.value}</span>
              </div>
            ) : lastRunMeta.value ? (
              <span class={runtimeCardMetaClass}>{lastRunMeta.value}</span>
            ) : null}
          </div>

          {props.errorMessage ? <div class={runtimeErrorClass}>自检没有完成：{props.errorMessage}</div> : null}

          {report ? (
            <div class={runtimeCardClass}>
              <div class={runtimeCardHeadClass}>
                <div class={runtimeCardTitleGroupClass}>
                  <span class={runtimeCardTitleClass}>运行结果</span>
                  {renderResultCounts()}
                </div>
                <span class={runtimeCardMetaClass}>
                  {formatTime(report.environment.startedAt)} · 耗时 {formatDuration(report.environment.durationMs)}
                  {report.timedOut ? ' · 等待超时' : ''}
                </span>
              </div>
              {report.requests.length ? renderRequestTable() : null}
              <IssueList
                issues={report.issues}
                onLocate={props.onLocate}
                hint="问题按来源归类：接口失败、事件动作失败、渲染异常、数据为空、变量没有值、引擎告警与超时。"
                emptyTitle="运行正常"
                emptyDescription="自动加载数据源、事件动作、表达式与变量写入均未发现异常。"
                v-slots={{
                  actions: props.onDiagnose
                    ? () => (
                        <DiagnoseButton
                          disabled={!report.issues.length}
                          onClick={(event: MouseEvent) => props.onDiagnose?.(event)}
                        />
                      )
                    : undefined,
                }}
              />
            </div>
          ) : !props.running ? (
            <div class={runtimeIntroClass}>
              <span class={runtimeIntroIconClass}>
                <ShieldCheck size={15} />
              </span>
              <div class={runtimeIntroBodyClass}>
                <span class={runtimeIntroTitleClass}>还没有运行过自检</span>
                <span>
                  自检会重新挂载画布、重放 {summary.autoLoadCount + summary.boundCount} 个数据源
                  {summary.boundCount ? `（含 ${summary.boundCount} 个组件绑定）` : ''}
                  {includeEvents.value && summary.eventCount ? `、演练 ${summary.eventCount} 个事件` : ''}
                  ，把失败收集成可定位的问题；结束后恢复接口数据与变量。
                </span>
              </div>
            </div>
          ) : null}
        </div>
      );
    };
  },
});
