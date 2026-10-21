import { defineComponent, PropType } from 'vue';
import { Boxes, Layers, LayoutGrid } from '@free-code/icons';
import type { PageReport } from '../analyze/types';
import {
  detailGridClass,
  detailLabelClass,
  detailRowClass,
  detailValueClass,
  distributionBarClass,
  distributionCountClass,
  distributionInfoClass,
  distributionLabelClass,
  distributionListClass,
  distributionRowClass,
  distributionTrackClass,
  distributionTypeClass,
  emptyClass,
  emptyDescClass,
  emptyIconClass,
  emptyTitleClass,
  metricCardClass,
  metricExtraClass,
  metricGridClass,
  metricLabelClass,
  metricValueClass,
  monoClass,
  sectionClass,
  sectionTitleClass,
} from './styles';

interface MetricCard {
  key: string;
  label: string;
  value: string;
  extra?: string;
}

/** 概览：规模指标 + 组件构成 + 结构与数据 */
export default defineComponent({
  name: 'PageInspectorOverview',
  props: {
    report: {
      type: Object as PropType<PageReport>,
      required: true,
    },
  },
  setup(props) {
    const buildMetricCards = (): MetricCard[] => {
      const { metrics } = props.report;
      return [
        { key: 'elements', label: '组件总数', value: String(metrics.elementCount) },
        { key: 'depth', label: '最大层级', value: String(metrics.maxDepth) },
        { key: 'formItems', label: '表单字段', value: String(metrics.formItemCount) },
        { key: 'containers', label: '容器组件', value: String(metrics.containerCount) },
        { key: 'charts', label: '图表', value: String(metrics.chartCount) },
        { key: 'tables', label: '表格', value: String(metrics.tableCount) },
        {
          key: 'apis',
          label: '接口',
          value: String(metrics.apiCount),
          extra: metrics.autoLoadApiCount ? `自动加载 ${metrics.autoLoadApiCount}` : undefined,
        },
        { key: 'variables', label: '变量', value: String(metrics.variableCount) },
        { key: 'dicts', label: '字典', value: String(metrics.dictCount) },
      ];
    };

    const buildDetailRows = (): Array<{ key: string; label: string; value: string }> => {
      const { metrics } = props.report;
      return [
        { key: 'roots', label: '根组件', value: String(metrics.rootCount) },
        { key: 'leaves', label: '叶子组件', value: String(metrics.leafCount) },
        {
          key: 'maxChildren',
          label: '子组件最多',
          value: metrics.maxChildren ? `${metrics.maxChildren.parentName}（${metrics.maxChildren.count} 个）` : '—',
        },
        { key: 'custom', label: '业务 / 自定义组件', value: String(metrics.customElementCount) },
        { key: 'events', label: '事件动作', value: String(metrics.eventActionCount) },
        { key: 'types', label: '组件类型数', value: String(metrics.typeDistribution.length) },
        { key: 'size', label: '页面 JSON 体积', value: metrics.schemaSizeLabel },
        { key: 'bytes', label: 'UTF-8 字节数', value: String(metrics.schemaBytes) },
      ];
    };

    return () => {
      const { metrics } = props.report;
      const metricCards = buildMetricCards();
      const detailRows = buildDetailRows();
      const maxCount = Math.max(1, ...metrics.typeDistribution.map((item) => item.count));

      return (
        <div>
          <section class={sectionClass}>
            <div class={sectionTitleClass}>
              <LayoutGrid size={15} />
              规模指标
            </div>
            <div class={metricGridClass}>
              {metricCards.map((card) => (
                <div key={card.key} class={metricCardClass}>
                  <span class={metricValueClass}>{card.value}</span>
                  <span class={metricLabelClass}>{card.label}</span>
                  {card.extra ? <span class={metricExtraClass}>{card.extra}</span> : null}
                </div>
              ))}
            </div>
          </section>

          <section class={sectionClass}>
            <div class={sectionTitleClass}>
              <Boxes size={15} />
              组件构成
            </div>
            {metrics.typeDistribution.length ? (
              <div class={distributionListClass}>
                {metrics.typeDistribution.map((item) => (
                  <div key={item.type} class={distributionRowClass}>
                    <div class={distributionInfoClass}>
                      <span class={distributionLabelClass}>{item.label}</span>
                      {item.label === item.type ? null : <span class={distributionTypeClass}>{item.type}</span>}
                    </div>
                    <div class={distributionTrackClass}>
                      <div
                        class={distributionBarClass}
                        style={{ width: `${Math.max(4, (item.count / maxCount) * 100)}%` }}
                      />
                    </div>
                    <span class={distributionCountClass}>{item.count}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div class={emptyClass}>
                <span class={emptyIconClass}>
                  <Boxes size={20} />
                </span>
                <span class={emptyTitleClass}>页面还没有组件</span>
                <span class={emptyDescClass}>从左侧组件库拖入组件后，这里会显示类型分布。</span>
              </div>
            )}
          </section>

          <section class={sectionClass}>
            <div class={sectionTitleClass}>
              <Layers size={15} />
              结构与数据
            </div>
            <div class={detailGridClass}>
              {detailRows.map((row) => (
                <div key={row.key} class={detailRowClass}>
                  <span class={detailLabelClass}>{row.label}</span>
                  <span
                    class={[detailValueClass, row.key === 'size' || row.key === 'bytes' ? monoClass : ''].join(' ')}
                  >
                    {row.value}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      );
    };
  },
});
