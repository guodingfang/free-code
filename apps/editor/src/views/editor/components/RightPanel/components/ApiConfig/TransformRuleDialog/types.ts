import type { ComputedRef, Ref } from 'vue';
import type { FormSchemaItem } from '@free-code/ui/Form';

/** 字段投影映射行（目标字段 ← 源字段） */
export interface MappingRow {
  target: string;
  source: string;
}

export type TransformType = 'rename' | 'setValue' | 'mapTo' | 'toDict';

/** 弹窗表单的完整字段状态（含字段投影映射行） */
export interface FormState {
  type: TransformType;
  path: string;
  from: string;
  to: string;
  field: string;
  value: string;
  keyField: string;
  valueField: string;
  mapping: MappingRow[];
}

/** 规则表单的草稿、预设与字段映射多选（弹框与子组件共用） */
export interface TransformFormApi {
  form: FormState;
  title: ComputedRef<string>;
  preset: Ref<string>;
  schema: ComputedRef<FormSchemaItem[]>;
  formRef: Ref<{ validate: () => Promise<any> } | undefined>;

  // —— 字段映射多选 ——
  multiMode: Ref<boolean>;
  isChecked: (index: number) => boolean;
  isAllChecked: () => boolean;
  selectedCount: () => number;
  toggleAll: (value: boolean) => void;
  toggleMulti: () => void;
  cancelMulti: () => void;
  toggleCheck: (index: number) => void;
  removeSelectedMapping: () => Promise<void>;
  addMapping: () => void;

  // —— 预设与提交 ——
  applyPreset: (value: string) => void;
  handleClose: () => void;
  handleSave: () => Promise<void>;
}
