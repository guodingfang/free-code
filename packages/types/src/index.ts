import type { VNode, CSSProperties } from 'vue';
import type { EffectConfig } from './effect';
import type { EnvKey } from './env';
import type { PageEnv } from './pageEnv';
import { resolveMicroAppConfig, type PageMicroAppConfig } from './microApp';
import type { PageRuntimeSortConfig } from './runtimeSort';
import type { LoadingPlaceholderConfig, ComponentLoadingPlaceholderOverride } from './loadingPlaceholder';
import type { PageRuntimeMockConfig } from './runtimeMock';
import type { MaterialType } from './material';

export * from './styleSet';
export * from './effect';
export * from './theme';
export * from './env';
export * from './microApp';
export * from './orderable';
export * from './pageEnv';
export * from './runtimeSort';
export * from './runtimeMock';
export * from './loadingPlaceholder';
export * from './knowledge';
export * from './material';
export interface IDragTarget {
  icon?: string;
  name: string;
  type: string;
}

export interface IDragTargetItem {
  id: string;
  type: string;
  name: string;
  /** 组合组件 / 业务组件的编码：childTypes 按 code 判定，不能用泛化的 type 代替 */
  code?: string;
  /** 组合组件（type === 'Composite'）拖入时的定义快照 */
  definition?: ComponentAssetContent;
}
export interface ComItemType {
  id: string;
  type: string;
  name: string | number;
  parentId?: string;
  elements: ComItemType[];
  slots?: SlotElements[];
  remoteUrl?: string;
  remoteConfigUrl?: string;
  remoteCssUrl?: string;
}

export interface SlotElements {
  /** 插槽名（不含 default），如 'header' */
  name: string;
  elements: ComItemType[];
}

export interface ComponentSlotDef {
  /** 对应 Vue 组件的 slot 名（不含 default） */
  name: string;
  label: string;
  placeholder?: string;
  required?: boolean;
  allowedTypes?: string[];
  /** 虚拟条目（非真实 Vue 插槽），仅用于 DropZoneSlot 展示；默认 false */
  virtual?: boolean;
  props?: Record<string, any>;
}
export interface ComponentType<T = any> {
  id: string;
  type: string;
  name: string;
  remoteUrl?: string;
  remoteConfigUrl?: string;
  remoteCssUrl?: string;
  parentId?: string;
  config: ConfigType<T>;
  // 展示用事件，与 config.events 不同
  events?: Array<{ name: string; value: string }>;
  // 展示用方法，与配置中的方法不同
  methods: ComponentMethodType[];
  /** @deprecated 改用页面级 apis + config.api 引用；仅为兼容存量 mock 保留 */
  api: { [key: string]: any };
  elements: ComponentType<T>[];
  slots?: Array<{
    name: string;
    elements: ComponentType<T>[];
  }>;
}

/**
 * elementsMap 的扁平条目：只存组件自身数据；`never` 让写入子结构 / 递归读取变成编译错误。
 */
export type ComponentEntryType<T = any> = Omit<ComponentType<T>, 'elements' | 'slots'> & {
  elements?: never;
  slots?: never;
};

/** 表格列展示覆盖：键是列的业务键（field / title），不是下标 —— 脚本换列时不会错位 */
export interface TableColumnView {
  /** 顺序；未列出的新列追加末尾 */
  order?: string[];
  /** 隐藏；键消失只是暂时用不上，仍然保留在存储里 */
  hidden?: string[];
  /** 固定；空串表示显式取消固定 */
  fixed?: Record<string, 'left' | 'right' | ''>;
}

/** 图表系列展示覆盖：按图表分组（grid）分别记 */
export interface ChartGridView {
  /** 图表分组顺序，键是 grid 的 title */
  gridOrder?: string[];
  /** gridKey → 系列顺序 */
  seriesOrder?: Record<string, string[]>;
  /** gridKey → 被隐藏的系列 */
  hidden?: Record<string, string[]>;
}

/**
 * 展示覆盖：在结构脚本**之后**应用。
 * 脚本产出什么就给什么排序/显隐，而不是去改脚本的输入字段（那样会被脚本整体覆盖）。
 */
export interface DisplayOverride {
  table?: TableColumnView;
  chart?: ChartGridView;
  /**
   * 其余「组件内部有序列表」的覆盖（数据项 / 描述条目 / 步骤 / 列表项…）。
   * 键是 `ORDERABLE_LISTS` 里的 `key`，值是按键（不是下标）的顺序与隐藏。
   */
  lists?: Record<string, { order?: string[]; hidden?: string[] }>;
}

export interface ConfigType<T = any> {
  props: T;
  scopeCss: string;
  scopeStyle: CSSProperties;
  style: CSSProperties; // 合并后的最终样式
  events: EventType[];
  // 引用页面级 apis
  api: ApiRef;
  source: any; // 运行时由 DataEngine 注入解析结果
  /** 元素级样式集 id；undefined 表示继承父级 */
  styleSetId?: string;
  /** 顺序即效果层叠加顺序 */
  effects?: EffectConfig[];
  /** 列/系列的顺序与显隐；在结构脚本之后应用，脚本启用时同样生效 */
  displayOverride?: DisplayOverride;
  /** 组件级加载占位覆盖；缺省跟随页面设置 */
  loadingPlaceholder?: ComponentLoadingPlaceholderOverride;
}

