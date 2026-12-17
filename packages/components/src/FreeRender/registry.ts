import { defineAsyncComponent, defineComponent, h, type Component } from 'vue';

/**
 * 组件注册表：type → 异步 loader（静态 `import()` 字面量），重依赖按需拆 chunk。
 */
export type ComponentLoader = () => Promise<Record<string, any>>;
// Schema slots 内部为宽松联合（virtual 条目无 label），这里如实放宽避免与各 Schema 形状冲突。
export type ComponentConfig = Record<string, any>;

export const componentRegistry: Record<string, ComponentLoader> = {
  Flex: () => import('../Container/Flex').then((module) => module.Flex),
  Form: () => import('../Container/Form').then((module) => module.Form),
  Grid: () => import('../Container/Grid').then((module) => module.Grid),
  Div: () => import('../Container/Div').then((module) => module.Div),
  Condition: () => import('../Container/Condition').then((module) => module.Condition),

  SearchForm: () => import('../Scene/SearchForm').then((module) => module.SearchForm),
  TablePro: () => import('../Scene/TablePro').then((module) => module.TablePro),
  MatrixPro: () => import('../Scene/MatrixPro').then((module) => module.MatrixPro),
  ChartPro: () => import('../Scene/ChartPro').then((module) => module.ChartPro),
  CardPro: () => import('../Scene/CardPro').then((module) => module.CardPro),
  DataCard: () => import('../Scene/DataCard').then((module) => module.DataCard),
  PageContainer: () => import('../Scene/PageContainer').then((module) => module.PageContainer),
  TabPanelPage: () => import('../Scene/TabPanelPage').then((module) => module.TabPanelPage),

  Input: () => import('../FormItems/Input').then((module) => module.Input),
  InputNumber: () => import('../FormItems/InputNumber').then((module) => module.InputNumber),
  Select: () => import('../FormItems/Select').then((module) => module.Select),
  DatePicker: () => import('../FormItems/DatePicker').then((module) => module.DatePicker),
  DatePickerRange: () => import('../FormItems/DatePickerRange').then((module) => module.DatePickerRange),
  Radio: () => import('../FormItems/Radio').then((module) => module.Radio),
  CheckBox: () => import('../FormItems/CheckBox').then((module) => module.CheckBox),
  Switch: () => import('../FormItems/Switch').then((module) => module.Switch),
  TextArea: () => import('../FormItems/TextArea').then((module) => module.TextArea),
  TimePicker: () => import('../FormItems/TimePicker').then((module) => module.TimePicker),
  TimePickerRange: () => import('../FormItems/TimePickerRange').then((module) => module.TimePickerRange),
  Segmented: () => import('../FormItems/Segmented').then((module) => module.Segmented),
  Cascader: () => import('../FormItems/Cascader').then((module) => module.Cascader),
  Slider: () => import('../FormItems/Slider').then((module) => module.Slider),
  TreeSelect: () => import('../FormItems/TreeSelect').then((module) => module.TreeSelect),
  Upload: () => import('../FormItems/Upload').then((module) => module.Upload),

  Tabs: () => import('../Functional/Tabs').then((module) => module.Tabs),
  Tab: () => import('../Functional/Tab').then((module) => module.Tab),
  Button: () => import('../Functional/Button').then((module) => module.Button),
  Pagination: () => import('../Functional/Pagination').then((m) => m.Pagination),
  FileUpload: () => import('../Functional/FileUpload').then((module) => module.FileUpload),
  List: () => import('../Functional/List').then((module) => module.List),
  Descriptions: () => import('../Functional/Descriptions').then((module) => module.Descriptions),
  Empty: () => import('../Functional/Empty').then((module) => module.Empty),
  Steps: () => import('../Functional/Steps').then((module) => module.Steps),
  SideList: () => import('../Functional/SideList').then((module) => module.SideList),
  AutoScroll: () => import('../Functional/AutoScroll').then((module) => module.AutoScroll),
  FullscreenButton: () => import('../Functional/FullscreenButton').then((module) => module.FullscreenButton),
  StatValue: () => import('../Functional/StatValue').then((module) => module.StatValue),
  Calendar: () => import('../Functional/Calendar').then((module) => module.Calendar),

  // MicroApp 不经根桶：QiankunApp 的 chunk 必须独立，iframe 不能替它把 qiankun 带进来
  IFrame: () => import('../MicroApp/IFrame').then((module) => module.IFrame),
  QiankunApp: () => import('../MicroApp/QiankunApp').then((module) => module.QiankunApp),

  Composite: () => import('../Composite').then((module) => module.Composite),

  Row: () => import('../LayoutComp/Row').then((module) => module.Row),
  Col: () => import('../LayoutComp/Col').then((module) => module.Col),
  Space: () => import('../LayoutComp/Space').then((module) => module.Space),
  Divider: () => import('../LayoutComp/Divider').then((module) => module.Divider),

  Image: () => import('../BasicComp/Image').then((module) => module.Image),
  Title: () => import('../BasicComp/Title').then((module) => module.Title),
  Text: () => import('../BasicComp/Text').then((module) => module.Text),
  Link: () => import('../BasicComp/Link').then((module) => module.Link),
  Tag: () => import('../BasicComp/Tag').then((module) => module.Tag),

  PieChart: () => import('../Charts/PieChart').then((module) => module.PieChart),
  LineChart: () => import('../Charts/LineChart').then((module) => module.LineChart),
  ColumnChart: () => import('../Charts/ColumnChart').then((module) => module.ColumnChart),
  BarChart: () => import('../Charts/BarChart').then((module) => module.BarChart),
  TinyLine: () => import('../Charts/TinyLine').then((module) => module.TinyLine),
  TinyColumn: () => import('../Charts/TinyColumn').then((module) => module.TinyColumn),
  Progress: () => import('../Charts/Progress').then((module) => module.Progress),
  RingProgress: () => import('../Charts/RingProgress').then((module) => module.RingProgress),
  MapChart: () => import('../Charts/MapChart').then((module) => module.MapChart),
};

