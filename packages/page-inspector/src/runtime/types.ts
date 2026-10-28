import type { Action, ApiDefinition, ApiState, RuntimeSelfCheckProbe } from '@free-code/types';
import type { IssueCounts, PageInspectorSnapshot, PageIssue } from '../analyze/types';

/**
 * 运行时自检的报告模型。
 *
 * 与静态体检（analyze）区分开：这里描述的是「刚刚真实跑了一遍」的结果，
 * 因此带环境、耗时、每个数据源的加载结果，问题也标了来源类别。
 * 所有类型都是普通数据，构建函数不依赖 Vue / Pinia / 网络。
 */

/** 问题来源：接口 / 渲染 / 绑定 / 变量 / 事件动作 / 引擎告警 / 超时 */
export type RuntimeSelfCheckIssueKind = 'api' | 'render' | 'binding' | 'variable' | 'event' | 'warning' | 'timeout';

/** 自检问题：复用静态体检的展示模型，额外带上来源与关联资产 key */
export interface RuntimeSelfCheckIssue extends PageIssue {
  category: 'runtime';
  kind: RuntimeSelfCheckIssueKind;
  /** 关联的接口 id / 变量名（便于在详情里对照） */
  assetKey?: string;
}

/** 单个数据源的加载结果（含成功的，供页签里的结果表展示） */
export interface RuntimeSelfCheckRequestOutcome {
  apiId: string;
  name: string;
  status: 'ok' | 'failed' | 'pending' | 'skipped';
  message?: string;
  /** 毫秒 */
  durationMs?: number;
  /** 数据形状摘要，如「数组 · 12 条」/「空」 */
  dataShape: string;
  /** 由自动加载触发，还是由事件动作触发 */
  trigger: 'autoLoad' | 'event';
  /** 挂载型自动加载的目标组件 */
  mountedElementId?: string;
}

/** 一次自检的运行环境与统计 */
export interface RuntimeSelfCheckEnvironment {
  /** 当前生效环境（dev / stg / prd） */
  env: string;
  pageName: string;
  startedAt: number;
  durationMs: number;
  /** 是否在超时上限内自然结束 */
  timedOut: boolean;
  /** 预检时统计的「会发真实请求」的数据源数量 */
  realRequestCount: number;
  /** 自检期间实际发生的加载次数（可能因事件重复触发） */
  requestedCount: number;
  /** 实际演练的事件数量 */
  eventCount: number;
  /** 因为「不触发写请求」而被跳过的事件动作数量 */
  skippedWriteCount: number;
}

export interface RuntimeSelfCheckReport {
  environment: RuntimeSelfCheckEnvironment;
  issues: RuntimeSelfCheckIssue[];
  issueCounts: IssueCounts;
  requests: RuntimeSelfCheckRequestOutcome[];
  timedOut: boolean;
}

/** 发起自检前的统计（确认弹框与页签顶部说明共用） */
export interface RuntimeSelfCheckPreflight {
  env: string;
  /** autoLoad 数据源总数 */
  autoLoadCount: number;
  /** 其中会真实请求的数量（sourceType=api 且未开 Mock） */
  realRequestCount: number;
  /** 其中使用 Mock 数据、不发请求的数量 */
  mockCount: number;
  /** 表达式数据源（本地求值，不发请求） */
  expressionCount: number;
  /** 静态数据源 */
  staticCount: number;
  /** 挂载型自动加载数量（等组件挂载后才请求） */
  mountedCount: number;
  autoLoadNames: string[];
  /** 挂载组件已被删除、本次会跳过的数据源 */
  skippedNames: string[];
  /** 声明了动作的事件数量（元素 × 事件） */
  eventCount: number;
  /** 其中会打到非 GET 数据源的写请求动作数量 */
  writeActionCount: number;
  /** 事件清单，如「查询按钮 · 点击事件」 */
  eventNames: string[];
}

/** 一条待演练的事件（元素 + 声明的事件，动作在编排层执行） */
export interface RuntimeSelfCheckEventTarget {
  elementId: string;
  elementName?: string;
  elementType?: string;
  eventName: string;
  nickName?: string;
  actions: Action[];
}

/** 一次自检的口径（运行页签的开关 → 编排层的执行参数） */
export interface RuntimeSelfCheckRunOptions {
  /** 是否演练页面上声明的事件动作；关闭时只看自动加载链路 */
  includeEvents: boolean;
  /** 是否允许事件动作发写请求（非 GET）；默认关闭，避免自检改动真实数据 */
  includeWriteRequests: boolean;
}

/** 自检窗口内采集到的一条运行时错误（由编辑器侧注入，纯数据） */
export interface RuntimeSelfCheckCollectedError {
  message: string;
  stack?: string;
  source: 'vue' | 'window' | 'unhandledrejection' | 'console';
  elementId?: string;
  elementName?: string;
  elementType?: string;
  componentName?: string;
  timestamp: number;
}

/** 构建报告的输入：全部是快照，便于脱离编辑器单独验证 */
export interface BuildRuntimeSelfCheckReportInput {
  page: PageInspectorSnapshot;
  definitions: Record<string, ApiDefinition>;
  states: Record<string, ApiState>;
  /** 自检结束时的变量运行时值（用于判断「变量没有值」） */
  variableValues: Record<string, unknown>;
  probe: RuntimeSelfCheckProbe;
  collectedErrors: RuntimeSelfCheckCollectedError[];
  environment: RuntimeSelfCheckEnvironment;
}
