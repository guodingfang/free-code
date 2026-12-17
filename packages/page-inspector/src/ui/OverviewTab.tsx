import { defineComponent, PropType } from 'vue';
import {
  AlignLeft,
  BetweenVerticalStart,
  Blocks,
  BookOpen,
  Boxes,
  Calendar,
  ChartBar,
  ChartColumn,
  ChartLine,
  ChartPie,
  CircleDot,
  Clock,
  Columns2,
  Container,
  CornerDownRight,
  FileDigit,
  FileJson,
  FileText,
  Frame,
  GalleryHorizontalEnd,
  Gauge,
  GitBranch,
  Grid3x3,
  Hash,
  IdCard,
  Image,
  Layers,
  LayoutGrid,
  LayoutPanelTop,
  Link2,
  List,
  ListChecks,
  ListOrdered,
  ListTree,
  Minus,
  Maximize,
  TrendingUp,
  Map as MapIcon,
  Monitor,
  MousePointerClick,
  Network,
  PanelTop,
  Rows2,
  Rows3,
  Search,
  Shapes,
  SlidersHorizontal,
  SquareDashed,
  SquareStack,
  Table2,
  Tag,
  TextCursorInput,
  ToggleLeft,
  Type,
  Upload,
  Variable,
  Zap,
} from '@free-code/icons';
import { CHART_TYPES, CONTAINER_TYPES, FORM_ITEM_TYPES, TABLE_TYPES } from '../analyze/taxonomy';
import type { PageReport } from '../analyze/types';
import {
  detailIconClass,
  detailLabelClass,
  detailPanelClass,
  detailRowClass,
  detailValueClass,
  emptyClass,
  emptyDescClass,
  emptyIconClass,
  emptyTitleClass,
  metricBodyClass,
  metricCardClass,
  metricExtraClass,
  metricGridClass,
  metricIconClass,
  metricLabelClass,
  metricValueClass,
  metricValueLineClass,
  monoClass,
  sectionClass,
  sectionTitleClass,
  sectionTitleMetaClass,
  typeGridClass,
  typeTileClass,
  typeTileCountClass,
  typeTileHeadClass,
  typeTileIconClass,
  typeTileLabelClass,
  typeTileMetaClass,
  typeTileShareClass,
  typeTileTypeClass,
} from './styles';

interface MetricCard {
  key: string;
  label: string;
  value: string;
  extra?: string;
  icon: any;
}

interface DetailRow {
  key: string;
  label: string;
  value: string;
  icon: any;
}

/** 内置组件类型 → 图标；与左侧组件库的图标语义保持一致 */
const TYPE_ICONS: Record<string, any> = {
  // 场景组件
  SearchForm: Search,
  TablePro: Table2,
  MatrixPro: Grid3x3,
  ChartPro: ChartColumn,
  PageContainer: Frame,
  TabPanelPage: PanelTop,
  CardPro: SquareStack,
  DataCard: IdCard,
  // 功能组件
  Tabs: GalleryHorizontalEnd,
  Tab: PanelTop,
  Button: MousePointerClick,
  Modal: Frame,
  FileUpload: Upload,
  List: List,
  AutoScroll: ListOrdered,
  FullscreenButton: Maximize,
  StatValue: TrendingUp,
  Calendar: Calendar,
  Condition: GitBranch,
  Descriptions: FileText,
  Empty: SquareDashed,
  Steps: ListChecks,
  Pagination: Rows3,
  // 基础组件
  Image: Image,
  Title: Type,
  Text: AlignLeft,
  Link: Link2,
  Tag: Tag,
  Card: SquareStack,
  // 容器组件
  Page: Frame,
  Form: LayoutPanelTop,
  Flex: Columns2,
  Grid: Grid3x3,
  Div: SquareDashed,
  // 表单组件
  Input: TextCursorInput,
  TextArea: TextCursorInput,
  InputNumber: Hash,
  Select: ListTree,
  Cascader: ListTree,
  TreeSelect: ListTree,
  DatePicker: Calendar,
  DatePickerRange: Calendar,
  TimePicker: Clock,
  TimePickerRange: Clock,
  Radio: CircleDot,
  CheckBox: CircleDot,
  Switch: ToggleLeft,
  Segmented: SlidersHorizontal,
  Slider: SlidersHorizontal,
  Upload: Upload,
  // 图表组件
  PieChart: ChartPie,
  LineChart: ChartLine,
  ColumnChart: ChartColumn,
  TinyLine: ChartLine,
  TinyColumn: ChartColumn,
  BarChart: ChartBar,
  Progress: Gauge,
  RingProgress: Gauge,
  MapChart: MapIcon,
  // 布局组件
  Space: BetweenVerticalStart,
  Divider: Minus,
  Row: Rows2,
  Col: Columns2,
  // 微服务
  IFrame: Monitor,
  QiankunApp: Boxes,
};

