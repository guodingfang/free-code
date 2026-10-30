import { defineComponent, ref, type PropType } from 'vue';
import type { DataSource, ModuleItem } from '@free-code/types';
import { AiInlineAssistant } from '@free-code/ai/assistant';
import {
  buildModuleDataSourceContext,
  formatModuleDataSourcePreview,
  parseModuleDataSourceDraft,
  type ModuleDataSourceDraft,
} from '@free-code/ai/drafts';
import { API_DRAFT_SCENE } from '@free-code/ai/scenes';

const EXAMPLES = [
  'POST /device/page 分页查询设备，参数 page、pageSize、keyword',
  'GET /system/dict/list，返回 code / data / message 包络',
  '给设备列表生成 mock 数据，返回 list 和 total',
];

/** 数据源 AI 生成：一次生成一条数据源草稿，应用到表单后仍由用户选模块并确认保存 */
export default defineComponent({
  name: 'AiDataSourceAssistant',
  props: {
    modelValue: { type: Boolean, default: false },
    anchor: { type: Object as PropType<HTMLElement | null>, default: null },
    /** 当前列表里的数据源：用于编码去重，也让模型了解命名风格 */
    existing: { type: Array as PropType<DataSource[]>, default: () => [] },
    modules: { type: Array as PropType<ModuleItem[]>, default: () => [] },
  },
  emits: ['update:modelValue', 'apply'],
  setup(props, { emit }) {
    // 上一版草稿：追加需求时作为 currentDataSource 发给模型
    const lastDraft = ref<ModuleDataSourceDraft | null>(null);
    // 发起请求那一刻的已有编码：解析时的去重口径必须与请求里的清单一致
    const sentCodes = ref<string[]>([]);

    const buildContext = () => {
      sentCodes.value = props.existing.map((dataSource) => dataSource.code).filter(Boolean);
      return buildModuleDataSourceContext({
        existing: props.existing,
        modules: props.modules,
        current: lastDraft.value,
      });
    };

    const parse = (done: Parameters<typeof parseModuleDataSourceDraft>[0]) => {
      const result = parseModuleDataSourceDraft(done, sentCodes.value);
      const draft = result.value as ModuleDataSourceDraft | null;
      if (draft) lastDraft.value = draft;
      return result;
    };

    const apply = (value: unknown) => {
      if (!value || typeof value !== 'object') return;
      emit('apply', value as ModuleDataSourceDraft);
    };

    return () => (
      <AiInlineAssistant
        modelValue={props.modelValue}
        onUpdate:modelValue={(visible: boolean) => emit('update:modelValue', visible)}
        anchor={props.anchor}
        title="AI 生成数据源"
        description="粘贴接口文档或直接描述接口，AI 生成编码 / 地址 / 参数 / 响应映射；应用到表单后确认保存。"
        hint="只填写表单字段，不会直接创建数据源，也不写入真实密钥。"
        applyLabel="应用到表单"
        examples={EXAMPLES}
        promptPlaceholder="例如：POST /device/page 分页查询设备，参数 page、pageSize、keyword"
        width={560}
        sceneRule={API_DRAFT_SCENE}
        buildContext={buildContext}
        parse={parse}
        formatPreview={formatModuleDataSourcePreview}
        onApply={apply}
      />
    );
  },
});