export interface ApiConfig {
  sourceType: 'json' | 'api' | 'variable' | 'download';
  id: string;
  source: any;
  sourceField:
    | string
    | {
        type: 'static' | 'variable';
        value: string;
      };
  name?: {
    type: 'variable' | 'static';
    value: string;
  };
}

export type ActionType = 'callApi' | 'refresh' | 'message' | 'resetVariable' | 'setVariable' | 'download';

/** 按顺序执行；continueOnError 控制异常是否中断 */
export interface Action {
  type: ActionType;
  params: Record<string, any>;
  continueOnError?: boolean; // 默认 false：异常中断后续动作
}

/** query 走 URL 查询串，body 走请求体 */
export type ApiArgMode = 'query' | 'body';

/** 动态参数（callApi 与接口自动加载共用，apiId 除外）；值可含 {{ }}，运行期按上下文求值 */
export interface ApiArgs {
  args?: Record<string, any>;
  /** 逐参数归置；缺省按方法默认（GET→query，其余→body） */
  argModes?: Record<string, ApiArgMode>;
  /**
   * 「展开对象」参数：求值后须为普通对象，其字段按 mode 并入请求参数；显式 args 同名优先。
   */
  spreadArgs?: Array<{ value: any; mode?: ApiArgMode }>;
}

export interface CallApiParams extends ApiArgs {
  apiId: string;
}

export interface ResetVariableParams {
  /** 变量完整路径：`a.b` 只重置该属性，祖先与后代同选时忽略后代。 */
  paths: string[];
}

export interface SetVariableParams {
  /** 变量完整路径；数组按路径写入，如 ['searchParams', 'size'] */
  path: string | string[];
  /** 运行时按表达式求值后的新值 */
  value: any;
}

export interface EventType<T = Action> {
  nickName: string;
  eventName: string;
  actions: T[];
}

/**
 * 表格操作列的单个按钮。
 *
 * 只描述「这一行上的这一列」要做什么，动作复用事件系统的 `Action`：
 * 调接口 / 刷新 / 提示 / 改变量，能力与组件事件一致，不额外发明动作类型。
 */
export interface TableActionButton {
  /** 按钮文字，如「编辑」「删除」 */
  label: string;
  /** 按钮样式，透传 ElButton 的 type（primary / danger / success / warning / info）；空 = 默认 */
  type?: string;
  /** 是否无底文字按钮（对应 ElButton 的 link），shaanxi 的「编辑 / 下载 / 删除」多是这种 */
  link?: boolean;
  /** 二次确认文案；留空不确认 */
  confirmText?: string;
  /**
   * 行级禁用条件表达式，运行期按 `{{ $event.row.x }}` 求值；留空恒可用。
   * 求值失败按「可用」处理，避免表达式写错把操作整列锁死。
   */
  disabledWhen?: string;
  /** 按顺序执行的动作 */
  actions: Action[];
}

/**
 * 操作列标记：`column.actionButtons` 有值即视为操作列。
 *
 * 不复用 `column.type`：后者是 vxe 原生列类型（seq / checkbox / expand / html），
 * 两者语义不同，混用会互相覆盖。
 */

export interface ActionNode<T> {
  action: T;
  next: (ActionNode<T> & { success: ActionNode<T>; fail: ActionNode<T> }) | null;
}

export interface MethodsAction {
  name: string;
  target: string;
  method: string;
  data: Array<{ key: string; value: string }>;
}

export interface ConfirmAction {
  name: string;
  type: 'confirm' | 'info' | 'success' | 'error' | 'warning';
  title: string;
  content: string;
  okText: string;
  cancelText: string;
}

export interface MessageAction {
  type: 'info' | 'success' | 'error' | 'warning';
  content: string;
  duration: number;
}

export interface NotifacationAction {
  type: 'info' | 'success' | 'error' | 'warning';
  message: string;
  description: string;
  placement: 'top' | 'topLeft' | 'topRight' | 'bottom' | 'bottomLeft' | 'bottomRight';
  duration: number;
}

export interface ComponentMethodType {
  name: string;
  title: string;
}

export interface JumpLinkAction {
  url: string;
  jumpType: 'route' | 'micro' | 'link';
  isNewWindow: boolean;
}

export interface VariableAction {
  assigmentType: 'assigment' | 'reset';
  assigmentWay: 'static' | 'dynamic';
  name: string;
  value: any;
}

export interface CopyAction {
  content: string;
}

export interface ApiType {
  id: string;
  name: string;
  url: string;
  testApi: string;
  preApi: string;
  prdApi: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  sourceType?: string;
  // 静态数据源映射
  source: any;
  // 数据源取值映射，如 { code: { list: [] } } 配 sourceField: 'list'
  sourceField: string;
  contentType: string;
  baseApi?: string;
  sendOn?: string;
  replaceData: 'merge' | 'cover' | 'reserve';
  params?: {
    [key: string]: any;
  };
  isCors: boolean;
  result: {
    code: string;
    codeValue: number;
    data: string;
    msg: string;
  };
  tips?: {
    success: string;
    fail: string;
    isError: boolean;
  };
}

export type ApiSourceType = 'api' | 'database' | 'static' | 'expression';

/** 契约字段来源通道，合并权重 manual > consumed > sample；stale = 曾为 consumed 但页面已不再引用（只标灰） */
export type FieldOrigin = 'consumed' | 'sample' | 'manual' | 'stale';

