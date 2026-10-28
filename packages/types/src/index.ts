import type { VNode, CSSProperties } from 'vue';
import type { EffectConfig } from './effect';
import type { EnvKey } from './env';

export * from './styleSet';
export * from './effect';
export * from './theme';
export * from './env';
/**
 * 可拖拽的目标组件
 * @param icon 组件图片
 * @param name 组件中文名称
 * @param type 组件类型
 * @returns 拖拽对象
 */
export interface IDragTarget {
  icon?: string;
  name: string;
  type: string;
}

/**
 * 拖拽的
 * @param text 组件中文名称
 * @returns 拖拽对象
 */
export interface IDragTargetItem {
  id: string;
  type: string;
  name: string;
  /** 组合组件拖入时携带的定义快照（type === 'Composite'） */
  definition?: ComponentAssetContent;
}
/**
 * 组件最小颗粒度类型定义
 */
export interface ComItemType {
  id: string;
  type: string;
  name: string | number;
  parentId?: string;
  /** ========== default 插槽专用 ========== */
  elements: ComItemType[];
  /** ========== 非 default 插槽（新增） ========== */
  slots?: SlotElements[];
  remoteUrl?: string;
  remoteConfigUrl?: string;
  remoteCssUrl?: string;
}

/** 单一插槽内容项（仅用于非 default 插槽） */
export interface SlotElements {
  /** 插槽名，如 'header', 'footer'（不含 default） */
  name: string;
  /** 插槽中的子组件 */
  elements: ComItemType[];
}

/** 组件插槽配置声明（Schema 中用） */
export interface ComponentSlotDef {
  /** 插槽名（对应 Vue 组件的 slot 名，不含 default） */
  name: string;
  /** 插槽中文显示名称（编辑器用） */
  label: string;
  /** 空状态提示文案 */
  placeholder?: string;
  /** 是否必填 */
  required?: boolean;
  /** 允许放入的组件类型列表（可选） */
  allowedTypes?: string[];
  /** 是否为虚拟条目（非真实 Vue 插槽），仅用于配置 DropZoneSlot 展示。默认 false */
  virtual?: boolean;
  /** 插槽属性配置 */
  props?: Record<string, any>;
}
/**
 * stor中状态对应的组件类型，这是原始的组件类型
 * @param {string} id 组件ID(算法生成)
 * @param {string} type 组件类型，枚举值
 * @param {string} parentId 父组件ID
 * @param {config} config 组件配置
 * @param {events} api 组件自带的事件
 * @param {elements} elements 子组件
 */
export interface ComponentType<T = any> {
  id: string;
  type: string;
  name: string;
  remoteUrl?: string;
  remoteConfigUrl?: string;
  remoteCssUrl?: string;
  parentId?: string;
  config: ConfigType<T>;
  // 属性中用于展示的事件，跟配置中的事件不同
  events?: Array<{ name: string; value: string }>;
  // 属性中用于展示的方法，跟配置中的方法不同
  methods: ComponentMethodType[];
  /** @deprecated 组件私有数据源字典已废弃，改用页面级 apis + config.api 引用；保留仅兼容存量 mock */
  api: { [key: string]: any };
  /** ========== default 插槽专用 ========== */
  elements: ComponentType<T>[];
  /** ========== 非 default 插槽（新增） ========== */
  slots?: Array<{
    name: string;
    elements: ComponentType<T>[];
  }>;
  // [key: string]: any; // 自定义属性，比如事件函数挂载
}

/**
 * elementsMap 的扁平条目：组件自身数据 + 它在树中的位置。
 *
 * 子结构不在条目里重复 —— 结构一律以 pageStore.elements 树为唯一来源，
 * 条目只按 id 提供 config / type / name / parentId。
 * 需要子树的场景（插入、克隆）用 ComponentType，两者按用途分开。
 *
 * `elements?: never` / `slots?: never` 是「禁止携带」标记：`Omit` 只在写对象字面量时
 * 触发多余属性检查，而 `elementsMap[id] = 带 elements 的组件`（变量赋值）照样能编译；
 * 加上 never 后写入侧直接报错，读取侧类型退化为 undefined，递归读子结构必然编译失败。
 */
export type ComponentEntryType<T = any> = Omit<ComponentType<T>, 'elements' | 'slots'> & {
  elements?: never;
  slots?: never;
};

/**
 * 组件配置类型
 */
export interface ConfigType<T = any> {
  props: T; // 组件自身属性
  scopeCss: string; // 自定义css
  scopeStyle: CSSProperties; // 配置的style
  style: CSSProperties; // 合并后的样式
  events: EventType[]; //事件配置
  // 数据源绑定（引用页面级 apis）
  api: ApiRef;
  source: any; // 数据源（运行时由 DataEngine 注入解析结果）
  /** 元素级样式集 id；undefined 表示继承父级 */
  styleSetId?: string;
  /** 交互效果列表；顺序即效果层叠加顺序 */
  effects?: EffectConfig[];
}

/**
 * 组件API简化类型
 */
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

/**
 * 动作类型（action-based 事件系统的动作标识）
 */
export type ActionType = 'callApi' | 'refresh' | 'message' | 'resetVariable';

/**
 * 事件动作（顺序执行，continueOnError 控制异常是否中断）
 */
export interface Action {
  type: ActionType;
  params: Record<string, any>;
  continueOnError?: boolean; // 默认 false：异常中断后续动作
}

/** 动态参数归置通道：query 走 URL 查询串，body 走请求体 */
export type ApiArgMode = 'query' | 'body';

/**
 * 动态参数集合（事件 callApi 与接口自动加载共用，apiId 除外）。
 * 值均可含 {{ }} 表达式，由运行期按各自上下文求值。
 */
