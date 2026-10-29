import { computed, defineComponent, PropType, ref } from 'vue';
import { CircleAlert, Info, ShieldCheck, TriangleAlert } from '@free-code/icons';
import type { IssueCategory, IssueSeverity, PageInspectorLocatePayload, PageIssue } from '../analyze/types';
import {
  emptyClass,
  emptyDescClass,
  emptyIconClass,
  emptyTitleClass,
  filterActionsClass,
  filterActiveClass,
  filterButtonClass,
  filterCountClass,
  filterDisabledClass,
  filterRowClass,
  issueBodyClass,
  issueCategoryClass,
  issueDetailClass,
  issueElementClass,
  issueItemClass,
  issueItemClickableClass,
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
  runtime: '运行',
};

/**
 * 问题列表：按级别筛选 + 一键定位。
 * 静态体检与运行时自检共用（两者的 `PageIssue` 结构一致，只是 category 不同）。
 */
export default defineComponent({
  name: 'PageInspectorIssueList',
  props: {
    issues: {
      type: Array as PropType<PageIssue[]>,
      required: true,
    },
    onLocate: {
      type: Function as PropType<(payload: PageInspectorLocatePayload) => void>,
      default: undefined,
    },
    hint: {
      type: String,
      default: '',
    },
    emptyTitle: {
      type: String,
      default: '未发现问题',
    },
    emptyDescription: {
      type: String,
      default: '组件结构、数据引用与配置检查均已通过。',
    },
  },
  setup(props, { slots }) {
    const filter = ref<IssueFilter>('all');

    const counts = computed(() => ({
      all: props.issues.length,
      error: props.issues.filter((issue) => issue.severity === 'error').length,
      warning: props.issues.filter((issue) => issue.severity === 'warning').length,
      info: props.issues.filter((issue) => issue.severity === 'info').length,
    }));

    const filters = computed<Array<{ key: IssueFilter; label: string; count: number }>>(() => [
      { key: 'all', label: '全部', count: counts.value.all },
      { key: 'error', label: '错误', count: counts.value.error },
      { key: 'warning', label: '警告', count: counts.value.warning },
      { key: 'info', label: '提示', count: counts.value.info },
    ]);

    const visibleIssues = computed<PageIssue[]>(() => {
      if (filter.value === 'all') return props.issues;
      return props.issues.filter((issue) => issue.severity === filter.value);
    });

    const locate = (issue: PageIssue) => {
      if (!issue.elementId || !props.onLocate) return;
      props.onLocate({ elementId: issue.elementId, elementType: issue.elementType });
    };

    return () => (
      <div>
        {props.hint ? <p class={sectionHintClass}>{props.hint}</p> : null}
        <div class={filterRowClass}>
          {filters.value.map((item) => {
            const empty = item.count === 0 && item.key !== 'all';
            return (
              <button
                key={item.key}
                type="button"
                disabled={empty}
                class={[
                  filterButtonClass,
                  filter.value === item.key ? filterActiveClass : '',
                  empty ? filterDisabledClass : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => (filter.value = item.key)}
              >
                {item.label}
                <span class={filterCountClass}>{item.count}</span>
              </button>
            );
          })}
          {slots.actions ? <span class={filterActionsClass}>{slots.actions()}</span> : null}
        </div>

        {visibleIssues.value.length ? (
          <div class={issueListClass}>
            {visibleIssues.value.map((issue) => {
              const SeverityIcon = SEVERITY_ICONS[issue.severity];
              const canLocate = Boolean(issue.elementId && props.onLocate);
              return (
                <div
                  key={issue.id}
                  class={[issueItemClass, canLocate ? issueItemClickableClass : ''].join(' ')}
                  onClick={() => (canLocate ? locate(issue) : undefined)}
                >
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
                  {canLocate ? (
                    <button
                      type="button"
                      class={locateButtonClass}
                      onClick={(event: MouseEvent) => {
                        event.stopPropagation();
                        locate(issue);
                      }}
                    >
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
            <span class={emptyTitleClass}>{filter.value === 'all' ? props.emptyTitle : '该级别没有问题'}</span>
            <span class={emptyDescClass}>
              {filter.value === 'all' ? props.emptyDescription : '切换到「全部」查看其它级别的检查结果。'}
            </span>
          </div>
        )}
      </div>
    );
  },
});
