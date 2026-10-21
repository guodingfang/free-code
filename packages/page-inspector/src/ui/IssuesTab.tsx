import { computed, defineComponent, PropType, ref } from 'vue';
import { CircleAlert, Info, ShieldCheck, TriangleAlert } from '@free-code/icons';
import type { IssueCategory, IssueSeverity, PageInspectorLocatePayload, PageIssue, PageReport } from '../analyze/types';
import {
  emptyClass,
  emptyDescClass,
  emptyIconClass,
  emptyTitleClass,
  filterActiveClass,
  filterButtonClass,
  filterCountClass,
  filterRowClass,
  issueBodyClass,
  issueCategoryClass,
  issueDetailClass,
  issueElementClass,
  issueItemClass,
  issueListClass,
  issueTitleClass,
  issueTitleLineClass,
  locateButtonClass,
  sectionHintClass,
  severityBarErrorClass,
  severityBarInfoClass,
  severityBarWarningClass,
  severityErrorClass,
  severityIconClass,
  severityInfoClass,
  severityWarningClass,
} from './styles';

type IssueFilter = 'all' | IssueSeverity;

const SEVERITY_ICONS: Record<IssueSeverity, any> = {
  error: CircleAlert,
  warning: TriangleAlert,
  info: Info,
};

const SEVERITY_ICON_CLASSES: Record<IssueSeverity, string> = {
  error: severityErrorClass,
  warning: severityWarningClass,
  info: severityInfoClass,
};

const SEVERITY_BAR_CLASSES: Record<IssueSeverity, string> = {
  error: severityBarErrorClass,
  warning: severityBarWarningClass,
  info: severityBarInfoClass,
};

const CATEGORY_LABELS: Record<IssueCategory, string> = {
  structure: '结构',
  reference: '引用',
  binding: '绑定',
  config: '配置',
};

/** 检查结果：按级别筛选 + 一键定位 */
export default defineComponent({
  name: 'PageInspectorIssues',
  props: {
    report: {
      type: Object as PropType<PageReport>,
      required: true,
    },
    onLocate: {
      type: Function as PropType<(payload: PageInspectorLocatePayload) => void>,
      default: undefined,
    },
  },
  setup(props) {
    const filter = ref<IssueFilter>('all');

    const filters = computed<Array<{ key: IssueFilter; label: string; count: number }>>(() => [
      { key: 'all', label: '全部', count: props.report.issueCounts.total },
      { key: 'error', label: '错误', count: props.report.issueCounts.error },
      { key: 'warning', label: '警告', count: props.report.issueCounts.warning },
      { key: 'info', label: '提示', count: props.report.issueCounts.info },
    ]);

    const visibleIssues = computed<PageIssue[]>(() => {
      if (filter.value === 'all') return props.report.issues;
      return props.report.issues.filter((issue) => issue.severity === filter.value);
    });

    const locate = (issue: PageIssue) => {
      if (!issue.elementId || !props.onLocate) return;
      props.onLocate({ elementId: issue.elementId, elementType: issue.elementType });
    };

    return () => (
      <div>
        <p class={sectionHintClass}>
          错误会直接影响渲染或请求；警告通常意味着配置没接完；提示是需要留意的结构 / 命名问题。
        </p>
        <div class={filterRowClass}>
          {filters.value.map((item) => (
            <button
              key={item.key}
              type="button"
              class={[filterButtonClass, filter.value === item.key ? filterActiveClass : ''].join(' ')}
              onClick={() => (filter.value = item.key)}
            >
              {item.label}
              <span class={filterCountClass}>{item.count}</span>
            </button>
          ))}
        </div>

        {visibleIssues.value.length ? (
          <div class={issueListClass}>
            {visibleIssues.value.map((issue) => {
              const SeverityIcon = SEVERITY_ICONS[issue.severity];
              return (
                <div key={issue.id} class={issueItemClass}>
                  <span class={SEVERITY_BAR_CLASSES[issue.severity]} />
                  <span class={[severityIconClass, SEVERITY_ICON_CLASSES[issue.severity]].join(' ')}>
                    <SeverityIcon size={16} />
                  </span>
                  <div class={issueBodyClass}>
                    <div class={issueTitleLineClass}>
                      <span class={issueTitleClass}>{issue.title}</span>
                      <span class={issueCategoryClass}>{CATEGORY_LABELS[issue.category]}</span>
                      {issue.elementName ? (
                        <span class={issueElementClass} title={issue.elementName}>
                          {issue.elementName}
                        </span>
                      ) : null}
                    </div>
                    <div class={issueDetailClass}>{issue.detail}</div>
                  </div>
                  {issue.elementId ? (
                    <button type="button" class={locateButtonClass} onClick={() => locate(issue)}>
                      定位
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : (
          <div class={emptyClass}>
            <span class={emptyIconClass}>
              <ShieldCheck size={20} />
            </span>
            <span class={emptyTitleClass}>{filter.value === 'all' ? '未发现问题' : '该级别没有问题'}</span>
            <span class={emptyDescClass}>
              {filter.value === 'all'
                ? '组件结构、数据引用与配置检查均已通过。'
                : '切换到「全部」查看其它级别的检查结果。'}
            </span>
          </div>
        )}
      </div>
    );
  },
});