export interface ApiArgs {
  args?: Record<string, any>;
  /** 逐参数归置（query/body）；缺省按请求方法默认（GET→query、POST/PUT/DELETE→body） */
  argModes?: Record<string, ApiArgMode>;
  /**
   * 「展开对象」参数：每项的 value 在运行期求值后须为普通对象，
   * 其字段按 mode 并入请求参数；与显式 args 同名时显式参数优先。
   * 编辑器里由「参数名留空」的行产生。
   */
  spreadArgs?: Array<{ value: any; mode?: ApiArgMode }>;
}

/** callApi 动作参数 */
export interface CallApiParams extends ApiArgs {
  apiId: string;
}

/** resetVariable 动作参数 */
export interface ResetVariableParams {
  /**
   * 要重置的变量完整路径（点号分隔，与 `{{ vars.xxx }}` 对应），可同时重置多个：
   * - `searchParams` → 整个变量恢复默认值（对象会整体重置）
   * - `searchParams.size` → 只把该属性恢复默认值中对应属性的值
   * 同时选了祖先与后代时，后代被祖先覆盖（运行时自动去掉）。
   */
  paths: string[];
}

/**
 * 事件类型
 */
export interface EventType<T = Action> {
  nickName: string; // 中文名称
  eventName: string; // 英文标识
  actions: T[]; // 事件行为
}

/**
 * 事件行为
 */
export interface ActionNode<T> {
  action: T;
  next: (ActionNode<T> & { success: ActionNode<T>; fail: ActionNode<T> }) | null;
}

/**
 * 组件方法行为
 */
export interface MethodsAction {
  name: string;
  target: string;
  method: string;
  data: Array<{ key: string; value: string }>;
}

/**
 * 确认框行为
 */
export interface ConfirmAction {
  name: string; // 行为名称
  type: 'confirm' | 'info' | 'success' | 'error' | 'warning'; // 行为类型
  title: string;
  content: string;
  okText: string;
  cancelText: string;
}

/**
 * 确认框行为
 */
export interface MessageAction {
  type: 'info' | 'success' | 'error' | 'warning'; // 行为类型
  content: string;
  duration: number;
}

/**
 * 通知行为
 */
export interface NotifacationAction {
  type: 'info' | 'success' | 'error' | 'warning'; // 行为类型
  message: string;
  description: string;
  placement: 'top' | 'topLeft' | 'topRight' | 'bottom' | 'bottomLeft' | 'bottomRight';
  duration: number;
}

/**
 * 组件方法类型
 */
export interface ComponentMethodType {
  name: string;
  title: string;
}

/**
 * 跳转行为
 */
export interface JumpLinkAction {
  url: string;
  jumpType: 'route' | 'micro' | 'link';
  isNewWindow: boolean;
}

/**
 * 变量赋值
 */

export interface VariableAction {
  assigmentType: 'assigment' | 'reset';
  assigmentWay: 'static' | 'dynamic';
  name: string;
  value: any;
}

/**
 * 内容复制
 */

export interface CopyAction {
  content: string;
}

/**
 * 接口类型定义
 */
export interface ApiType {
  id: string;
  name: string; //接口名称
  url: string;
  stgApi: string;
  preApi: string;
  prdApi: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  sourceType?: string; //数据源类型，枚举值
  // 静态数据源映射
  source: any;
  // 数据源映射，比如：{ code: { list: [] } }，这里sourceField: 'list'
  sourceField: string;
  contentType: string;
  baseApi?: string;
  sendOn?: string;
  replaceData: 'merge' | 'cover' | 'reserve';
  params?: {
    [key: string]: any;
  };
  isCors: boolean;
  // 字段映射
  result: {
    code: string; //状态码字段
    codeValue: number; //成功对应的值
    data: string; //结果字段
    msg: string; //报错字段
  };
  tips?: {
    success: string;
    fail: string;
    isError: boolean; // 是否开启系统错误提示
  };
}

/**
 * 数据源类型（归一化，对齐设计方案 v2）
 */
export type ApiSourceType = 'api' | 'database' | 'static' | 'expression';

/**
 * 契约字段来源通道（决定三通道合并时的权重：manual > consumed > sample）
 * - sample：从样例（mockData / static.data / 运行时数据）自动推断
 * - consumed：从组件消费反推（TablePro 列 / ChartPro 系列 / SearchForm 表单项等）
 * - manual：人工录入/编辑
 * - stale：曾为 consumed 但当前页面已不再引用（只标灰，不自动删）
 */
export type FieldOrigin = 'consumed' | 'sample' | 'manual' | 'stale';

/** 契约字段树节点（递归：object 有 properties，array 有 items） */
export interface ContractField {
  name: string;
  type: 'string' | 'number' | 'integer' | 'boolean' | 'object' | 'array';
  /** array 时：行/元素对象结构 */
  items?: ContractField;
  /** object 时：子字段树 */
  properties?: ContractField[];
  /** 必填（导出时收拢成父级对象的 required[]） */
  required?: boolean;
  format?: string;
  description?: string;
  example?: unknown;
  enum?: unknown[];
  origin: FieldOrigin;
}

/** 接口入参（URL 侧）：query / path / header（body 单独走 ApiContract.requestBody） */
export interface ContractParam {
  name: string;
  in: 'query' | 'path' | 'header';
  type: 'string' | 'number' | 'integer' | 'boolean';
  required?: boolean;
  description?: string;
  example?: unknown;
}

