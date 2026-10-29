import type { ComputedRef, Ref } from 'vue';
import type { FormSchemaItem } from '@free-code/ui/Form';
import type { ContextCandidate } from '@free-code/ui/interceptor';
import type { ApiArgRow } from '@/components/ApiArgsEditor';
import type {
  AfterRequestRule,
  ApiContract,
  ApiDefinition,
  ApiSourceType,
  PageVariable,
  RequestInterceptors,
  VariableWriteRule,
} from '@free-code/types';

export type ApiPanelKey = 'basic' | 'request' | 'mock' | 'response' | 'interceptor' | 'contract' | 'content';

export interface ApiPanelSection {
  key: ApiPanelKey;
  label: string;
  description: string;
  icon: any;
  count?: number;
  /** 右侧状态文案（如 Mock 的「已启用」）；有值时优先于 count */
  suffix?: string;
}

export interface ApiForm {
  id: string;
  name: string;
  description: string;
  sourceType: ApiSourceType;
  autoLoad: boolean;
  /** 接口级请求参数（编辑器行草稿；保存时转成 definition.requestArgs） */
  requestArgs: ApiArgRow[];
  /** 自动加载挂载组件 id；'' = 页面加载（默认） */
  autoLoadElementId: string;
  url: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  params: string;
  body: string;
  /** 是否强制使用 mock 数据（开启后运行时不发真实请求） */
  useMock: boolean;
  /** mock 数据 JSON 文本草稿（保存时解析成 definition.mockData） */
  mockDataText: string;
  resultCode: string;
  resultCodeValue: string;
  resultData: string;
  resultMsg: string;
  /** 返回数据 → 页面变量的字段级映射（编辑器行草稿；保存时转成 definition.variableWrites） */
  variableWrites: VariableWriteRule[];
  data: string;
  expression: string;
  connection: string;
  sql: string;
}

/** 挂载组件树节点（ElTreeSelect 的 data） */
export interface MountTreeNode {
  value: string;
  label: string;
  children?: MountTreeNode[];
}

export interface ApiDialogProps {
  modelValue: boolean;
  data: ApiDefinition | null;
  readonly: boolean;
  editableContract: boolean;
  initialTab: string;
}

type FormValidateRef = Ref<{ validate: () => Promise<any> } | undefined>;

/** 弹框里所有面板共享的同一份状态与动作（面板通过单个 `api` prop 取用） */
export interface ApiDialogApi {
  // —— 表单与导航 ——
  form: ApiForm;
  isEdit: Ref<boolean>;
  readonly: boolean;
  title: ComputedRef<string>;
  sections: ComputedRef<ApiPanelSection[]>;
  activeSection: ComputedRef<ApiPanelSection>;
  activeTab: Ref<string>;
  setActiveTab: (key: string) => void;
  panelScrollRef: Ref<{ setScrollTop: (top: number) => void } | undefined>;
  viewOnly: ComputedRef<boolean>;
  isReference: ComputedRef<boolean>;
  isSnapshot: ComputedRef<boolean>;
  contractReadonly: ComputedRef<boolean>;
  handleClose: () => void;
  handleSave: () => Promise<void>;

  // —— 基础信息 ——
  commonSchema: ComputedRef<FormSchemaItem[]>;
  autoLoadElementTree: ComputedRef<MountTreeNode[]>;
  autoLoadElementMissing: ComputedRef<boolean>;
  currentAutoLoadElementId: ComputedRef<string>;

  // —— 入参 ——
  apiRequestSchema: ComputedRef<FormSchemaItem[]>;
  staticArgsSchema: ComputedRef<FormSchemaItem[]>;
  staticArgsOpen: Ref<boolean>;
  isBodyMethod: () => boolean;
  setRequestArgs: (rows: ApiArgRow[]) => void;

  // —— Mock 数据 ——
  /** mock JSON 的即时错误（空文本不算错；useMock 开启但为空也算错） */
  mockError: ComputedRef<string | null>;
  /** 运行时是否已有加载数据可供「从当前数据生成」 */
  mockLiveAvailable: ComputedRef<boolean>;
  /** 运行时已加载的数据（已解信封），供「从当前数据生成」与 AI 生成参考 */
  mockSample: ComputedRef<unknown>;
  /** 用运行时已加载的数据填充 mock JSON */
  fillMockFromLive: () => void;
  /** 格式化 mock JSON（非法时不动） */
  formatMock: () => void;
  /** 清空 mock JSON */
  clearMock: () => void;

  // —— 出参 ——
  apiResponseSchema: ComputedRef<FormSchemaItem[]>;
  variables: ComputedRef<PageVariable[]>;
  sourceOptions: ComputedRef<string[]>;
  setVariableWrites: (rules: VariableWriteRule[]) => void;

  // —— 拦截器 ——
  onionOpen: Ref<boolean>;
  moduleInterceptors: ComputedRef<RequestInterceptors | null>;
  pageInterceptors: ComputedRef<RequestInterceptors | null>;
  interfaceInterceptors: ComputedRef<RequestInterceptors | null>;
  overlayAfterDraft: Ref<AfterRequestRule[] | null>;
  overlayModel: ComputedRef<RequestInterceptors | null>;
  setOverlay: (value: RequestInterceptors | null) => void;
  setInterceptors: (value: RequestInterceptors | null) => void;
  moduleL1Hint: ComputedRef<string>;
  interceptorContextCandidates: ComputedRef<ContextCandidate[]>;

  // —— 契约 ——
  contractDraft: Ref<ApiContract | null>;
  /** 响应样例（result.data 解包后）：运行时数据 → mockData → 静态 data */
  responseSample: ComputedRef<unknown>;
  setContract: (value: ApiContract | null) => void;
  inferSample: () => void;
  inferConsumed: () => void;
  clearContract: () => Promise<void>;

  // —— 其它类型的数据内容 ——
  extraSchema: ComputedRef<FormSchemaItem[]>;

  // —— 分段校验 ref ——
  formRefCommon: FormValidateRef;
  formRefRequest: FormValidateRef;
  formRefResponse: FormValidateRef;
  formRefExtra: FormValidateRef;
}