/** 未登记的类型按分类兜底，业务 / 自定义组件用积木图标 */
function iconOfType(type: string): any {
  const icon = TYPE_ICONS[type];
  if (icon) return icon;
  if (TABLE_TYPES.has(type)) return Table2;
  if (CHART_TYPES.has(type)) return ChartColumn;
  if (FORM_ITEM_TYPES.has(type)) return TextCursorInput;
  if (CONTAINER_TYPES.has(type)) return Container;
  return Blocks;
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
        { key: 'elements', label: '组件总数', value: String(metrics.elementCount), icon: Boxes },
        { key: 'depth', label: '最大层级', value: String(metrics.maxDepth), icon: Layers },
        { key: 'formItems', label: '表单字段', value: String(metrics.formItemCount), icon: TextCursorInput },
        { key: 'containers', label: '容器组件', value: String(metrics.containerCount), icon: Container },
        { key: 'charts', label: '图表', value: String(metrics.chartCount), icon: ChartColumn },
        { key: 'tables', label: '表格', value: String(metrics.tableCount), icon: Table2 },
        {
          key: 'apis',
          label: '接口',
          value: String(metrics.apiCount),
          extra: metrics.autoLoadApiCount ? `自动加载 ${metrics.autoLoadApiCount}` : undefined,
          icon: Network,
        },
        { key: 'variables', label: '变量', value: String(metrics.variableCount), icon: Variable },
        { key: 'dicts', label: '字典', value: String(metrics.dictCount), icon: BookOpen },
      ];
    };

    const buildDetailRows = (): DetailRow[] => {
      const { metrics } = props.report;
      return [
        { key: 'roots', label: '根组件', value: String(metrics.rootCount), icon: GitBranch },
        { key: 'leaves', label: '叶子组件', value: String(metrics.leafCount), icon: CornerDownRight },
        {
          key: 'maxChildren',
          label: '子组件最多',
          value: metrics.maxChildren ? `${metrics.maxChildren.parentName}（${metrics.maxChildren.count} 个）` : '—',
          icon: Rows3,
        },
        {
          key: 'custom',
          label: '业务 / 自定义组件',
          value: String(metrics.customElementCount),
          icon: Blocks,
        },
        { key: 'events', label: '事件动作', value: String(metrics.eventActionCount), icon: Zap },
        { key: 'types', label: '组件类型数', value: String(metrics.typeDistribution.length), icon: Shapes },
        { key: 'size', label: '页面 JSON 体积', value: metrics.schemaSizeLabel, icon: FileJson },
        { key: 'bytes', label: 'UTF-8 字节数', value: String(metrics.schemaBytes), icon: FileDigit },
      ];
    };

    /** 占比文案：不足 1% 单独处理，避免整列显示 0% */
    const formatShare = (count: number, total: number): string => {
      if (!total) return '0%';
      const percent = (count / total) * 100;
      if (percent > 0 && percent < 1) return '<1%';
      return `${Math.round(percent)}%`;
    };

    return () => {
      const { metrics } = props.report;
      const metricCards = buildMetricCards();
      const detailRows = buildDetailRows();
      const typeTotal = metrics.typeDistribution.reduce((total, item) => total + item.count, 0);

      return (
        <div>
          <section class={sectionClass}>
            <div class={sectionTitleClass}>
              <LayoutGrid size={15} />
              规模指标
            </div>
            <div class={metricGridClass}>
              {metricCards.map((card) => {
                const CardIcon = card.icon;
                return (
                  <div key={card.key} class={metricCardClass}>
                    <span class={metricIconClass}>
                      <CardIcon size={15} />
                    </span>
                    <div class={metricBodyClass}>
                      <div class={metricValueLineClass}>
                        <span class={metricValueClass}>{card.value}</span>
                        {card.extra ? <span class={metricExtraClass}>{card.extra}</span> : null}
                      </div>
                      <span class={metricLabelClass}>{card.label}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section class={sectionClass}>
            <div class={sectionTitleClass}>
              <Boxes size={15} />
              组件构成
              {metrics.typeDistribution.length ? (
                <span class={sectionTitleMetaClass}>{metrics.typeDistribution.length} 种类型</span>
              ) : null}
            </div>
            {metrics.typeDistribution.length ? (
              <div class={typeGridClass}>
                {metrics.typeDistribution.map((item) => {
                  const TypeIcon = iconOfType(item.type);
                  return (
                    <div
                      key={item.type}
                      class={typeTileClass}
                      title={`${item.label} · ${item.type} · ${item.count} 个`}
                    >
                      <div class={typeTileHeadClass}>
                        <span class={typeTileIconClass}>
                          <TypeIcon size={13} />
                        </span>
                        <span class={typeTileCountClass}>{item.count}</span>
                      </div>
                      <span class={typeTileLabelClass}>{item.label}</span>
                      <div class={typeTileMetaClass}>
                        {item.label === item.type ? null : <span class={typeTileTypeClass}>{item.type}</span>}
                        <span class={typeTileShareClass}>{formatShare(item.count, typeTotal)}</span>
                      </div>
                    </div>
                  );
                })}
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
            <div class={detailPanelClass}>
              {detailRows.map((row) => {
                const RowIcon = row.icon;
                return (
                  <div key={row.key} class={detailRowClass}>
                    <span class={detailIconClass}>
                      <RowIcon size={13} />
                    </span>
                    <span class={detailLabelClass}>{row.label}</span>
                    <span
                      class={[detailValueClass, row.key === 'size' || row.key === 'bytes' ? monoClass : '']
                        .filter(Boolean)
                        .join(' ')}
                      title={row.value}
                    >
                      {row.value}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      );
    };
  },
});