/** Config 注册表：同步引入各 Schema（纯数据，不含 echarts/vxe，可进核心 chunk） */
import FlexConfig from '../Container/Flex/Schema';
import FormConfig from '../Container/Form/Schema';
import GridConfig from '../Container/Grid/Schema';
import DivConfig from '../Container/Div/Schema';
import ConditionConfig from '../Container/Condition/Schema';

import SearchFormConfig from '../Scene/SearchForm/Schema';
import TableProConfig from '../Scene/TablePro/Schema';
import MatrixProConfig from '../Scene/MatrixPro/Schema';
import ChartProConfig from '../Scene/ChartPro/Schema';
import CardProConfig from '../Scene/CardPro/Schema';
import DataCardConfig from '../Scene/DataCard/Schema';
import PageContainerConfig from '../Scene/PageContainer/Schema';
import TabPanelPageConfig from '../Scene/TabPanelPage/Schema';

import InputConfig from '../FormItems/Input/Schema';
import InputNumberConfig from '../FormItems/InputNumber/Schema';
import SelectConfig from '../FormItems/Select/Schema';
import DatePickerConfig from '../FormItems/DatePicker/Schema';
import DatePickerRangeConfig from '../FormItems/DatePickerRange/Schema';
import RadioConfig from '../FormItems/Radio/Schema';
import CheckBoxConfig from '../FormItems/CheckBox/Schema';
import SwitchConfig from '../FormItems/Switch/Schema';
import TextAreaConfig from '../FormItems/TextArea/Schema';
import TimePickerConfig from '../FormItems/TimePicker/Schema';
import TimePickerRangeConfig from '../FormItems/TimePickerRange/Schema';
import SegmentedConfig from '../FormItems/Segmented/Schema';
import CascaderConfig from '../FormItems/Cascader/Schema';
import SliderConfig from '../FormItems/Slider/Schema';
import TreeSelectConfig from '../FormItems/TreeSelect/Schema';
import UploadConfig from '../FormItems/Upload/Schema';

