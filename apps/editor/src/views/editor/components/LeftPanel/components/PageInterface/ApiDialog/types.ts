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
  /** AI 草稿：data 为 null（新增）时预填；保存仍是新增 */
  draft: ApiDefinition | null;
}

type FormValidateRef = Ref<{ validate: () => Promise<any> } | undefined>;

/** 弹框里所有面板共享的同一份状态与动作（面板通过单个 `api` prop 取用） */
export interface ApiDialogApi {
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

  commonSchema: ComputedRef<FormSchemaItem[]>;
  autoLoadElementTree: ComputedRef<MountTreeNode[]>;
  autoLoadElementMissing: ComputedRef<boolean>;
  currentAutoLoadElementId: ComputedRef<string>;

  apiRequestSchema: ComputedRef<FormSchemaItem[]>;
  staticArgsSchema: ComputedRef<FormSchemaItem[]>;
  staticArgsOpen: Ref<boolean>;
  isBodyMethod: () => boolean;
  setRequestArgs: (rows: ApiArgRow[]) => void;

  /** 空文本不算错；useMock 开启但为空也算错 */
  mockError: ComputedRef<string | null>;
  mockLiveAvailable: ComputedRef<boolean>;
  /** 已解信封，供「从当前数据生成」与 AI 生成参考 */
  mockSample: ComputedRef<unknown>;
  fillMockFromLive: () => void;
  /** 非法时不动 */
  formatMock: () => void;
  clearMock: () => void;

  apiResponseSchema: ComputedRef<FormSchemaItem[]>;
  variables: ComputedRef<PageVariable[]>;
  sourceOptions: ComputedRef<string[]>;
  setVariableWrites: (rules: VariableWriteRule[]) => void;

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

  contractDraft: Ref<ApiContract | null>;
  /** 响应样例（result.data 解包后）：运行时数据 → mockData → 静态 data */
  responseSample: ComputedRef<unknown>;
  setContract: (value: ApiContract | null) => void;
  inferSample: () => void;
  inferConsumed: () => void;
  clearContract: () => Promise<void>;

  extraSchema: ComputedRef<FormSchemaItem[]>;

  formRefCommon: FormValidateRef;
  formRefRequest: FormValidateRef;
  formRefResponse: FormValidateRef;
  formRefExtra: FormValidateRef;
}
