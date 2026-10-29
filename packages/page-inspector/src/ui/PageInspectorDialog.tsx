import { computed, defineComponent, PropType, ref } from 'vue';
import type { VNode } from 'vue';
import { Check, CircleAlert, LayoutGrid, Link2, Play, ShieldCheck, Stethoscope, TriangleAlert } from '@free-code/icons';
import { Dialog } from '@free-code/ui';
import { analyzePage } from '../analyze';
import type { RuntimeSelfCheckReport } from '../runtime/types';
import type {
  PageHealth,
  PageInspectorLocatePayload,
  PageInspectorSnapshot,
  PageInspectorStyleSet,
  PageReport,
} from '../analyze/types';
import OverviewTab from './OverviewTab';
import DependencyTab from './DependencyTab';
import IssuesTab from './IssuesTab';
import RuntimeTab from './RuntimeTab';
import {
  bodyClass,
  contentClass,
  dialogClass,
  headerIconClass,
  headerPageClass,
  headerTextClass,
  headerTitleClass,
  headerTitleLineClass,
  headerWrapClass,
  healthErrorClass,
  healthGoodClass,
  healthWarningClass,
  navBadgeAlertClass,
  navBadgeClass,
  navClass,
  navItemActiveClass,
  navItemClass,
  navMetaClass,
  navWrapClass,
} from './styles';

type InspectorTabKey = 'overview' | 'dependencies' | 'issues' | 'runtime';

const HEALTH_LABELS: Record<PageHealth, string> = {
  good: '状态良好',
  warning: '建议检查',
  error: '需要修复',
};

const HEALTH_CLASSES: Record<PageHealth, string> = {
  good: healthGoodClass,
  warning: healthWarningClass,
  error: healthErrorClass,
};

const HEALTH_ICONS: Record<PageHealth, any> = {
  good: Check,
  warning: TriangleAlert,
  error: CircleAlert,
};

const TAB_ITEMS: Array<{ key: InspectorTabKey; label: string; icon: any }> = [
  { key: 'overview', label: '概览', icon: LayoutGrid },
  { key: 'dependencies', label: '依赖与引用', icon: Link2 },
  { key: 'issues', label: '检查', icon: ShieldCheck },
  { key: 'runtime', label: '运行自检', icon: Play },
];

/**
 * 页面体检弹框。
 *
 * 纯展示组件：页面快照由调用方传入（编辑器直接传 pageStore），
 * 分析结果在打开期间随快照变化自动重算；关闭后沿用上一次结果，避免画布编辑时白白重算。
 *
 * 布局：弹窗头部（标题 + 健康徽标）固定，页签栏吸顶，只有当前页签的正文滚动；
 * 四个页签常驻挂载（只切换显隐），切换页签不会丢掉「运行自检」里的开关状态。
 */