export interface ContractField {
  name: string;
  type: 'string' | 'number' | 'integer' | 'boolean' | 'object' | 'array';
  /** array 时的行/元素结构 */
  items?: ContractField;
  /** object 时的子字段树 */
  properties?: ContractField[];
  /** 导出时收拢成父级对象的 required[] */
  required?: boolean;
  format?: string;
  description?: string;
  example?: unknown;
  enum?: unknown[];
  origin: FieldOrigin;
}

/** URL 侧入参；body 单独走 ApiContract.requestBody */
export interface ContractParam {
  name: string;
  in: 'query' | 'path' | 'header';
  type: 'string' | 'number' | 'integer' | 'boolean';
  required?: boolean;
  description?: string;
  example?: unknown;
}

/** 接口出入参契约；responseData 是解包后的那一层，裸数组用 responseIsArray，分页用 list + total。 */
export interface ApiContract {
  requestParams?: ContractParam[];
  requestBody?: ContractField;
  responseData?: ContractField[];
  /** 响应顶层即数组（行字段直接挂在 responseData 上） */
  responseIsArray?: boolean;
  /** 分页指针（响应形如 { listField: [...], totalField: n }） */
  pagination?: { listField?: string; totalField?: string };
  /** 推断或人工保存时写入 */
  updatedAt?: string;
}

/** 返回数据写变量的一条规则：source 留空取整个 data，target 留空覆盖整个变量。 */
export interface VariableWriteRule {
  /** 从解包后的 data 取值；留空 = 整个 data */
  source?: string;
  variable: string;
  /** 变量内字段路径；留空 = 覆盖整个变量 */
  target?: string;
}

export interface ApiDefinition {
  id: string;
  name: string;
  description?: string;
  sourceType: ApiSourceType;
  autoLoad: boolean;
  /** 接口级请求参数：自动加载 / 组件绑定 / callApi 的默认来源；同名时事件 args 只覆盖本次。 */
  requestArgs?: ApiArgs;
  /** @deprecated 等价于 requestArgs，运行时按 `requestArgs ?? autoLoadParams` 读取。 */
  autoLoadParams?: ApiArgs;
  /** 挂载型自动加载：设置后等该组件挂载再加载（每会话一次）；组件删除后 id 悬空即跳过。 */
  autoLoadElementId?: string;
  /** Mock 数据（已解信封，运行时直接作为 data）；仅 `useMock === true` 时使用，请求失败不回退。 */
  mockData?: any;
  /** 是否使用 Mock 数据（仅 sourceType==='api'）：true 跳过真实请求，用 mockData（缺失则报错）。 */
  useMock?: boolean;

  // sourceType === 'api' 专属
  url?: string;
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  headers?: Record<string, string>;
  contentType?: string;
  /** 超时（ms） */
  timeout?: number;
  baseApi?: string;
  testApi?: string;
  preApi?: string;
  prdApi?: string;
  sendOn?: string; // 触发时机（预留）
  replaceData?: 'merge' | 'cover' | 'reserve';
  params?: Record<string, any>;
  body?: any;
  isCors?: boolean;
  /** 响应包络映射 */
  result?: { code: string; codeValue: number; data: string; msg: string };
  tips?: { success: string; fail: string; isError: boolean };

  /** @deprecated 只支持整体写入一个变量，请用 `variableWrites`。 */
  writeToVariable?: boolean;
  /** @deprecated 见 `variableWrites`。 */
  variableName?: string;
  /** 字段级写变量（按序执行），写入解包 + 后置拦截器加工后的 data，优先于 writeToVariable。 */
  variableWrites?: VariableWriteRule[];

  // sourceType === 'static' 专属
  data?: any;

  // sourceType === 'expression' 专属
  expression?: string;

  // sourceType === 'database' 专属
  connection?: string;
  sql?: string;

  /** 导入来源；缺省 = 页面自建 */
  source?: ImportSource;

  /** 出入参契约（见 ApiContract）；reference 接口跟随模块 */
  contract?: ApiContract;

  /** 前置/后置拦截器（见 RequestInterceptors）；自建/snapshot 本地编辑，reference 随模块快照覆盖 */
  interceptors?: RequestInterceptors;
  /** reference 页面的本地「追加后置」（不上传模块，模块刷新时保留） */
  interceptorAfter?: AfterRequestRule[];
}

/** 按环境覆盖：键存在且不为 undefined 才覆盖，缺键回落主值 */
export type EnvValueMap = Partial<Record<EnvKey, unknown>>;

/** 规则公共位：when 条件表达式；enabled 启用开关（默认 true） */
export interface RequestInterceptRuleBase {
  /** 条件表达式，truthy 才应用；缺省恒真，解析失败按恒真放行并 warn。 */
  when?: string;
  enabled?: boolean;
  /** 按环境取值：命中当前 env 才求值并覆盖 value；null/''/0/false 也算显式覆盖。 */
  valueByEnv?: EnvValueMap;
}

/** 请求前规则，可 mock/fail 短路；value 存 raw JSON，含 {{ }} 的字符串会求值。 */
export type BeforeRequestRule =
  | (RequestInterceptRuleBase & { op: 'setHeader'; key: string; value: unknown })
  | (RequestInterceptRuleBase & { op: 'delHeader'; key: string })
  | (RequestInterceptRuleBase & { op: 'setParam'; key: string; value: unknown }) // query 参数，与 def.params 同层
  | (RequestInterceptRuleBase & { op: 'delParam'; key: string })
  | (RequestInterceptRuleBase & { op: 'setBody'; path?: string; value: unknown }) // path 空 = 整体替换
  | (RequestInterceptRuleBase & { op: 'setTimeout'; value: number | string })
  | (RequestInterceptRuleBase & { op: 'mock'; value: unknown }) // 短路：value 直接作为成功 data，不发请求
  | (RequestInterceptRuleBase & { op: 'fail'; message: string }); // 短路：抛错走失败路径（不回退 mock）

