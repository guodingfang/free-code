import { defineComponent, ref, type PropType } from 'vue';
import type { ModuleItem, ModuleVariable } from '@free-code/types';
import { AiInlineAssistant } from '@free-code/ai/assistant';
import {
  buildModuleVariableContext,
  formatModuleVariablePreview,
  parseModuleVariableDraft,
  type ModuleVariableDraft,
} from '@free-code/ai/drafts';
import { VARIABLE_SCENE } from '@free-code/ai/scenes';

const EXAMPLES = [
  '加一个站点名称变量，默认「设备管理平台」',
  '加一个分页大小变量，数字类型，默认 20',
  '加一个主题配置变量，对象类型，默认 {"theme":"green"}',
];

/** 模块变量 AI 生成：一次生成一条变量草稿，应用到表单后仍由用户选模块并确认保存 */
export default defineComponent({
  name: 'AiModuleVariableAssistant',
  props: {
    modelValue: { type: Boolean, default: false },
    anchor: { type: Object as PropType<HTMLElement | null>, default: null },
    /** 当前列表里的变量：用于去重，也让模型了解命名风格 */
    existing: { type: Array as PropType<ModuleVariable[]>, default: () => [] },
    modules: { type: Array as PropType<ModuleItem[]>, default: () => [] },
  },
  emits: ['update:modelValue', 'apply'],
  setup(props, { emit }) {
    // 上一版草稿：追加需求时作为 currentVariable 发给模型
    const lastDraft = ref<ModuleVariableDraft | null>(null);
    // 发起请求那一刻的已有编码：解析时的去重口径必须与请求里的清单一致
    const sentCodes = ref<string[]>([]);

    const buildContext = () => {
      sentCodes.value = props.existing.map((variable) => variable.code).filter(Boolean);
      return buildModuleVariableContext({
        existing: props.existing,
        modules: props.modules,
        current: lastDraft.value,
      });
    };

    const parse = (done: Parameters<typeof parseModuleVariableDraft>[0]) => {
      const result = parseModuleVariableDraft(done, sentCodes.value);
      const draft = result.value as ModuleVariableDraft | null;
      if (draft) lastDraft.value = draft;
      return result;
    };

    const apply = (value: unknown) => {
      if (!value || typeof value !== 'object') return;
      emit('apply', value as ModuleVariableDraft);
    };

    return () => (
      <AiInlineAssistant
        modelValue={props.modelValue}
        onUpdate:modelValue={(visible: boolean) => emit('update:modelValue', visible)}
        anchor={props.anchor}
        title="AI 生成模块变量"
        description="描述需要的变量，AI 生成编码 / 名称 / 类型 / 默认值；应用到表单后选择归属模块并确认保存。"
        hint="归属模块由你在表单里选择，AI 不参与。"
        applyLabel="应用到表单"
        examples={EXAMPLES}
        promptPlaceholder="例如：加一个分页大小变量，数字类型，默认 20"
        width={520}
        sceneRule={VARIABLE_SCENE}
        buildContext={buildContext}
        parse={parse}
        formatPreview={formatModuleVariablePreview}
        onApply={apply}
      />
    );
  },
});