/**
 * 接口出入参契约（挂在 ApiDefinition.contract?，可选）。
 * 解释层模型：信封不存契约 —— responseData 作用于 result.data 解包后的那一层；
 * 分页 = list 数组 + total 标量；裸数组列表由 responseIsArray 表达，responseData 即行字段。
 */
export interface ApiContract {
  /** 请求参数（URL query/path/header） */
  requestParams?: ContractParam[];
  /** 请求体（POST/PUT body，对象树） */
  requestBody?: ContractField;
  /** 出参字段树（信封解包后那一层；含分页数组/裸数组行结构） */
  responseData?: ContractField[];
  /** 响应顶层即数组（行字段直接挂在 responseData 上） */
  responseIsArray?: boolean;
  /** 分页指针（若响应是 { listField: [...], totalField: n } 形态） */
  pagination?: { listField?: string; totalField?: string };
  /** 最后更新时间（推断/人工保存时写） */
  updatedAt?: string;
}

/**
 * 接口返回数据写入页面变量的一条规则（`ApiDefinition.variableWrites`）。
 * 路径写法与表达式一致：对象用点号（`query.size`），数组下标用 `[0]` 或 `.0`。
 */
export interface VariableWriteRule {
  /** 从解包后的 data 取值：`page` / `records.0.id`；留空 = 整个 data */
  source?: string;
  /** 目标页面变量名 */
  variable: string;
  /** 变量内的字段路径：`page` / `query.size`；留空 = 覆盖整个变量 */
  target?: string;
}

/**
 * 页面级数据源定义
 * 改造自 ApiType：sourceType 归一为四类型，保留全部丰富字段，新增 autoLoad / mockData 等
 */
export interface ApiDefinition {
  id: string;
  name: string;
  description?: string;
  sourceType: ApiSourceType;
  /** 页面加载后是否自动请求 */
  autoLoad: boolean;
  /**
   * 接口级请求参数（仅 sourceType === 'api' 有效）。
   * **接口是请求参数的默认来源**：自动加载、组件绑定加载、事件「调用接口」都用这一份，
   * 发请求前用 buildExpressionContext（vars / apis / storage）求值 {{ }}，再合并展开对象。
   * 与 params / body（静态 query/body 基础值）同名时以这里的值为准；
   * 事件动作自带的 args 只覆盖该次调用（`load` 里调用点参数最后合并，优先级最高）。
   */
  requestArgs?: ApiArgs;
  /**
   * @deprecated 旧字段，等价于 requestArgs。运行时按 `requestArgs ?? autoLoadParams` 兼容读取，
   * 编辑器保存时会写入 requestArgs 并自然淘汰该字段。
   */
  autoLoadParams?: ApiArgs;
  /**
   * 自动加载挂载组件 id（elements 树中的元素 id）。
   * 未设置 / 空 = 页面初始化后进入页面队列；设置后等该组件挂载再加载（每个页面会话只触发一次）。
   * 组件被删除后 id 悬空：运行时跳过，编辑器与页面检查给出提示。
   */
  autoLoadElementId?: string;
  /**
   * Mock 数据（已解信封的数据体，运行时**直接**作为 data，不再二次解包）。
   * **仅当 `useMock === true` 时被运行时使用**（不发真实请求）；关闭时完全不参与加载，
   * 请求失败也不会回退到这里。同时仍是契约样例推断的来源。
   */
  mockData?: any;
  /**
   * 是否使用 Mock 数据（仅 sourceType === 'api' 有效）。
   * 为 true：跳过真实请求、直接用 mockData（缺失则加载报错）；
   * 为 false / 未设置：正常请求，失败不回退 mock。
   */
  useMock?: boolean;

  // ===== sourceType === 'api' 专属（保留原 ApiType 丰富字段）=====
  url?: string;
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  headers?: Record<string, string>;
  contentType?: string;
  /** 请求超时（ms） */
  timeout?: number;
  baseApi?: string;
  stgApi?: string; // 测试环境
  preApi?: string; // 预发环境
  prdApi?: string; // 生产环境
  sendOn?: string; // 触发时机（预留）
  replaceData?: 'merge' | 'cover' | 'reserve';
  params?: Record<string, any>;
  body?: any;
  isCors?: boolean;
  /** 响应包络映射 */
  result?: { code: string; codeValue: number; data: string; msg: string };
  tips?: { success: string; fail: string; isError: boolean };

  /**
   * 接口返回的 data 节点是否写入页面变量（每次加载成功后覆盖）。
   * @deprecated 只支持「整体写入一个变量」，请用 `variableWrites`（支持字段级映射与多条）。
   * 运行时在 `variableWrites` 为空时仍兼容读取它。
   */
  writeToVariable?: boolean;
  /**
   * 目标页面变量名（writeToVariable 为 true 时生效；页面中不存在则保存时自动创建）。
   * @deprecated 见 `variableWrites`。
   */
  variableName?: string;
  /**
   * 返回数据写入页面变量：**字段级映射**，可多条，按顺序执行。
   * - `source` 留空 = 整个 data；`target` 留空 = 覆盖整个变量
   * - 写入的是解包 + 后置拦截器加工后的 data（与组件消费到的是同一份）
   * - 与 `writeToVariable / variableName` 同时存在时以这里为准
   */
  variableWrites?: VariableWriteRule[];

  // ===== sourceType === 'static' 专属（原 ApiType.source）=====
  data?: any;

  // ===== sourceType === 'expression' 专属 =====
  expression?: string;

  // ===== sourceType === 'database' 专属 =====
  connection?: string; // 数据源连接名
  sql?: string; // 查询语句 / 表名

  /** 导入来源（从模块导入时标记；缺省视为页面自建） */
  source?: ImportSource;