/** 后置规则：对将写入 st.data 的结果顺序加工（st.rawData 保持原始不加工） */
export type AfterRequestRule =
  | (RequestInterceptRuleBase & { op: 'pick'; path: string })
  | (RequestInterceptRuleBase & { op: 'replace'; value: unknown }) // 求值结果替换 data（ctx 含 data/raw）
  | (RequestInterceptRuleBase & {
      op: 'setColumn';
      path?: string; // 指向数组；空 = data 本身为数组。逐行加工
      field: string; // 每行 row[field] = 求值（计算列）
      value: unknown;
    });

/** 模块 / 页面 / 接口三层共用；均支持按环境取值 */
export interface RequestInterceptors {
  before?: BeforeRequestRule[];
  after?: AfterRequestRule[];
}

/** 作用于 sourceField 提取后的数据，按声明顺序执行；value 含 {{ }} 时求值，path 限定子路径。 */
export type ApiTransform =
  | { type: 'rename'; from: string; to: string; path?: string }
  | { type: 'setValue'; field: string; value: string; path?: string }
  | { type: 'mapTo'; mapping: Record<string, string>; path?: string } // 未列出的字段被丢弃
  | { type: 'toDict'; keyField: string; valueField?: string; path?: string }; // valueField 留空取整行

export interface ApiRef {
  /** apis 字典 key；null = 未绑定 */
  apiId: string | null;
  /** 字段路径（如 'a.b'）；空串 = 整个 data */
  sourceField: string;
  /** 按声明顺序执行；空 / 缺省不生效 */
  transforms?: ApiTransform[];
  /** 页面字典（与 apiId 互斥，优先级 apiId > dictType） */
  dictType?: string;
}

export interface ApiState {
  loading: boolean;
  /** result.data 解包后的数据体 */
  data: any;
  /** 完整响应，未解包 */
  rawData: any;
  error: any;
}

/** 自检期间单数据源的加载记录（DataEngine.load 写入） */
export interface RuntimeSelfCheckProbeRequest {
  apiId: string;
  startedAt: number;
  finishedAt?: number;
  status: 'pending' | 'ok' | 'failed';
  message?: string;
  /** 原始错误名（如 AxiosError / Error），区分网络失败与业务失败 */
  errorName?: string;
  /** 传输层错误（网络 / HTTP 非 2xx），与业务 code 失败区分 */
  isAxiosError?: boolean;
}

/** 自检期间被跳过或失败的变量写入 */
export interface RuntimeSelfCheckProbeVariableWrite {
  apiId: string;
  variable: string;
  target?: string;
  outcome: 'skipped' | 'failed';
  message?: string;
}

/** 自检期间逐条记录（runActions 平时会吞掉这些错误） */
export interface RuntimeSelfCheckProbeAction {
  type: ActionType;
  apiId?: string;
  outcome: 'ok' | 'failed' | 'skipped';
  message?: string;
}

/** 一次事件演练（按 config.events 逐条执行动作） */
export interface RuntimeSelfCheckProbeEvent {
  elementId: string;
  elementName?: string;
  eventName: string;
  /** EventType.nickName，展示用 */
  nickName?: string;
  startedAt: number;
  finishedAt?: number;
  outcome: 'ok' | 'failed';
  actions: RuntimeSelfCheckProbeAction[];
}

/** 运行时自检探针：只有非空时才记录，结束后由调用方取走 */
export interface RuntimeSelfCheckProbe {
  startedAt: number;
  /** 本次要重放的 autoLoad apiId（按 definitions 顺序） */
  apiIds: string[];
  requests: Record<string, RuntimeSelfCheckProbeRequest>;
  variableWrites: RuntimeSelfCheckProbeVariableWrite[];
  /** 事件演练记录（勾选「触发事件动作」时才有内容） */
  events: RuntimeSelfCheckProbeEvent[];
}

/** code 0 = 成功（业务失败也返回 HTTP 200） */
export interface ApiResponse<T = any> {
  code: number;
  data: T;
  message: string;
}

/** snapshot：导入后与模块断开，页面独立维护；reference：运行时从模块实时读取，模块变更自动生效 */
export interface ImportSource {
  mode: 'snapshot' | 'reference';
  moduleId: string;
  moduleCode?: string;
}

export interface PageVariable {
  name: string;
  defaultValue: any;
  type: any;
  description: string;
  /** 导入来源；缺省 = 页面自建 */
  source?: ImportSource;
}

/** 页面引用的字典（pageStore.dicts） */
export interface PageDictRef {
  dictType: string;
  dictTypeName: string;
  description?: string;
  /** 本地 / 快照字典随页面保存；缺省为纯引用，运行时按 source.moduleId 拉取后精确匹配 dictType。 */
  items?: DictEntry[];
  /** 导入来源；缺省 = 页面自建 */
  source?: ImportSource;
}