import TabsConfig from '../Functional/Tabs/Schema';
import TabConfig from '../Functional/Tab/Schema';
import ButtonConfig from '../Functional/Button/Schema';
import PaginationConfig from '../Functional/Pagination/Schema';
import FileUploadConfig from '../Functional/FileUpload/Schema';
import ListConfig from '../Functional/List/Schema';
import DescriptionsConfig from '../Functional/Descriptions/Schema';
import EmptyConfig from '../Functional/Empty/Schema';
import StepsConfig from '../Functional/Steps/Schema';
import SideListConfig from '../Functional/SideList/Schema';
import AutoScrollConfig from '../Functional/AutoScroll/Schema';
import FullscreenButtonConfig from '../Functional/FullscreenButton/Schema';
import StatValueConfig from '../Functional/StatValue/Schema';
import CalendarConfig from '../Functional/Calendar/Schema';

import IFrameConfig from '../MicroApp/IFrame/Schema';
import QiankunAppConfig from '../MicroApp/QiankunApp/Schema';

import CompositeConfig from '../Composite/Schema';

import RowConfig from '../LayoutComp/Row/Schema';
import ColConfig from '../LayoutComp/Col/Schema';
import SpaceConfig from '../LayoutComp/Space/Schema';
import DividerConfig from '../LayoutComp/Divider/Schema';

import ImageConfig from '../BasicComp/Image/Schema';
import TitleConfig from '../BasicComp/Title/Schema';
import TextConfig from '../BasicComp/Text/Schema';
import LinkConfig from '../BasicComp/Link/Schema';
import TagConfig from '../BasicComp/Tag/Schema';

import PieChartConfig from '../Charts/PieChart/Schema';
import LineChartConfig from '../Charts/LineChart/Schema';
import ColumnChartConfig from '../Charts/ColumnChart/Schema';
import BarChartConfig from '../Charts/BarChart/Schema';
import TinyLineConfig from '../Charts/TinyLine/Schema';
import TinyColumnConfig from '../Charts/TinyColumn/Schema';
import ProgressConfig from '../Charts/Progress/Schema';
import RingProgressConfig from '../Charts/RingProgress/Schema';
import MapChartConfig from '../Charts/MapChart/Schema';

export const configRegistry: Record<string, ComponentConfig> = {
  Flex: FlexConfig,
  Form: FormConfig,
  Grid: GridConfig,
  Div: DivConfig,
  Condition: ConditionConfig,
  PageContainer: PageContainerConfig,
  TabPanelPage: TabPanelPageConfig,

  SearchForm: SearchFormConfig,
  TablePro: TableProConfig,
  MatrixPro: MatrixProConfig,
  ChartPro: ChartProConfig,
  CardPro: CardProConfig,
  DataCard: DataCardConfig,

  Input: InputConfig,
  InputNumber: InputNumberConfig,
  Select: SelectConfig,
  DatePicker: DatePickerConfig,
  DatePickerRange: DatePickerRangeConfig,
  Radio: RadioConfig,
  CheckBox: CheckBoxConfig,
  Switch: SwitchConfig,
  TextArea: TextAreaConfig,
  TimePicker: TimePickerConfig,
  TimePickerRange: TimePickerRangeConfig,
  Segmented: SegmentedConfig,
  Cascader: CascaderConfig,
  Slider: SliderConfig,
  TreeSelect: TreeSelectConfig,
  Upload: UploadConfig,

  Tabs: TabsConfig,
  Tab: TabConfig,
  Button: ButtonConfig,
  Pagination: PaginationConfig,
  FileUpload: FileUploadConfig,
  List: ListConfig,
  Descriptions: DescriptionsConfig,
  Empty: EmptyConfig,
  Steps: StepsConfig,
  SideList: SideListConfig,
  AutoScroll: AutoScrollConfig,
  FullscreenButton: FullscreenButtonConfig,
  StatValue: StatValueConfig,
  Calendar: CalendarConfig,

  IFrame: IFrameConfig,
  QiankunApp: QiankunAppConfig,

  Composite: CompositeConfig,

  Row: RowConfig,
  Col: ColConfig,
  Space: SpaceConfig,
  Divider: DividerConfig,

  Image: ImageConfig,
  Title: TitleConfig,
  Text: TextConfig,
  Link: LinkConfig,
  Tag: TagConfig,

  PieChart: PieChartConfig,
  LineChart: LineChartConfig,
  ColumnChart: ColumnChartConfig,
  BarChart: BarChartConfig,
  TinyLine: TinyLineConfig,
  TinyColumn: TinyColumnConfig,
  Progress: ProgressConfig,
  RingProgress: RingProgressConfig,
  MapChart: MapChartConfig,
};