  /** 出入参契约（可选，见 ApiContract；reference 接口跟随模块） */
  contract?: ApiContract;

  /** 请求前置/后置拦截器（声明式规则，见 RequestInterceptors）
   *  自建 / snapshot 导入：页面本地编辑；reference：随模块 /dataSources 快照权威覆盖 */
  interceptors?: RequestInterceptors;
  /** reference 页面本地「追加后置」（不上传模块；与 contract 一样被 _resolveReferences 保留，不随模块刷新冲掉） */
  interceptorAfter?: AfterRequestRule[];
}

/** 按环境覆盖的载荷：键存在且不为 undefined 才覆盖；缺键回落主值 */
export type EnvValueMap = Partial<Record<EnvKey, unknown>>;

/** 规则公共位：when 可选条件表达式；enabled 启用开关（默认 true，false=临时停用，运行时跳过） */
export interface RequestInterceptRuleBase {
  /**
   * 生效条件：`{{ expr }}` 与裸 `expr` 两种写法都接受，求值 truthy 才应用该规则；空串 / 缺省恒真。
   * 解析失败时按恒真放行并 console.warn（见 @free-code/utils 的 evaluateCondition）。
   */
  when?: string;
  /** 启用开关（缺省视为 true） */
  enabled?: boolean;
  /**
   * 按环境取值：命中当前 env 且该键存在时优先于主值，否则回落 `value`。
   *
   * - 只对**选中的槽位**做 `{{ }}` 求值，其他环境的值不读取、不求值；
   * - `null` / `''` / `0` / `false` 都是显式覆盖，不能按假值回落；
   * - `fail` 规则没有 value，这里的槽位覆盖的是 `message`；
   * - `delHeader` / `delParam` / `pick` 不读该字段（运行时忽略）。
   */
  valueByEnv?: EnvValueMap;
}

/**
 * 前置拦截规则：请求发出前对「已组好的请求」顺序加工；可短路（mock / fail）。
 * value 存 raw JSON：字符串含 {{ }} 经 resolveExpressions 求值，其余按常量；规则命中集合见下。
 * 分环境取值见 `RequestInterceptRuleBase.valueByEnv`（未配置的环境回落 value；fail 覆盖 message）。
 * 表达式 context：{ apis, vars, sessionStorage, localStorage } + env（前/后置通用），
 * 后置另含 data / raw，计算列行内含 row / index；storage 为只读（无 setItem / removeItem）。
 */
export type BeforeRequestRule =
  | (RequestInterceptRuleBase & { op: 'setHeader'; key: string; value: unknown })
  | (RequestInterceptRuleBase & { op: 'delHeader'; key: string })
  | (RequestInterceptRuleBase & { op: 'setParam'; key: string; value: unknown }) // query 参数（与 def.params 同层）
  | (RequestInterceptRuleBase & { op: 'delParam'; key: string })
  | (RequestInterceptRuleBase & { op: 'setBody'; path?: string; value: unknown }) // body 型方法：path 空=整体替换
  | (RequestInterceptRuleBase & { op: 'setTimeout'; value: number | string })
  | (RequestInterceptRuleBase & { op: 'mock'; value: unknown }) // 短路：value 直接作为成功 data，不发请求
  | (RequestInterceptRuleBase & { op: 'fail'; message: string }); // 短路：抛错 → 走失败路径（不回退 Mock 数据）

/**
 * 后置拦截规则：对将写入 st.data 的结果顺序加工（st.rawData 保持原始不加工）。
 * 分环境取值同前置：valueByEnv 覆盖 value，未配置回落 value。
 */
export type AfterRequestRule =
  | (RequestInterceptRuleBase & { op: 'pick'; path: string }) // data = get(data, path)
  | (RequestInterceptRuleBase & { op: 'replace'; value: unknown }) // data = 求值结果（ctx 含 data/raw）
  | (RequestInterceptRuleBase & {
      op: 'setColumn';
      path?: string; // 指向数组（空 = data 本身为数组时直接当数组）；逐行加工
      field: string; // 每行 row[field] = 求值（计算列）
      value: unknown;
    });

/** 一组前置 + 后置拦截规则（模块 / 页面 / 接口三层共用同一结构，均支持按环境取值） */
export interface RequestInterceptors {
  before?: BeforeRequestRule[];
  after?: AfterRequestRule[];
}

/**
 * 组件数据源转换规则（作用于 sourceField 提取后的数据，不改动 dataStore 原始数据）。
 * 数组数据逐项应用；单对象直接应用。多条按声明顺序执行。
 * value 统一用字符串承载「常量或 {{ }} 表达式」：
 *   常量   —— 自动按 number / boolean / null / JSON 对象/数组 / 字符串 解析；
 *   表达式 —— 含 {{ }} 即视为表达式，求值 context 注入 item（当前数据项）、vars、apis。
 * - rename：字段重命名（点号深层路径）
 * - setValue：字段值修改
 * - mapTo：将数据项投影为新对象（目标字段 → 源字段路径），未列出的字段被丢弃
 * - toDict：将数组折叠为键值字典 { [keyField 值]: valueField 值 }，valueField 留空取整行
 *
 * 所有类型均可选 `path`：操作目标子路径（lodash get 语义），留空操作 sourceField 提取后的根数据。
 * 例：sourceField="" + path="list" → 对 data.list 子树执行规则，data.seriesConfig 不受影响。
 */
export type ApiTransform =
  | { type: 'rename'; from: string; to: string; path?: string }
  | { type: 'setValue'; field: string; value: string; path?: string }
  | { type: 'mapTo'; mapping: Record<string, string>; path?: string }
  | { type: 'toDict'; keyField: string; valueField?: string; path?: string };

