import type { ApiContract, ContractField, ContractParam } from '@free-code/types';
import type { ComputedRef, Ref } from 'vue';

export interface ContractDraftApi {
  fields: Ref<ContractField[]>;
  params: Ref<ContractParam[]>;
  /** 请求体根字段（requestBody；object→properties 为顶层字段；array→items.properties） */
  body: Ref<ContractField | null>;
  bodyIsArray: Ref<boolean>;
  isArray: Ref<boolean>;
  pagination: Ref<{ listField?: string; totalField?: string } | undefined>;
  /** 展开状态：字段路径 key（如 `0/1`） */
  expanded: Ref<Set<string>>;
  hasContent: ComputedRef<boolean>;
  commit: () => void;
  toggle: (key: string) => void;
  toggleType: (field: ContractField, type: ContractField['type']) => void;
  setMeta: (field: ContractField, patch: Partial<ContractField>) => void;
  removeField: (list: ContractField[], index: number) => Promise<void>;
  moveField: (list: ContractField[], index: number, direction: -1 | 1) => void;
  addChild: (list: ContractField[], field?: ContractField) => void;
  moveParam: (index: number, direction: -1 | 1) => void;
  addParam: () => void;
  removeParam: (index: number) => Promise<void>;
  addBodyField: () => void;
  toggleBodyArray: (value: boolean | string | number) => void;
  bodyList: () => ContractField[];
}

export interface ContractDraftOptions {
  modelValue: () => ApiContract | null;
  readonly: () => boolean;
}