export interface PageConfigProps {
  theme?: string;
  /** 页面回退 API 前缀（如 /gateway）；模块 envs 命中当前环境时以模块为准，编辑器只读 */
  apiPrefix?: string;
  env?: '' | EnvKey; // '' = 跟随构建期 VITE_ENV，再回落 dev
  /** 超时 ms；模块环境未给超时时回退，编辑器只读 */
  timeout?: number;
  /** 页面级全局拦截器（L2，对本页全部 api 型数据源生效） */
  interceptors?: RequestInterceptors;
  /** 渲染端访客布局调整；缺省 = 关闭。随 schema 存 Mongo，不需要后端加列 */
  runtimeSort?: PageRuntimeSortConfig;
  /** 渲染端访客接口 Mock；缺省 = 不允许 */
  runtimeMock?: PageRuntimeMockConfig;
  /** 组件数据加载占位；缺省 = 开启（骨架屏） */
  loadingPlaceholder?: Partial<LoadingPlaceholderConfig>;
  /**
   * 访问路径（模块内唯一），如 `private-data-management/unit-electricity`。
   *
   * 地址形如 `/<模块 slug>/<path>`；空/缺省 = 未配置，只能用 `/<pageId>` 访问。
   * 后端保存页面时读这个字段并落库到页面元信息（与 `POST /pages/path` 同一套校验）；
   * 回读时它**不出现**在 `/pages/detail`，要取当前值走 `/pages/list`。
   */
  path?: string;
  /** 透传的任意 props（如 showSlotHeader），向后兼容 */
  [key: string]: any;
}

export enum FormType {
  Title = 'Title',
  ColorPicker = 'ColorPicker',
  Collapse = 'Collapse',
  Panel = 'Panel',
  Input = 'Input',
  TextArea = 'TextArea',
  InputSelect = 'InputSelect',
  Switch = 'Switch',
  InputNumber = 'InputNumber',
  Select = 'Select',
  FormList = 'FormList',
  Button = 'Button',
  Card = 'Card',
  Upload = 'Upload',
  Radio = 'Radio',
  RadioGroup = 'RadioGroup',
  MonacoEditor = 'MonacoEditor',
  DatePicker = 'DatePicker',
  Function = 'function',
  Slider = 'Slider',
  Variable = 'Variable',
}

export interface SchemaType {
  type: FormType;
  key: string;
  /** URL 语义字段的物料选择：类型提示；false 关闭选择入口，缺省按字段名自动识别 */
  material?: MaterialType | 'any' | false;
  // 渲染器名称（DI，替代内联 render）
  rendererName?: string;
  style?: CSSProperties;
  label: string;
  name: string | (string | number)[];
  tooltip?: string;
  // label 右侧提示图标
  help?: string;
  valuePropName?: string;
  rules?: any;
  // 表单属性，非 FormItem 属性
  props?: any;
  children?: SchemaType[];
  render?: (props?: any) => VNode;
}

/** props 的非静态取值来源，运行时在 resolveConfig 解析；表达式沿用 {{ }} 字符串。 */
export type PropBindingKind = 'dict' | 'var' | 'api';

export interface PropBinding {
  __bind: PropBindingKind;
  // dict：按 dictType 拉取字典项
  dictType?: string;
  // dict 解析形态：options→[{label,value}]；map→{[code]:label}
  mode?: 'options' | 'map';
  // var：引用页面变量（varKey 即变量 name）
  varKey?: string;
  // api：引用数据源字段（apiId.path）
  apiId?: string;
  path?: string;
  // 绑定前的静态值，解除绑定时回写
  staticValue?: any;
}

export function isPropBinding(value: any): value is PropBinding {
  return !!value && typeof value === 'object' && '__bind' in value;
}

export type PageStatus = 'draft' | 'published' | 'offline';

/** 不含敏感字段 */
export interface UserInfo {
  id: string;
  username: string;
  nickname: string;
  avatar?: string;
  roleIds: string[];
}

/** 含 password，仅 mock 明文存储 */
export interface UserItem extends UserInfo {
  password?: string;
  status: 1 | 0;
  createdAt: string;
  updatedAt: string;
}

export interface RoleItem {
  id: string;
  code: string;
  name: string;
  description?: string;
  /** 支持 '*' 全量与点分前缀（如 pages 覆盖 pages.trash） */
  menuCodes: string[];
  createdAt: string;
  updatedAt: string;
}

/** 目录只做分组；菜单对应一个路由；按钮只是权限点，不参与侧边栏 */
export type MenuType = 'catalog' | 'menu' | 'button';

export interface MenuItem {
  id: string;
  /** null = 顶级 */
  parentId: string | null;
  code: string;
  label: string;
  /** ep/xxx 格式 */
  icon?: string;
  path?: string;
  sort: number;
  visible: boolean;
  type: MenuType;
  createdAt: string;
  updatedAt: string;
}

/**
 * 页面版本号：后端当前是 int32（14），语义化版本落地后同名字段是字符串（1.0.14）。
 * 域层保留原始值（部署 / 回滚要原样回传），展示一律走 @free-code/utils 的 formatPageVersion。
 */
export type PageVersionValue = number | string;

/** 管理字段，与 PageSchema 分离 */
/** publish 的规范化结果：只取新版本号，status / updatedAt 由调用方自行刷新。 */
export interface PagePublishResult {
  /** 新版本号；响应里没有 page 时为 null */
  version: PageVersionValue | null;
}