/**
 * 组件对页面级数据源的引用（存放在 ConfigType.api）
 */
export interface ApiRef {
  /** 引用的页面级 apis 字典 key；null 表示未绑定 */
  apiId: string | null;
  /** 从 data 中提取的字段路径，如 'list'、'a.b'；空串取整个 data */
  sourceField: string;
  /** 数据转换管道（按声明顺序执行；空数组/缺省不生效） */
  transforms?: ApiTransform[];
  /** 绑定页面字典（与 apiId 互斥，优先级：apiId > dictType） */
  dictType?: string;
}

/**
 * 数据源运行时状态（DataEngine 维护）
 */
export interface ApiState {
  loading: boolean;
  /** 已从响应包络提取出的数据体（result.data 之后） */
  data: any;
  /** 完整响应（未提取包络） */
  rawData: any;
  /** 失败原因 / 错误信息 */
  error: any;
}

// ==================== 运行时自检 ====================

/** 自检期间单个数据源的加载记录（由 DataEngine 的 load 写入） */
export interface RuntimeSelfCheckProbeRequest {
  apiId: string;
  startedAt: number;
  finishedAt?: number;
  status: 'pending' | 'ok' | 'failed';
  message?: string;
  /** 原始错误名（如 AxiosError / Error），用于区分网络失败与业务失败 */
  errorName?: string;
  /** axios 抛出的传输层错误（网络 / HTTP 非 2xx），与业务 code 失败区分 */
  isAxiosError?: boolean;
}

/** 自检期间被跳过或失败的变量写入规则（load 内原本只 console.warn） */
export interface RuntimeSelfCheckProbeVariableWrite {
  apiId: string;
  variable: string;
  target?: string;
  outcome: 'skipped' | 'failed';
  message?: string;
}

/** 事件动作的执行结果（自检期间逐条记录，runActions 平时会吞掉这些错误） */
export interface RuntimeSelfCheckProbeAction {
  type: ActionType;
  /** callApi / refresh 的目标数据源 */
  apiId?: string;
  outcome: 'ok' | 'failed' | 'skipped';
  message?: string;
}

/** 一次事件演练：按元素上声明的 config.events 逐条执行动作 */
export interface RuntimeSelfCheckProbeEvent {
  elementId: string;
  elementName?: string;
  eventName: string;
  /** 事件中文名（EventType.nickName），展示用 */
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
  /** 事件演练记录（只有勾选「触发事件动作」时才会有内容） */
  events: RuntimeSelfCheckProbeEvent[];
}

/**
 * 请求响应接口类型
 * @param {number} code 状态码（0 成功）
 * @param {T} data 响应数据
 * @param {string} message 响应消息
 */
export interface ApiResponse<T = any> {
  code: number;
  data: T;
  message: string;
}

/**
 * 模块导入来源标记
 * - snapshot：快照，导入后与模块断开，页面独立维护
 * - reference：引用，运行时从模块实时读取，模块变更自动生效
 */
export interface ImportSource {
  mode: 'snapshot' | 'reference';
  moduleId: string;
  moduleCode?: string;
}

/**
 * 页面变量类型
 */
export interface PageVariable {
  name: string;
  defaultValue: any;
  type: any;
  description: string;
  /** 导入来源（从模块导入时标记；缺省视为页面自建） */
  source?: ImportSource;
}

/** 页面引用的字典（存储在 pageStore.dicts） */
export interface PageDictRef {
  dictType: string;
  dictTypeName: string;
  description?: string;
  /**
   * 页面本地 / 快照字典的条目；随页面 JSON 保存，不请求 /dicts/list。
   * 缺省表示纯引用：运行时按 `source.moduleId` 从模块拉取后精确匹配 dictType
   * （`/dicts/list` 没有 dictType 过滤条件，不能按 type 单查）。
   */
  items?: DictEntry[];
  /** 导入来源（从模块导入时标记；缺省视为页面自建） */
  source?: ImportSource;
}

/**
 * 页面级配置 props（挂在 pageStore.config.props 下）
 */
export interface PageConfigProps {
  theme?: string; // 页面画布主题主色
  /**
   * 页面回退用的 API 前缀（相对路径，如 /gateway）。
   * 模块环境配置（`modules/detail` 的 `envs[当前环境]`）命中时以模块为准；模块没配这个环境才用它。
   * 编辑器里已改为只读展示，存量页面里的值仍参与组包。
   */
  apiPrefix?: string;
  env?: '' | EnvKey; // API 环境（'' = 跟随构建期 VITE_ENV，再回落到 dev）
  /** 请求超时 ms（模块环境配置没给超时时的回退值；编辑器里已改为只读展示） */
  timeout?: number;
  /** 页面级全局请求拦截器（L2；对本页全部 api 型数据源生效，见 RequestInterceptors） */
  interceptors?: RequestInterceptors;
  /** 页面根组件等透传的任意 props（如 showSlotHeader），向后兼容 */
  [key: string]: any;
}

// 面板配置表单类型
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

/**
 * 设置器中渲染的组件类型
 */
export interface SchemaType {
  // 组件类型
  type: FormType;
  // 组件Key
  key: string;
  // 渲染器名称（DI 模式，替代内联 render 函数）
  rendererName?: string;
  // 组件FormItem样式
  style?: CSSProperties;
  // 组件FormItem文本
  label: string;
  // 组件form对象
  name: string | (string | number)[];
  // tooltips
  tooltip?: string;
  // 字段帮助说明：在 label 右侧显示提示图标，鼠标悬浮时展示
  help?: string;
  // Switch节点值
  valuePropName?: string;
  // 表单验证规则
  rules?: any;
  // 表单属性，非FormItem属性
  props?: any;
  // 子节点
  children?: SchemaType[];
  // 渲染函数
  render?: (props?: any) => VNode;
}

