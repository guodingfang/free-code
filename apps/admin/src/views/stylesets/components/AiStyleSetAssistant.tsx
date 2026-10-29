import { defineComponent, ref, type PropType } from 'vue';
import { AiInlineAssistant, type AiGenerateTurn } from '@free-code/ai/assistant';
import { buildStyleSetContext, parseStyleSetDraft } from '@free-code/ai/drafts';
import type { StyleSetDraft } from '@free-code/ai/drafts';
import { STYLE_SCENE } from '@free-code/ai/scenes';
import AiStyleSetPreview from './AiStyleSetPreview';

const EXAMPLES = [
  '绿色能源风格，浅色为主，主色深绿，圆角小，整体克制',
  '偏科技的深色主题，青蓝色主色，圆角小，阴影弱一点',
  '电商促销感：暖色主色，圆角大，阴影明显',
];

/** 样式集 AI 生成：一次生成一套 token 草稿，应用到表单后仍由用户确认保存 */
export default defineComponent({
  name: 'AiStyleSetAssistant',
  props: {
    modelValue: { type: Boolean, default: false },
    anchor: { type: Object as PropType<HTMLElement | null>, default: null },
  },
  emits: ['update:modelValue', 'apply'],
  setup(props, { emit }) {
    // 上一版草稿：追加需求时作为 currentStyleSet 发给模型
    const lastDraft = ref<StyleSetDraft | null>(null);

    const buildContext = () => buildStyleSetContext(lastDraft.value);

    const parse = (done: Parameters<typeof parseStyleSetDraft>[0]) => {
      const result = parseStyleSetDraft(done);
      const draft = result.value as StyleSetDraft | null;
      if (draft) lastDraft.value = draft;
      return result;
    };

    const apply = (value: unknown) => {
      if (!value || typeof value !== 'object') return;
      emit('apply', value as StyleSetDraft);
    };

    return () => (
      <AiInlineAssistant
        modelValue={props.modelValue}
        onUpdate:modelValue={(visible: boolean) => emit('update:modelValue', visible)}
        anchor={props.anchor}
        title="AI 生成样式集"
        description="描述视觉风格，AI 生成一套设计 Token；应用到表单后确认保存，不会直接写入后端。"
        hint="只列出与默认值不同的 token。"
        applyLabel="应用到表单"
        examples={EXAMPLES}
        promptPlaceholder="例如：绿色能源风格，浅色为主，主色深绿，圆角小，整体克制"
        width={560}
        sceneRule={STYLE_SCENE}
        buildContext={buildContext}
        parse={parse}
        onApply={apply}
        v-slots={{
          result: ({ turn }: { turn: AiGenerateTurn }) =>
            turn.value && typeof turn.value === 'object' ? (
              <AiStyleSetPreview draft={turn.value as StyleSetDraft} />
            ) : null,
        }}
      />
    );
  },
});