export interface PageMeta {
  id: string;
  name: string;
  description?: string;
  /**
   * 访问路径（模块内唯一）；缺省 = 未配置，只能用 pageId 访问。
   * 注意：它是**页面元信息**，不在 schema 里（`/pages/detail` 不返回），只有 `/pages/list` 有。
   * schema 侧通过 `config.props.path` 提交，后端保存时走同一套校验。
   */
  path?: string | null;
  /** 必归属模块；历史数据可能为空 */
  moduleId?: string | null;
  /** 后端按 moduleId 派生，只读；未归属为 null */
  moduleName?: string | null;
  status: PageStatus;
  /** 工作副本当前版本号，不是线上版本 */
  version: PageVersionValue;
  author: string | null;
  authorId?: string | null;
  /** 各环境实际部署指针；仅 `/pages/list` 返回，单页操作为 null，未部署为 [] */
  envs?: PageEnvPointer[] | null;
  /** 后端 PageMetaVO 用 `previewImg`（camelCase），不是 snake_case */
  previewImg?: string;
  createdAt: string;
  updatedAt: string;
  /** 软删除标记，后端为 integer 0/1（无"删除时间"字段） */
  deleted: number;
}

export interface PageConfig {
  props: PageConfigProps;
  style: CSSProperties;
  scopeCss: string;
  scopeStyle: CSSProperties;
  events: EventType[];
  /** 页面作为乾坤子应用对外提供服务的开关与集成默认值 */
  microApp?: PageMicroAppConfig;
  api: {
    sourceType: 'json' | 'api';
    id: string;
    source: any;
    sourceField: string;
  };
}

/** 默认值必须六字段齐全：后端把 schema 当不透明 JSON，缺字段读取即崩。 */
export function createDefaultPageConfig(): PageConfig {
  return {
    props: {},
    style: {},
    scopeCss: '',
    scopeStyle: {},
    events: [],
    microApp: { enabled: false, themeMode: 'inherit' },
    api: { sourceType: 'json', id: '', source: {}, sourceField: '' },
  };
}

/** 补齐线上 schema 的 config；所有从后端取整页 schema 的 api 边界都要过这一份。 */
export function resolvePageConfig(raw: unknown): PageConfig {
  const defaults = createDefaultPageConfig();
  const source = (raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}) as Partial<PageConfig>;
  const api = source.api ?? defaults.api;
  return {
    props: source.props ?? defaults.props,
    style: source.style ?? defaults.style,
    scopeCss: source.scopeCss ?? defaults.scopeCss,
    scopeStyle: source.scopeStyle ?? defaults.scopeStyle,
    events: Array.isArray(source.events) ? source.events : defaults.events,
    // resolve 同时剥掉旧版本遗留的 appName / delivery / allowedOrigins
    microApp: resolveMicroAppConfig(source),
    api: {
      sourceType: api.sourceType === 'api' ? 'api' : 'json',
      id: api.id ?? '',
      source: api.source ?? {},
      sourceField: api.sourceField ?? '',
    },
  };
}

/** @deprecated 页面详情不再承载模块数据，一律从 `GET /modules/detail` 取；仅为兼容存量响应保留。 */
export interface PageModuleInfo {
  name?: string;
  /** 模块级 L1 拦截器；单个对象不分环境，规则内用 valueByEnv */
  interceptors?: RequestInterceptors;
}

/** 弹框 / 抽屉层的固定生命周期事件 */
export const PAGE_OVERLAY_EVENTS = [
  { value: 'onOpen', name: '打开事件' },
  { value: 'onClose', name: '关闭事件' },
  { value: 'onConfirm', name: '确认事件' },
  { value: 'onCancel', name: '取消事件' },
] as const;

export type PageOverlayKind = 'modal' | 'drawer';

export interface PageOverlayConfig {
  /** 弹框层事件动作；由编辑器事件面板直接读写 */
  events: EventType[];
  closeOnClickModal?: boolean;
  closeOnPressEscape?: boolean;
  destroyOnClose?: boolean;
  showFooter?: boolean;
  confirmText?: string;
  cancelText?: string;
  closeOnConfirm?: boolean;
}

/** 页面里的独立弹框/抽屉层；和主页面 elements 平级，不占页面布局。 */
export interface PageOverlay {
  id: string;
  kind: PageOverlayKind;
  /** 编辑器里的层名称，如「新增客户」 */
  name: string;
  title: string;
  /** 自动创建的页面变量路径；true 打开，false 关闭 */
  visibleVar: string;
  zIndex: number;
  width?: string;
  height?: string;
  direction?: 'rtl' | 'ltr' | 'ttb' | 'btt';
  elements: ComItemType[];
  elementsMap: Record<string, ComponentEntryType>;
  config: PageOverlayConfig;
}

export interface PageSchema {
  pageId: string;
  pageName: string;
  /** 关联后渲染时应用该模块的样式集主题 */
  moduleId?: string | null;
  /** @deprecated 运行时从 `GET /modules/detail` 取。 */
  moduleName?: string | null;
  /** @deprecated 模块数据（L1 拦截器 / envs / 名称）走 `GET /modules/detail`。 */
  module?: PageModuleInfo | null;
  preview_img?: string;
  config: PageConfig;
  events: Array<{ name: string; value: string }>;
  apis?: Record<string, ApiDefinition>;
  variables?: PageVariable[];
  /** 页面字典随页面 JSON 保存；缺省当空数组，引用模式（无 items）运行时按来源模块拉取 */
  dicts?: PageDictRef[];
  /**
   * 页面级样式集三态：`null` / 缺省跟随模块，`[]` 不使用，数组覆盖。
   * 保存必须发 `null`（后端「缺省 = 保留旧值」，缺省表达不了「切回跟随模块」）。
   */
  styleSetIds?: string[] | null;
  elements: ComItemType[];
  elementsMap: Record<string, ComponentEntryType>;
  /** 独立弹框 / 抽屉层；缺省视为没有 */
  overlays?: PageOverlay[];
}