/**
 * 属性绑定来源（P0 §2 资源绑定/引用统一机制）
 * config.props 中某 prop 取值非静态时，用一个 PropBinding 描述符表示取值来源。
 * 运行时在 resolveConfig 中把描述符解析为实际值；表达式来源不建描述符（沿用 {{ }} 字符串）。
 */
export type PropBindingKind = 'dict' | 'var' | 'api';

export interface PropBinding {
  __bind: PropBindingKind;
  // dict：组件属性引用字典（dictType），运行时按 dictType 拉取字典项
  dictType?: string;
  // dict 解析形态：options→[{label,value}]；map→{[code]:label}
  mode?: 'options' | 'map';
  // var：引用页面变量（varKey 即页面变量 name，与 {{ vars.xxx }} 一致）
  varKey?: string;
  // api：引用数据源字段（apiId.path）
  apiId?: string;
  path?: string;
  // 绑定前的静态值，编辑器解除绑定时回写
  staticValue?: any;
}

/** 判断一个 prop 值是否为绑定描述符 */
export function isPropBinding(value: any): value is PropBinding {
  return !!value && typeof value === 'object' && '__bind' in value;
}

// ==================== 管理端 / Mock 服务类型 ====================

/** 页面状态 */
export type PageStatus = 'draft' | 'published' | 'offline';

/** 登录用户信息（不含敏感字段） */
export interface UserInfo {
  id: string;
  username: string;
  nickname: string;
  avatar?: string;
  roleIds: string[];
}

/** 用户记录（含 password，仅 mock 明文存储） */
export interface UserItem extends UserInfo {
  password?: string;
  status: 1 | 0;
  createdAt: string;
  updatedAt: string;
}

/** 角色 */
export interface RoleItem {
  id: string;
  code: string;
  name: string;
  description?: string;
  /** 菜单权限编码数组，支持 '*' 全量 与点分前缀（如 pages 覆盖 pages.trash） */
  menuCodes: string[];
  createdAt: string;
  updatedAt: string;
}

/** 菜单项（RBAC 菜单权限树节点） */
export interface MenuItem {
  id: string;
  /** 父级 ID，null 为顶级 */
  parentId: string | null;
  /** 权限编码（如 'pages'、'pages.trash'） */
  code: string;
  /** 显示名称 */
  label: string;
  /** 图标（ep/xxx 格式） */
  icon?: string;
  /** 路由路径 */
  path?: string;
  /** 排序 */
  sort: number;
  /** 是否在菜单中可见 */
  visible: boolean;
  createdAt: string;
  updatedAt: string;
}

/** 页面元数据（管理字段，与 PageSchema 分离） */
export interface PageMeta {
  id: string;
  name: string;
  description?: string;
  /** 归属模块（必归属模块，历史数据可为空） */
  moduleId?: string | null;
  /** 归属模块名称（后端按 moduleId 派生返回，只读展示；未归属时为 null） */
  moduleName?: string | null;
  status: PageStatus;
  version: number;
  author: string;
  /** 后端 PageMetaVO 是 `previewImg`（camelCase），不是 snake_case */
  previewImg?: string;
  createdAt: string;
  updatedAt: string;
  /** 软删除标记，后端是 integer 0/1（没有"删除时间"字段） */
  deleted: number;
}

/** 页面配置（对应 pageStore.config） */
export interface PageConfig {
  props: PageConfigProps;
  style: CSSProperties;
  scopeCss: string;
  scopeStyle: CSSProperties;
  events: EventType[];
  api: {
    sourceType: 'json' | 'api';
    id: string;
    source: any;
    sourceField: string;
  };
}

/**
 * `PageConfig` 的默认值（六字段齐全）。
 *
 * 存在的理由：后端把页面 schema 当**不透明 JSON** 原样存取，不保证 `config` 是完整的 ——
 * 真实网关 `GET /api/demo` 返回的就是 `config: {}`（2026-09-30 实测），后端播种或直接建的
 * 页面同样可能缺字段。而 `PageConfig` 六个字段都是必填，少一个，
 * `pageStore.config.props.interceptors` 这类读取就会抛
 * `Cannot read properties of undefined`，把整块面板的渲染带崩
 * （编辑器「设置」面板就是这么整块白掉的）。
 *
 * 所以默认值只此一份：store 的初始 state 与 api 边界的补齐都用它，免得两处漂移。
 */
export function createDefaultPageConfig(): PageConfig {
  return {
    props: {},
    style: {},
    scopeCss: '',
    scopeStyle: {},
    events: [],
    api: { sourceType: 'json', id: '', source: {}, sourceField: '' },
  };
}

/**
 * 页面详情附带的归属模块信息。
 *
 * @deprecated 页面详情（`/pages/detail`）**不再承载任何模块数据**：模块名称 / L1 拦截器 /
 * 多环境配置一律从 `GET /modules/detail` 取。保留这个类型只为兼容存量响应与外部调用方，
 * 前端运行时（store / 编辑器 / 渲染器）不应再读它。
 */
export interface PageModuleInfo {
  /** 模块名称（替代早期的 moduleName 平铺字段） */
  name?: string;
  /** 模块级 L1 拦截器（单个 Object，不按环境分片；规则内可用 valueByEnv 按环境取值） */
  interceptors?: RequestInterceptors;
}