export default defineComponent({
  name: 'PageInspectorDialog',
  props: {
    modelValue: {
      type: Boolean,
      default: false,
    },
    page: {
      type: Object as PropType<PageInspectorSnapshot>,
      required: true,
    },
    /** 当前模块的样式集目录；不传时只能展示样式集 id */
    styleSets: {
      type: Array as PropType<PageInspectorStyleSet[]>,
      default: undefined,
    },
    /** 当前生效的请求环境（dev / stg / prd），运行时自检的预检卡展示用 */
    runtimeEnv: {
      type: String,
      default: '',
    },
    runtimeReport: {
      type: Object as PropType<RuntimeSelfCheckReport | null>,
      default: null,
    },
    runtimeRunning: {
      type: Boolean,
      default: false,
    },
    runtimeError: {
      type: String,
      default: '',
    },
    runtimeProgress: {
      type: Object as PropType<{ finished: number; total: number; phase?: 'autoLoad' | 'event' }>,
      default: () => ({ finished: 0, total: 0 }),
    },
  },
  emits: ['update:modelValue', 'locate', 'run-runtime', 'ai-diagnose'],
  setup(props, { emit }) {
    const activeTab = ref<InspectorTabKey>('overview');
    let cachedReport: PageReport | null = null;

    const report = computed<PageReport>(() => {
      // 关闭状态不重新分析：弹框内容可能仍挂载在 DOM 上（v-show），
      // 若不拦住，画布每次编辑都会触发整页扫描。
      if (!props.modelValue && cachedReport) return cachedReport;
      cachedReport = analyzePage(props.page, { styleSets: props.styleSets });
      return cachedReport;
    });

    const pageLine = computed(() => {
      const pageName = props.page.pageName || '未命名页面';
      const moduleName = props.page.moduleName || props.page.moduleId;
      return moduleName ? `${pageName} · ${moduleName}` : pageName;
    });

    const dependencyCount = computed(() =>
      report.value.dependencies.reduce((total, group) => total + group.items.length, 0),
    );

    const runtimeIssueCount = computed(() => props.runtimeReport?.issueCounts.total ?? 0);

    const runtimeHasError = computed(() => (props.runtimeReport?.issueCounts.error ?? 0) > 0);

    const handleLocate = (payload: PageInspectorLocatePayload) => {
      emit('locate', payload);
    };

    const tabBadge = (key: InspectorTabKey): { count: number; alert: boolean } => {
      if (key === 'dependencies') return { count: dependencyCount.value, alert: false };
      if (key === 'issues') return { count: report.value.issueCounts.total, alert: report.value.health === 'error' };
      if (key === 'runtime') return { count: runtimeIssueCount.value, alert: runtimeHasError.value };
      return { count: 0, alert: false };
    };

    const renderHealth = () => {
      const health = report.value.health;
      const Icon = HEALTH_ICONS[health];
      return (
        <span class={HEALTH_CLASSES[health]}>
          <Icon size={12} />
          {HEALTH_LABELS[health]}
        </span>
      );
    };

    const renderNav = () => (
      <div class={navClass} role="tablist">
        {TAB_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab.value === item.key;
          const badge = tabBadge(item.key);
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={active}
              class={active ? `${navItemClass} ${navItemActiveClass}` : navItemClass}
              onClick={() => (activeTab.value = item.key)}
            >
              <Icon size={13} />
              <span>{item.label}</span>
              {badge.count ? (
                <span class={badge.alert ? `${navBadgeClass} ${navBadgeAlertClass}` : navBadgeClass}>
                  {badge.count}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    );

    /** 四个页签常驻挂载、切换显隐：分析结果本来就算好了，切回来不用重算，自检开关也不会丢 */
    const renderPane = (key: InspectorTabKey, content: VNode) => (
      <div style={{ display: activeTab.value === key ? '' : 'none' }}>{content}</div>
    );

    return () => {
      const { metrics, issueCounts } = report.value;
      return (
        <Dialog
          modelValue={props.modelValue}
          onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
          title="页面体检"
          width="min(960px, 94vw)"
          align-center
          autoHeight
          contentPadding="0"
          contentHeight="74vh"
          class={dialogClass}
          v-slots={{
            header: () => (
              <div class={headerWrapClass}>
                <span class={headerIconClass}>
                  <Stethoscope size={18} />
                </span>
                <div class={headerTextClass}>
                  <div class={headerTitleLineClass}>
                    <span class={headerTitleClass}>页面体检</span>
                    {renderHealth()}
                  </div>
                  <span class={headerPageClass} title={pageLine.value}>
                    {pageLine.value}
                  </span>
                </div>
              </div>
            ),
          }}
        >
          <div class={bodyClass}>
            <div class={navWrapClass}>
              {renderNav()}
              <span class={navMetaClass}>
                {metrics.elementCount} 个组件 · {metrics.maxDepth} 层 · {metrics.schemaSizeLabel}
                {issueCounts.total ? ` · ${issueCounts.total} 项待处理` : ''}
              </span>
            </div>
            <div class={contentClass}>
              {renderPane('overview', <OverviewTab report={report.value} />)}
              {renderPane('dependencies', <DependencyTab report={report.value} onLocate={handleLocate} />)}
              {renderPane(
                'issues',
                <IssuesTab
                  report={report.value}
                  onLocate={handleLocate}
                  onDiagnose={(event: MouseEvent) => emit('ai-diagnose', 'issues', event)}
                />,
              )}
              {renderPane(
                'runtime',
                <RuntimeTab
                  page={props.page}
                  env={props.runtimeEnv}
                  report={props.runtimeReport}
                  running={props.runtimeRunning}
                  errorMessage={props.runtimeError}
                  progress={props.runtimeProgress}
                  onRun={(options) => emit('run-runtime', options)}
                  onLocate={handleLocate}
                  onDiagnose={(event: MouseEvent) => emit('ai-diagnose', 'runtime', event)}
                />,
              )}
            </div>
          </div>
        </Dialog>
      );
    };
  },
});