/** 没有 schema：后端 PageVersionVO 只返回快照元信息，历史内容不在此接口。 */
export interface PageVersionRecord {
  id: string;
  pageId: string;
  version: PageVersionValue;
  operator: string | null;
  operatorId: string | null;
  remark: string | null;
  createdAt: string;
  /** 当前指向该版本的环境，顺序 test → pre → prod；未部署为 []（不是 null） */
  envs: PageEnv[];
}

/** `/pages/deploy` 的返回：某个环境当前指向的版本 */
export interface PageEnvPointer {
  pageId: string;
  env: PageEnv;
  version: PageVersionValue;
  operator: string | null;
  operatorId: string | null;
  deployedAt: string;
}

export interface PageDeployParams {
  id: string | number;
  version: PageVersionValue;
  env: PageEnv;
}

export interface TemplateItem {
  id: string;
  name: string;
  description?: string;
  /** 必归属模块；历史数据可能为空 */
  moduleId?: string | null;
  /** 后端 TemplateVO 用 `previewImg`（camelCase） */
  previewImg?: string;
  author: string | null;
  authorId?: string | null;
  createdAt: string;
  updatedAt: string;
  schema: PageSchema;
}

export interface LogItem {
  id: string;
  operator: string;
  operatorId?: string | null;
  action: string;
  actionLabel: string;
  targetType: string;
  targetId: string;
  detail?: string;
  /** 后端 LogVO 必带，历史数据可能缺失 */
  ip?: string;
  createdAt: string;
}

export interface PageListQuery {
  keyword?: string;
  /** 归属模块过滤；后端 PageListDTO 需同步支持，未支持时模块详情在本地按 moduleId 兜底过滤 */
  moduleId?: string;
  status?: PageStatus | '';
  page: number;
  pageSize: number;
  /** true 查回收站 */
  deleted?: boolean;
}

export interface ListQuery {
  keyword?: string;
  page: number;
  pageSize: number;
}

export interface ListResult<T> {
  list: T[];
  total: number;
}

export interface PageListResult {
  list: PageMeta[];
  total: number;
}

/** 登录仅返回 token + user，权限需另调 GET /api/auth/user */
export interface LoginResult {
  token: string;
  /** access token 有效期（秒） */
  expiresIn: number;
  /** 刷新令牌：不透明随机串，只存 localStorage，不进 URL */
  refreshToken: string;
  user: UserInfo;
}

/** admin 打开的 editor、预览用的 renderer；只作审计与受众标记，不是访问控制（exchange 白名单） */
export type TicketTarget = 'editor' | 'renderer';

/** POST /api/auth/ticket：一次性票据，60s 内有效且只能兑换一次 */
export interface TicketResult {
  ticket: string;
  expiresIn: number;
}

/** 刻意与 LoginResult 同形（类型别名）：login 加字段会一起带过来，不会两边漏一处。 */
export type ExchangeResult = LoginResult;

/** POST /api/auth/refresh：旋转后的一对新令牌（不含 user） */
export interface RefreshResult {
  token: string;
  expiresIn: number;
  refreshToken: string;
}

/** POST /api/auth/logout：access token 已过期时靠它定位用户，触发用户级广播 */
export interface LogoutRequest {
  refreshToken?: string;
}

export interface AuthUserResult {
  user: UserInfo;
  permissions: string[];
  /** 只含 `sys_menu.type=button` 的按钮权限码；admin 为 `['*']`。按钮显隐只看这一份。 */
  actionPermissions?: string[];
}

export interface SystemSettings {
  /** 后端单例 id，保存时需回传 */
  id?: number;
  siteName: string;
  logo?: string;
  footer?: string;
  /** 后端 integer 1/0，api/system.ts 入口转布尔 */
  enableRegister: boolean;
  enableReview: boolean;
  theme?: 'light' | 'dark';
  language?: string;
  /** ICP 备案号 */
  icp?: string;
  updatedAt?: string;
}

export type ModuleStatus = 'enabled' | 'disabled';

export interface ModuleEnvConfig {
  apiPrefix: string;
  baseUrl: string;
  timeout?: number;
  headers?: Record<string, string>;
}