/** 页面 Schema（editor 生成/消费的完整页面 JSON） */
export interface PageSchema {
  pageId: string;
  pageName: string;
  /** 归属模块（关联后渲染时应用该模块勾选的样式集主题） */
  moduleId?: string | null;
  /**
   * @deprecated 归属模块名称。页面详情已不再作为模块数据来源，运行时从 `GET /modules/detail` 取。
   */
  moduleName?: string | null;
  /**
   * @deprecated 归属模块详情。页面详情不再承载模块数据（L1 拦截器 / envs / 名称都走
   * `GET /modules/detail`），运行时不要再读这个字段。
   */
  module?: PageModuleInfo | null;
  preview_img?: string;
  config: PageConfig;
  events: Array<{ name: string; value: string }>;
  apis?: Record<string, ApiDefinition>;
  variables?: PageVariable[];
  /**
   * 页面字典列表：编辑器的「页面字典」面板导入 / 自建的字典随页面 JSON 一起保存。
   * 缺省当空数组；引用模式（无 items）由运行时按来源模块拉取。
   */
  dicts?: PageDictRef[];
  /** 页面级样式集；undefined 跟随模块，[] 表示不使用 */
  styleSetIds?: string[];
  elements: ComItemType[];
  elementsMap: Record<string, ComponentEntryType>;
}

/**
 * 版本快照记录。
 *
 * **没有 `schema`**：后端 `PageVersionVO` 只返回 id/pageId/version/operator/remark/createdAt 六个字段，
 * 历史版本的页面内容不在这个接口里。原先这里声明了必填的 `schema: PageSchema`，是类型在撒谎 ——
 * 谁照着它去读 `version.schema` 都会拿到 undefined，而编译器不会拦。
 */
export interface PageVersionRecord {
  id: string;
  pageId: string;
  version: number;
  operator: string;
  remark: string;
  createdAt: string;
}

/** 模板 */
export interface TemplateItem {
  id: string;
  name: string;
  description?: string;
  /** 归属模块（必归属模块，历史数据可为空） */
  moduleId?: string | null;
  /** 后端 TemplateVO 是 `previewImg`（camelCase） */
  previewImg?: string;
  author: string;
  createdAt: string;
  updatedAt: string;
  schema: PageSchema;
}

/** 审计日志 */
export interface LogItem {
  id: string;
  operator: string;
  action: string;
  actionLabel: string;
  targetType: string;
  targetId: string;
  detail?: string;
  createdAt: string;
}

/** 页面列表查询 */
export interface PageListQuery {
  keyword?: string;
  status?: PageStatus | '';
  page: number;
  pageSize: number;
  /** true 查回收站 */
  deleted?: boolean;
}

/** 通用分页查询 */
export interface ListQuery {
  keyword?: string;
  page: number;
  pageSize: number;
}

/** 通用分页结果 */
export interface ListResult<T> {
  list: T[];
  total: number;
}

/** 页面列表结果 */
export interface PageListResult {
  list: PageMeta[];
  total: number;
}

/** 登录结果（新契约：登录仅返回 token + user；权限需另调 GET /api/auth/user 拉取） */
export interface LoginResult {
  token: string;
  /** access token 有效期（秒），来自 docs/F3刷新令牌实施方案.md */
  expiresIn: number;
  /** 刷新令牌（不透明随机串，只存 localStorage，不进 URL） */
  refreshToken: string;
  user: UserInfo;
}

/**
 * 票据受众：admin 打开的 editor、预览用的 renderer。
 * **只用于审计与受众标记，不是访问控制**——exchange 是白名单接口，拿票者皆可兑换（F1 §3.5）。
 */
export type TicketTarget = 'editor' | 'renderer';

/** POST /api/auth/ticket —— 一次性票据，60s 内有效且只能兑换一次（F1 §3.2） */
export interface TicketResult {
  ticket: string;
  expiresIn: number;
}

/**
 * POST /api/auth/exchange —— **刻意与 LoginResult 同形**（F1 §3.1）。
 * 写成类型别名而非另立 interface：将来给 login 加字段（如 F-3 的 expiresIn/refreshToken）
 * 会被编译器一起带到 exchange，不会两边漏一处。
 */
export type ExchangeResult = LoginResult;

/** POST /api/auth/refresh —— 旋转后的一对新令牌（不含 user） */
export interface RefreshResult {
  token: string;
  expiresIn: number;
  refreshToken: string;
}

/** POST /api/auth/logout 请求体（access token 已过期时靠它定位用户，触发用户级广播） */
export interface LogoutRequest {
  refreshToken?: string;
}

/** GET /api/auth/user —— 当前用户 + 权限码 */
export interface AuthUserResult {
  user: UserInfo;
  permissions: string[];
}

/** 系统设置 */
export interface SystemSettings {
  /** 后端 SysSettings.id（单例配置，保存时需回传，取自 GET /api/system） */
  id?: number;
  /** 站点名称 */
  siteName: string;
  /** 站点 logo URL */
  logo?: string;
  /** 页脚文字 */
  footer?: string;
  /** 开放注册（后端是 integer 1/0，在 api/system.ts 入口转布尔） */
  enableRegister: boolean;
  /** 页面审核（后端是 integer 1/0，同上） */
  enableReview: boolean;
  /** 默认主题 light | dark */
  theme?: 'light' | 'dark';
  /** 默认语言 */
  language?: string;
  /** ICP 备案号 */
  icp?: string;
  updatedAt?: string;
}

// ============ 模块管理（一级业务域组织单元）============
export type ModuleStatus = 'enabled' | 'disabled';

/** 单个环境配置 */
export interface ModuleEnvConfig {
  apiPrefix: string;
  baseUrl: string;
  timeout?: number;
  headers?: Record<string, string>;
}

