import { defineComponent, ref, type PropType } from 'vue';
import type { DictItem, ModuleItem } from '@free-code/types';
import { AiInlineAssistant } from '@free-code/ai/assistant';
import {
  buildModuleDictContext,
  formatModuleDictPreview,
  parseModuleDictDraft,
  type ModuleDictDraft,
} from '@free-code/ai/drafts';
import { DICT_SCENE } from '@free-code/ai/scenes';

const EXAMPLES = [
  '设备状态字典：在线、离线、故障',
  '订单状态：待付款、已付款、已发货、已完成、已取消',
  '优先级字典：低、中、高、紧急',
];

/** 数据字典 AI 生成：一次生成一个字典草稿，应用到表单后仍由用户选模块并确认保存 */
export default defineComponent({
  name: 'AiModuleDictAssistant',
  props: {
    modelValue: { type: Boolean, default: false },
    anchor: { type: Object as PropType<HTMLElement | null>, default: null },
    /** 当前列表里的字典：用于类型去重，也让模型了解命名风格 */
    existing: { type: Array as PropType<DictItem[]>, default: () => [] },
    modules: { type: Array as PropType<ModuleItem[]>, default: () => [] },
  },
  emits: ['update:modelValue', 'apply'],
  setup(props, { emit }) {
    // 上一版草稿：追加需求时作为 currentDict 发给模型
    const lastDraft = ref<ModuleDictDraft | null>(null);
    // 发起请求那一刻的已有字典类型：解析时的去重口径必须与请求里的清单一致
    const sentTypes = ref<string[]>([]);

    const buildContext = () => {
      sentTypes.value = props.existing.map((dict) => dict.dictType).filter(Boolean);
      return buildModuleDictContext({
        existing: props.existing.map((dict) => ({
          dictType: dict.dictType,
          dictTypeName: dict.dictTypeName,
          remark: dict.remark,
          itemCount: dict.items?.length ?? 0,
        })),
        modules: props.modules,
        current: lastDraft.value,
      });
    };

    const parse = (done: Parameters<typeof parseModuleDictDraft>[0]) => {
      const result = parseModuleDictDraft(done, sentTypes.value);
      const draft = result.value as ModuleDictDraft | null;
      if (draft) lastDraft.value = draft;
      return result;
    };

    const apply = (value: unknown) => {
      if (!value || typeof value !== 'object') return;
      emit('apply', value as ModuleDictDraft);
    };

    return () => (
      <AiInlineAssistant
        modelValue={props.modelValue}
        onUpdate:modelValue={(visible: boolean) => emit('update:modelValue', visible)}
        anchor={props.anchor}
        title="AI 生成字典"
        description="描述枚举含义，AI 生成字典类型 / 名称 / 条目；应用到表单后选择归属模块并确认保存。"
        hint="条目顺序按业务排列，应用到表单后仍可调整。"
        applyLabel="应用到表单"
        examples={EXAMPLES}
        promptPlaceholder="例如：设备状态字典：在线、离线、故障"
        width={520}
        sceneRule={DICT_SCENE}
        buildContext={buildContext}
        parse={parse}
        formatPreview={formatModuleDictPreview}
        onApply={apply}
      />
    );
  },
});