/** 业务域隔离，环境 / 样式 / 字典按模块生效 */
export interface ModuleItem {
  id: string;
  code: string;
  name: string;
  description?: string;
  status: ModuleStatus;
  leader?: string;
  icon?: string;
  /** dev/test/pre/prd；页面级可继承并覆盖 */
  envs: Partial<Record<EnvKey, ModuleEnvConfig>>;
  /** 模块级 L1 拦截器；单个对象不分环境，规则内用 valueByEnv */
  interceptors?: RequestInterceptors;
  styleSetIds?: string[];
  defaultDictScopes?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ModuleListResult {
  list: ModuleItem[];
  total: number;
}

export interface DictEntry {
  code: string;
  label: string;
  sort?: number;
  ext?: Record<string, any>;
}

/** 一个 dictType 含多条 item；moduleIds 空数组 = 全局 */
export interface DictItem {
  id: string;
  dictType: string;
  dictTypeName: string;
  moduleIds: string[];
  items: DictEntry[];
  remark?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DictListResult {
  list: DictItem[];
  total: number;
}

export type DataSourceStatus = 'enabled' | 'disabled';

/** ApiDefinition 超集 + 管理字段；页面以 id 作 apiId 引用，导入时零映射拷贝进 PageSchema.apis（key=id） */
export interface DataSource extends Omit<ApiDefinition, 'id'> {
  id: string; // 即 apiId
  code: string;
  moduleIds: string[];
  status: DataSourceStatus;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DataSourceListResult {
  list: DataSource[];
  total: number;
}

/** 组件类别：系统基础组件 / 组合组件 / 业务组件 */
export type ComponentCategory = 'system' | 'composite' | 'business';

/** 后端 status integer：0 停用 / 1 启用 / 2 下线 / 3 废弃 */
export type ComponentStatus = 0 | 1 | 2 | 3;

/** 可自包含渲染的子树；拖入页面时整体快照并重映射 ID */
export interface ComponentAssetContent {
  elements: ComItemType[];
  elementsMap: Record<string, ComponentEntryType>;
}

/**
 * `childTypes` 哨兵：表示禁止任何子组件。空数组 / null 的语义是「不限制」，故用哨兵区分。
 */
export const NO_CHILD_COMPONENT_TYPE = '__none__';

/** 组件列表 / 详情项；type 是类别，schema（system/business）与 content（composite）互斥。 */
export interface ComponentVO {
  id: string;
  /** 组件编码 = PageSchema element.type；创建后不可修改 */
  code: string;
  type: ComponentCategory;
  name: string;
  groupName: string | null;
  /** Iconify 图标名（如 `lucide:table`）；默认取编辑器组件库的 `componentIconMap` */
  icon: string | null;
  description: string | null;
  status: ComponentStatus;
  sort: number | null;
  version: string | null;
  author: string | null;
  authorId: string | null;
  childTypes: string[] | null;
  schemaRef: string | null;
  contentRef: string | null;
  /** 仅详情返回；system / business */
  schema?: Record<string, unknown> | null;
  /** 仅详情或 includeContent=1；composite */
  content?: ComponentAssetContent | null;
  deleted: number;
  createdAt: string;
  updatedAt: string;
}

/** 新建 / 更新组件的请求体；`author` 由后端从登录态取 */
export interface ComponentCreateParams {
  code: string;
  name: string;
  type?: ComponentCategory;
  groupName?: string;
  /** Iconify 图标名（如 `lucide:table`） */
  icon?: string;
  description?: string;
  status?: ComponentStatus;
  sort?: number;
  version?: string;
  childTypes?: string[];
  /** system / business 新建时必填 */
  schema?: Record<string, unknown>;
  /** 仅 composite */
  content?: ComponentAssetContent;
}

export interface ComponentUpdateParams extends ComponentCreateParams {
  id: string;
}

/** 批量导入：按 code upsert，整批一个事务 */
export interface ComponentImportItem extends Omit<ComponentCreateParams, 'status'> {
  status?: ComponentStatus;
  /** 兼容旧注册表导出：1 → 停用；status 优先 */
  disabled?: number;
}

export interface ComponentImportResult {
  total: number;
  created: number;
  updated: number;
  items: Array<{
    id: string;
    code: string;
    action: 'created' | 'updated';
  }>;
}

export interface ComponentListResult {
  list: ComponentVO[];
  total: number;
}

/** 与 PageVariable.type 对齐，保证编辑器导入零映射 */
export type ModuleVariableType = 'string' | 'number' | 'boolean' | 'object';

/** 跨页面复用；编辑器导入后快照为页面变量，code 即 varKey（{{ vars.code }}） */
export interface ModuleVariable {
  id: string;
  /** varKey：{{ vars.code }}，导入时映射为页面变量 name */
  code: string;
  name: string;
  /** 与模块多对多，至少一个 */
  moduleIds: string[];
  valueType: ModuleVariableType;
  value: any;
  description?: string;
  /** 编辑器仅导入 enabled */
  status: 'enabled' | 'disabled';
  createdAt: string;
  updatedAt: string;
}

export interface ModuleVariableListResult {
  list: ModuleVariable[];
  total: number;
}

/** 系统组件（代码定义）/ 自定义组件（DB 或远程） */
export type ComponentConfigSource = 'system' | 'custom';

/** 组件运行时配置（bootstrap 的 `componentConfigs`，数据来自 pg_component） */
export interface ComponentConfigItem {
  id: string;
  /** **组件编码**（element.type），不是类别 */
  type: string;
  /** 组件类别；`source` 把 business/composite 都算 custom，区分三类用它 */
  category: ComponentCategory;
  source: ComponentConfigSource;
  /** 覆盖 Schema 中的 name */
  name: string;
  /** 所属分组（Scene / Form / Charts ...） */
  groupName: string | null;
  sort: number | null;
  /** 是否禁用（不出现在组件仓库）；后端 integer 0/1，入口必须转布尔 —— ElSwitch 拿到非布尔会在挂载时 emit change */
  disabled: boolean;
  /** 扁平类型列表，null / 空 = 不限制；后端没有按插槽限制这一维，别还原成 { 插槽: [...] } */
  childTypes: string[] | null;
  /** Mongo 描述符的 schema.config；composite 无描述符时为 null */
  defaultConfig?: unknown;
  /** 旧接口字段，bootstrap 已不再返回 */
  createdAt?: string;
  updatedAt?: string;
}

/** 文案批量改写的单条目标：props 顶层字段、两级字段（formItem.label）或表格列 title */
export interface CopyValueChange {
  id: string;
  prop: string;
  key?: string;
  index?: number;
  value: string;
}