/** 模块：业务域隔离，环境/样式/字典按模块生效 */
export interface ModuleItem {
  id: string;
  code: string;
  name: string;
  description?: string;
  status: ModuleStatus;
  leader?: string;
  icon?: string;
  /** 多环境配置：dev/stg/pre/prd（页面级可继承+覆盖） */
  envs: Partial<Record<EnvKey, ModuleEnvConfig>>;
  /** 模块级全局请求拦截器（L1；单个 Object，不分环境分片；规则内可用 valueByEnv 按环境取值） */
  interceptors?: RequestInterceptors;
  /** 关联样式集 id 列表（勾选生效） */
  styleSetIds?: string[];
  /** 默认字典范围：模块级字典 type 列表 */
  defaultDictScopes?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ModuleListResult {
  list: ModuleItem[];
  total: number;
}

// ============ 字典管理（全局/模块级）============
/** 字典条目 */
export interface DictEntry {
  code: string;
  label: string;
  sort?: number;
  ext?: Record<string, any>;
}

/** 字典类型（一个 dictType 含多条 item；moduleIds 与模块多对多，空数组 = 全局） */
export interface DictItem {
  id: string;
  dictType: string;
  dictTypeName: string;
  /** 归属模块（多对多；空数组 = 全局字典） */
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

// 样式集类型与词表见 ./styleSet.ts（在文件顶部统一导出）

// ============ 数据源管理（模块级 API 注册中心）============
export type DataSourceStatus = 'enabled' | 'disabled';

/**
 * 模块级数据源：ApiDefinition 超集 + 管理字段。
 * 页面/组件以 DataSource.id（= apiId）引用；导入页面时零映射拷贝进 PageSchema.apis（key=id）。
 */
export interface DataSource extends Omit<ApiDefinition, 'id'> {
  id: string; // 即 apiId（页面按此引用）
  /** 唯一编码（如 user_list） */
  code: string;
  /** 归属模块（与模块多对多） */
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

// ============ 组件管理（组合组件，模块级资产）============
export type ComponentStatus = 'draft' | 'published' | 'offline' | 'deprecated'; // deprecated 为终态
/** 可见性：平台内置 / 团队共享 / 模块私有 */
export type ComponentVisibility = 'platform' | 'shared' | 'module';

/** 组合组件内容：一棵可自包含渲染的子树（拖入页面时整体快照，ID 重映射） */
export interface ComponentAssetContent {
  elements: ComItemType[];
  elementsMap: Record<string, ComponentEntryType>;
}

/** 组合组件（组件资产）：editor 选中子树→存为组合组件；admin 管理元数据/状态机 */
export interface ComponentAsset {
  id: string;
  code: string;
  name: string;
  moduleId: string;
  description?: string;
  status: ComponentStatus;
  visibility: ComponentVisibility;
  /** 版本号，publish 时 +1 */
  version: number;
  /** 列表接口默认不含（includeContent=1 或详情返回） */
  content?: ComponentAssetContent;
  author: string;
  createdAt: string;
  updatedAt: string;
}

export interface ComponentListResult {
  list: ComponentAsset[];
  total: number;
}

/** 模块变量值类型（与页面变量 PageVariable.type 对齐，保证编辑器导入零映射） */
export type ModuleVariableType = 'string' | 'number' | 'boolean' | 'object';

/** 模块级变量（注册中心：跨页面复用，编辑器导入后快照为页面变量，code 即 varKey 供 {{ vars.code }} 引用） */
export interface ModuleVariable {
  id: string;
  /** varKey：表达式/绑定引用 {{ vars.code }}，导入时映射为页面变量 name */
  code: string;
  name: string;
  /** 归属模块（与模块多对多，至少一个） */
  moduleIds: string[];
  valueType: ModuleVariableType;
  /** 默认值（静态值） */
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

// ============ 组件配置管理（运行时规则，DB 管理）============
/** 组件来源：系统组件（代码定义）/ 自定义组件（DB 或远程） */
export type ComponentConfigSource = 'system' | 'custom';

/**
 * 组件运行时配置（入库管理）。
 * 代码 Schema 定义组件能力，此配置定义组件使用规则。
 */
export interface ComponentConfigItem {
  id: string;
  /** 组件类型标识，如 SearchForm、Card */
  type: string;
  /** 来源：system=代码中已有的系统组件；custom=自定义组件 */
  source: ComponentConfigSource;
  /** 显示名称（覆盖 Schema 中的 name） */
  name?: string;
  /** 所属分组（Scene / Form / Charts ...） */
  groupName?: string;
  /** 分组内排序 */
  sort: number;
  /**
   * 是否禁用（不出现在组件仓库）。
   * 后端是 integer 0/1，在 `api/componentConfig.ts` 入口转成布尔 —— 必须转：
   * ElSwitch 拿到非布尔 modelValue 会在挂载时自己 emit 一次 change（见 `api/menu.ts` 的注释）。
   */
  disabled: boolean;
  /**
   * 允许拖入的子组件类型（**扁平列表**，后端 `PgComponentConfig.childTypes` 是 `string[]`）。
   * null / 空数组 = 不限制；非空 = 只有列表里的类型能拖进该组件。
   * 后端没有"按插槽限制"这一维，所以不要在这里还原成 `{ 插槽: [...] }`。
   */
  childTypes: string[] | null;
  /** 自定义组件远程 Schema URL */
  remoteUrl?: string;
  /** 自定义组件远程 CSS URL */
  remoteCssUrl?: string;
  /** 系统组件的局部覆盖（config.props 级别） */
  override?: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}

export interface ComponentConfigListResult {
  list: ComponentConfigItem[];
  total: number;
}
