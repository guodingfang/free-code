import { computed, defineComponent, PropType, ref } from 'vue';
import { ElTabPane, ElTabs } from 'element-plus';
import { Stethoscope } from '@free-code/icons';
import { Dialog } from '@free-code/ui';
import { analyzePage } from '../analyze';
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
import {
  bodyClass,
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
  summaryClass,
  summaryDotClass,
  summaryItemClass,
  summaryValueClass,
  tabBadgeAlertClass,
  tabBadgeClass,
  tabLabelClass,
  tabsClass,
} from './styles';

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

/**
 * 页面体检弹框。
 *
 * 纯展示组件：页面快照由调用方传入（编辑器直接传 pageStore），
 * 分析结果在打开期间随快照变化自动重算；关闭后沿用上一次结果，避免画布编辑时白白重算。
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
  },
  emits: ['update:modelValue', 'locate'],
  setup(props, { emit }) {
    const activeTab = ref('overview');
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

    const handleLocate = (payload: PageInspectorLocatePayload) => {
      emit('locate', payload);
    };

    const renderHealth = () => {
      const health = report.value.health;
      return <span class={HEALTH_CLASSES[health]}>{HEALTH_LABELS[health]}</span>;
    };

    return () => {
      const { metrics, issueCounts } = report.value;
      return (
        <Dialog
          modelValue={props.modelValue}
          onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
          title="页面体检"
          width="min(880px, 92vw)"
          align-center
          autoHeight
          contentPadding="0"
          contentHeight="72vh"
          class={dialogClass}
          v-slots={{
            header: () => (
              <div class={headerWrapClass}>
                <span class={headerIconClass}>
                  <Stethoscope size={17} />
                </span>
                <div class={headerTextClass}>
                  <div class={headerTitleLineClass}>
                    <span class={headerTitleClass}>页面体检</span>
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
            <div class={summaryClass}>
              {renderHealth()}
              <span class={summaryDotClass} />
              <span class={summaryItemClass}>
                <span class={summaryValueClass}>{metrics.elementCount}</span> 个组件
              </span>
              <span class={summaryDotClass} />
              <span class={summaryItemClass}>
                <span class={summaryValueClass}>{metrics.maxDepth}</span> 层
              </span>
              <span class={summaryDotClass} />
              <span class={summaryItemClass}>
                <span class={summaryValueClass}>{metrics.schemaSizeLabel}</span>
              </span>
              <span class={summaryDotClass} />
              <span class={summaryItemClass}>{issueCounts.total ? `${issueCounts.total} 项待处理` : '未发现问题'}</span>
            </div>

            <ElTabs v-model={activeTab.value} class={tabsClass}>
              <ElTabPane
                name="overview"
                v-slots={{
                  label: () => <span class={tabLabelClass}>概览</span>,
                  default: () => <OverviewTab report={report.value} />,
                }}
              />
              <ElTabPane
                name="dependencies"
                v-slots={{
                  label: () => (
                    <span class={tabLabelClass}>
                      依赖与引用
                      {dependencyCount.value ? <span class={tabBadgeClass}>{dependencyCount.value}</span> : null}
                    </span>
                  ),
                  default: () => <DependencyTab report={report.value} onLocate={handleLocate} />,
                }}
              />
              <ElTabPane
                name="issues"
                v-slots={{
                  label: () => (
                    <span class={tabLabelClass}>
                      检查
                      {issueCounts.total ? (
                        <span
                          class={[tabBadgeClass, report.value.health === 'error' ? tabBadgeAlertClass : ''].join(' ')}
                        >
                          {issueCounts.total}
                        </span>
                      ) : null}
                    </span>
                  ),
                  default: () => <IssuesTab report={report.value} onLocate={handleLocate} />,
                }}
              />
            </ElTabs>
          </div>
        </Dialog>
      );
    };
  },
});