/** defineAsyncComponent 包装缓存：模块级共享，避免每次渲染重建组件定义 */
const LoadingFallback = defineComponent({
  setup: () => () => h('div', { style: 'min-height: 40px', 'data-fc-async-fallback': '' }),
});

export { LoadingFallback };

/** 组件 chunk 预加载缓存：同一 loader 只触发一次；成功后解析器直接同步渲染该组件 */
const preloadedLoaders = new Map<ComponentLoader, Promise<unknown>>();
const preloadedComponents = new Map<ComponentLoader, Component>();

/** 构造解析器（可注入覆盖：FreeRender 的 registry prop 会先合并再调用本工厂），每个解析器独立缓存包装。 */
export function createRegistryResolver(
  components: Record<string, ComponentLoader>,
  configs: Record<string, ComponentConfig>,
) {
  const cache = new Map<string, Component>();
  return {
    resolveComponent(type: string): Component | undefined {
      const loader = components[type];
      if (!loader) return undefined;
      // 已解析过的类型必须一直返回同一个组件：先异步包装、预加载完成后再换成同步组件，
      // Vue 会把它当成不同类型整棵卸载重挂（首屏图表 / 表格 loading 反复重来）。
      const cached = cache.get(type);
      if (cached) return cached;
      // 预加载过就同步返回组件实现：再套 defineAsyncComponent 会让嵌套组件按层逐个异步解析，
      // 页面仍会一层一层地冒出来
      const preloaded = preloadedComponents.get(loader);
      if (preloaded) return preloaded;
      const comp = defineAsyncComponent({
        loader,
        loadingComponent: LoadingFallback,
        delay: 200,
        suspensible: false,
      });
      cache.set(type, comp);
      return comp;
    },
    resolveConfig(type: string): ComponentConfig | undefined {
      return configs[type];
    },
  };
}

/** 默认解析器（内置全量注册表），供 FreeRender 无注入时使用。
 * Schema 查找命名为 resolveComponentConfig，避免与 ./resolveConfig.ts 的 resolveConfig 冲突。 */
export const { resolveComponent, resolveConfig: resolveComponentConfig } = createRegistryResolver(
  componentRegistry,
  configRegistry,
);

/**
 * 预加载页面用到的全部组件实现。
 *
 * 不预加载时，每个组件都是独立的异步 chunk：首次进入页面会按 chunk 到达顺序逐个出现
 * （SearchForm 输入框一个一个冒出来、图表/表格的占位分开挂载）。调用方在挂载前 await 一次，
 * 所有组件在同一个微任务里就绪，页面一次画出来。
 */
export function preloadComponentTypes(
  types: Iterable<string>,
  components: Record<string, ComponentLoader> = componentRegistry,
): Promise<void> {
  const tasks: Promise<unknown>[] = [];
  for (const type of new Set(types)) {
    const loader = components[type];
    if (!loader) continue;
    let task = preloadedLoaders.get(loader);
    if (!task) {
      task = Promise.resolve()
        .then(() => loader())
        .then((component) => {
          if (component) preloadedComponents.set(loader, component);
          return component;
        })
        .catch(() => undefined);
      preloadedLoaders.set(loader, task);
    }
    tasks.push(task);
  }
  return Promise.all(tasks).then(() => undefined);
}
