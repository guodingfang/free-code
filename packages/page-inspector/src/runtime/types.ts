import type { Action, ApiDefinition, ApiState, RuntimeSelfCheckProbe } from '@free-code/types';
import type { IssueCounts, PageInspectorSnapshot, PageIssue } from '../analyze/types';

/**
 * 运行时自检报告模型：描述「真实跑了一遍」的结果，与静态体检 analyze 区分；
 * 纯数据，不依赖 Vue / Pinia / 网络。
 */

export type RuntimeSelfCheckIssueKind = 'api' | 'render' | 'binding' | 'variable' | 'event' | 'warning' | 'timeout';

export interface RuntimeSelfCheckIssue extends PageIssue {
  category: 'runtime';
  kind: RuntimeSelfCheckIssueKind;
  assetKey?: string;
}

export interface RuntimeSelfCheckRequestOutcome {
  apiId: string;
  name: string;
  status: 'ok' | 'failed' | 'pending' | 'skipped';
  message?: string;
  durationMs?: number;
  /** 数据形状摘要，如「数组 · 12 条」/「空」 */
  dataShape: string;
  /** autoLoad = 页面级自动加载；binding = 组件 config.api 绑定（挂载即加载）；event = 事件动作触发 */
  trigger: 'autoLoad' | 'binding' | 'event';
  mountedElementId?: string;
}

export interface RuntimeSelfCheckEnvironment {
  env: string;
  pageName: string;
  startedAt: number;
  durationMs: number;
  /** 是否在超时上限内自然结束 */
  timedOut: boolean;
  /** 预检统计的「会发真实请求」数量 */
  realRequestCount: number;
  /** 自检期间实际加载次数（可能因事件重复触发） */
  requestedCount: number;
  /** 实际演练的事件数量 */
  eventCount: number;
  /** 因「不触发写请求」被跳过的事件动作数量 */
  skippedWriteCount: number;
}

export interface RuntimeSelfCheckReport {
  environment: RuntimeSelfCheckEnvironment;
  issues: RuntimeSelfCheckIssue[];
  issueCounts: IssueCounts;
  requests: RuntimeSelfCheckRequestOutcome[];
  timedOut: boolean;
}

export interface RuntimeSelfCheckPreflight {
  env: string;
  /** 页面级 autoLoad 数据源数量 */
  autoLoadCount: number;
  /** 组件 config.api 绑定的、非 autoLoad 的数据源数量（组件挂载即加载） */
  boundCount: number;
  /** 会真实请求的数量（sourceType=api 且未开 Mock；含 autoLoad 与组件绑定） */
  realRequestCount: number;
  mockCount: number;
  expressionCount: number;
  staticCount: number;
  mountedCount: number;
  autoLoadNames: string[];
  boundNames: string[];
  /** 挂载组件已被删除、本次会跳过的数据源 */
  skippedNames: string[];
  eventCount: number;
  /** 会打到非 GET 数据源的写请求动作数量 */
  writeActionCount: number;
  /** 事件清单，如「查询按钮 · 点击事件」 */
  eventNames: string[];
}

export interface RuntimeSelfCheckEventTarget {
  elementId: string;
  elementName?: string;
  elementType?: string;
  eventName: string;
  nickName?: string;
  actions: Action[];
}

export interface RuntimeSelfCheckRunOptions {
  /** 是否演练页面声明的事件动作；关闭时只看自动加载链路 */
  includeEvents: boolean;
  /** 是否允许写请求；默认关闭，避免自检改动真实数据 */
  includeWriteRequests: boolean;
}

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

export interface BuildRuntimeSelfCheckReportInput {
  page: PageInspectorSnapshot;
  definitions: Record<string, ApiDefinition>;
  states: Record<string, ApiState>;
  /** 自检结束时的变量值（用于判断「变量没有值」） */
  variableValues: Record<string, unknown>;
  probe: RuntimeSelfCheckProbe;
  collectedErrors: RuntimeSelfCheckCollectedError[];
  environment: RuntimeSelfCheckEnvironment;
}
