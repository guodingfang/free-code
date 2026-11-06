import { computed, defineComponent, PropType, ref, watch } from 'vue';
import { css } from '@emotion/css';
import { Button } from '@free-code/ui';
import type { PagePlan, PagePlanSection, PagePlanVO } from '../../plan/types';
import type { AiChatPlanState, AiChatReplanPayload } from '../../types';
import { aiTokens } from '../styles';

/**
 * 规划卡片：用户先评审后端给出的实施规划，确认后才生成页面。
 * 只允许改 section 的标题与意图（整份 Plan 会原样回传，后端 `confirm` 是整份覆盖）。
 */

const cardCss = css({
  display: 'flex',
  flexDirection: 'column',
  gap: 12,
  width: '100%',
  boxSizing: 'border-box',
  padding: '14px 16px',
  borderRadius: 12,
  border: `1px solid ${aiTokens.borderStrong}`,
  background: aiTokens.surface,
  fontSize: 12,
  lineHeight: '18px',
  color: aiTokens.textPrimary,
});

const headerCss = css({
  display: 'flex',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: 8,
});

const titleCss = css({
  fontSize: 13,
  fontWeight: 600,
  color: aiTokens.textEmphasis,
});

const tagCss = css({
  padding: '1px 8px',
  borderRadius: 999,
  fontSize: 11,
  lineHeight: '16px',
  color: aiTokens.textSecondary,
  background: aiTokens.subtle,
});

const summaryCss = css({
  margin: 0,
  color: aiTokens.textPrimary,
  whiteSpace: 'pre-wrap',
  wordBreak: 'break-word',
});

const warningsCss = css({
  display: 'flex',
  flexDirection: 'column',
  gap: 4,
  margin: 0,
  padding: '8px 10px',
  borderRadius: 8,
  background: 'var(--el-color-warning-light-9, #fdf6ec)',
  color: 'var(--el-color-warning-dark-2, #b88230)',
});

const sectionsCss = css({
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
});

const sectionCss = css({
  display: 'flex',
  flexDirection: 'column',
  gap: 6,
  padding: '10px 12px',
  borderRadius: 10,
  border: `1px solid ${aiTokens.border}`,
  background: aiTokens.subtle,
});

const sectionHeaderCss = css({
  display: 'flex',
  alignItems: 'center',
  gap: 8,
});

const sectionIndexCss = css({
  flexShrink: 0,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 18,
  height: 18,
  borderRadius: 6,
  fontSize: 11,
  fontWeight: 600,
  color: aiTokens.primary,
  background: 'var(--el-color-primary-light-9, #ecf5ff)',
});

const titleInputCss = css({
  flex: 1,
  minWidth: 0,
  padding: '3px 6px',
  border: `1px solid transparent`,
  borderRadius: 6,
  background: 'transparent',
  color: aiTokens.textEmphasis,
  fontSize: 12,
  fontWeight: 600,
  fontFamily: 'inherit',
  outline: 'none',
  '&:hover': { borderColor: aiTokens.border },
  '&:focus': { borderColor: aiTokens.primary, background: aiTokens.surface },
  '&:disabled': { borderColor: 'transparent', cursor: 'default' },
});

const intentCss = css({
  margin: 0,
  color: aiTokens.textSecondary,
  whiteSpace: 'pre-wrap',
  wordBreak: 'break-word',
});

const intentInputCss = css({
  width: '100%',
  minHeight: 40,
  boxSizing: 'border-box',
  padding: '5px 7px',
  border: `1px solid ${aiTokens.border}`,
  borderRadius: 6,
  background: aiTokens.surface,
  color: aiTokens.textPrimary,
  fontSize: 12,
  lineHeight: '18px',
  fontFamily: 'inherit',
  resize: 'vertical',
  outline: 'none',
  '&:focus': { borderColor: aiTokens.primary },
});

const metaLineCss = css({
  display: 'flex',
  flexWrap: 'wrap',
  gap: '4px 10px',
  color: aiTokens.textSecondary,
});

const chipCss = css({
  padding: '0 6px',
  borderRadius: 5,
  fontSize: 11,
  lineHeight: '17px',
  color: aiTokens.textPrimary,
  border: `1px solid ${aiTokens.border}`,
  background: aiTokens.surface,
});

const listCss = css({
  display: 'flex',
  flexDirection: 'column',
  gap: 2,
  margin: 0,
  padding: 0,
  listStyle: 'none',
  color: aiTokens.textSecondary,
});

const riskTitleCss = css({
  fontWeight: 600,
  color: aiTokens.textEmphasis,
});

const questionCss = css({
  display: 'flex',
  flexDirection: 'column',
  gap: 4,
});

const questionTextCss = css({
  margin: 0,
  color: aiTokens.textSecondary,
  wordBreak: 'break-word',
});

const footerCss = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  flexWrap: 'wrap',
  gap: 8,
  paddingTop: 10,
  borderTop: `1px solid ${aiTokens.border}`,
});

const footerTextCss = css({
  color: aiTokens.textSecondary,
});

const rejectButtonCss = css({
  padding: '0 10px',
  height: 26,
  border: `1px solid ${aiTokens.border}`,
  borderRadius: 7,
  background: 'transparent',
  color: aiTokens.textSecondary,
  fontSize: 12,
  cursor: 'pointer',
  '&:hover': { color: aiTokens.textEmphasis, borderColor: aiTokens.borderStrong },
  '&:disabled': { cursor: 'not-allowed', opacity: 0.5 },
});

const removeButtonCss = css({
  flexShrink: 0,
  padding: 0,
  border: 'none',
  background: 'transparent',
  color: aiTokens.textSecondary,
  fontSize: 11,
  cursor: 'pointer',
  '&:hover': { color: aiTokens.danger },
});

const CONFIDENCE_LABEL = { high: '置信度高', medium: '置信度中', low: '置信度低' } as const;

interface SectionDraft {
  id: string;
  source: PagePlanSection;
  title: string;
  intent: string;
}

export default defineComponent({
  name: 'AiPlanCard',
  props: {
    plan: { type: Object as PropType<PagePlanVO>, required: true },
    state: { type: String as PropType<AiChatPlanState>, default: 'awaiting' },
    disabled: { type: Boolean, default: false },
    /** 宿主没提供再规划请求时不渲染入口，避免点了没反应 */
    replanEnabled: { type: Boolean, default: false },
  },
  emits: ['confirm', 'reject', 'replan'],
  setup(props, { emit }) {
    const summary = ref('');
    const sections = ref<SectionDraft[]>([]);
    const answers = ref<string[]>([]);
    const feedback = ref('');

    /** VO 顶层与 plan 是同一份规划；统一走 plan（确认时回传的那份），避免两处取到不同列表 */
    const sourcePlan = (): PagePlan => props.plan.plan || props.plan;

    const reset = () => {
      const source = sourcePlan();
      summary.value = source.summary || '';
      // 草稿只存 section 自身，不要每个草稿都挂整份 Plan
      sections.value = (source.sections || []).map((section) => ({
        id: section.id,
        source: section,
        title: section.title || '',
        intent: section.intent || '',
      }));
      answers.value = (source.openQuestions || []).map(() => '');
      feedback.value = '';
    };
    watch(() => props.plan, reset, { immediate: true });

    const editable = computed(() => props.state === 'awaiting' && !props.disabled);
    /** 后端 confirm 要求整份 Plan 至少有一个 section，空规划不能提交 */
    const canConfirm = computed(() => editable.value && sections.value.length > 0);
    const canReplan = computed(
      () =>
        editable.value &&
        props.replanEnabled &&
        (answers.value.some((answer) => answer.trim()) || Boolean(feedback.value.trim())),
    );
    const confidence = computed(() => (props.plan.confidence ? CONFIDENCE_LABEL[props.plan.confidence] : ''));
    const degraded = computed(() => props.plan.mode === 'hybrid' && props.plan.vectorUsed === false);
    const version = computed(() => props.plan.round || 1);

    const footerText = computed(() => {
      switch (props.state) {
        case 'replanning':
          return '正在根据补充信息重新规划…';
        case 'superseded':
          // 卡片上存的是被替代的旧版本，新版本号是它 +1
          return `已由第 ${version.value + 1} 版规划替代`;
        case 'generating':
          return '正在按规划生成页面…';
        case 'generated':
          return '已按该规划生成';
        case 'rejected':
          return '已放弃本次规划';
        default:
          return '确认后会按这份规划生成完整页面';
      }
    });

    const removeSection = (id: string) => {
      if (sections.value.length <= 1) return;
      sections.value = sections.value.filter((section) => section.id !== id);
    };

    const buildPlan = (): PagePlan => {
      const source = sourcePlan();
      return {
        ...source,
        summary: summary.value.trim() || undefined,
        sections: sections.value.map(({ source: section, title, intent }) => ({
          ...section,
          title: title.trim() || section.title,
          intent: intent.trim() || undefined,
        })),
      };
    };

    const replan = () => {
      if (!canReplan.value) return;
      const payload: AiChatReplanPayload = {
        planId: props.plan.planId,
        basePlan: buildPlan(),
        answers: answers.value.map((answer) => answer.trim()),
        feedback: feedback.value.trim(),
      };
      emit('replan', payload);
    };

    return () => {
      const source = sourcePlan();
      const warnings = props.plan.warnings || [];
      const risks = source.risks || [];
      const openQuestions = source.openQuestions || [];
      const citations = source.citations || [];

      return (
        <div class={cardCss}>
          <div class={headerCss}>
            <span class={titleCss}>实现规划</span>
            {version.value > 1 ? <span class={tagCss}>第 {version.value} 版</span> : null}
            {confidence.value ? <span class={tagCss}>{confidence.value}</span> : null}
            {props.plan.mode ? (
              <span class={tagCss}>{props.plan.mode === 'hybrid' ? '混合检索' : '关键词检索'}</span>
            ) : null}
            {props.plan.fallback ? <span class={tagCss}>知识检索降级</span> : null}
          </div>

          {summary.value ? (
            editable.value ? (
              <textarea
                class={intentInputCss}
                value={summary.value}
                placeholder="规划摘要"
                onInput={(event: Event) => {
                  summary.value = (event.target as HTMLTextAreaElement).value;
                }}
              />
            ) : (
              <p class={summaryCss}>{summary.value}</p>
            )
          ) : null}

          {warnings.length ? (
            <div class={warningsCss}>
              {warnings.map((warning, index) => (
                <span key={index}>{warning}</span>
              ))}
            </div>
          ) : null}

          {degraded.value ? <div class={warningsCss}>知识检索不可用，本次规划未使用语义召回。</div> : null}

          <div class={sectionsCss}>
            {sections.value.map((section, index) => (
              <div key={section.id} class={sectionCss}>
                <div class={sectionHeaderCss}>
                  <span class={sectionIndexCss}>{index + 1}</span>
                  <input
                    class={titleInputCss}
                    value={section.title}
                    disabled={!editable.value}
                    onInput={(event: Event) => {
                      section.title = (event.target as HTMLInputElement).value;
                    }}
                  />
                  {editable.value && sections.value.length > 1 ? (
                    <button type="button" class={removeButtonCss} onClick={() => removeSection(section.id)}>
                      移除
                    </button>
                  ) : null}
                </div>

                {editable.value ? (
                  <textarea
                    class={intentInputCss}
                    value={section.intent}
                    placeholder="这个区域要达成什么"
                    onInput={(event: Event) => {
                      section.intent = (event.target as HTMLTextAreaElement).value;
                    }}
                  />
                ) : section.intent ? (
                  <p class={intentCss}>{section.intent}</p>
                ) : null}

                {section.source.components?.length ? (
                  <div class={metaLineCss}>
                    {section.source.components.map((component, componentIndex) => (
                      <span key={`${component.type}-${componentIndex}`} class={chipCss}>
                        {component.name || component.type}
                      </span>
                    ))}
                  </div>
                ) : null}

                {section.source.dataBindings?.length ? (
                  <div class={metaLineCss}>
                    {section.source.dataBindings.map((binding, bindingIndex) => (
                      <span key={bindingIndex}>
                        数据源 {binding.dataSourceCode || '未指定'}
                        {binding.fields?.length ? ` · 字段 ${binding.fields.join('、')}` : ''}
                        {binding.dictTypes?.length ? ` · 字典 ${binding.dictTypes.join('、')}` : ''}
                        {binding.variableCodes?.length ? ` · 变量 ${binding.variableCodes.join('、')}` : ''}
                      </span>
                    ))}
                  </div>
                ) : null}

                {section.source.interactions?.length ? (
                  <ul class={listCss}>
                    {section.source.interactions.map((interaction, interactionIndex) => (
                      <li key={interactionIndex}>· {interaction}</li>
                    ))}
                  </ul>
                ) : null}

                {section.source.citations?.length ? (
                  <div class={metaLineCss}>引用切块：{section.source.citations.join('、')}</div>
                ) : null}
              </div>
            ))}
          </div>

          {risks.length ? (
            <ul class={listCss}>
              <li class={riskTitleCss}>风险</li>
              {risks.map((risk, index) => (
                <li key={index}>· {risk}</li>
              ))}
            </ul>
          ) : null}

          {openQuestions.length ? (
            <div class={listCss}>
              <div class={riskTitleCss}>{editable.value ? '待确认（填写后重新规划）' : '待确认'}</div>
              {openQuestions.map((question, index) => (
                <div key={index} class={questionCss}>
                  <p class={questionTextCss}>· {question}</p>
                  {editable.value ? (
                    <textarea
                      class={intentInputCss}
                      value={answers.value[index] || ''}
                      maxlength={2000}
                      placeholder="你的确认/选择…"
                      onInput={(event: Event) => {
                        answers.value[index] = (event.target as HTMLTextAreaElement).value;
                      }}
                    />
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}

          {editable.value ? (
            <div class={questionCss}>
              <div class={riskTitleCss}>其他补充</div>
              <textarea
                class={intentInputCss}
                value={feedback.value}
                maxlength={4000}
                placeholder="例如：图表改成按日聚合"
                onInput={(event: Event) => {
                  feedback.value = (event.target as HTMLTextAreaElement).value;
                }}
              />
            </div>
          ) : null}

          {citations.length ? (
            <ul class={listCss}>
              <li class={riskTitleCss}>引用来源</li>
              {citations.map((citation, index) => (
                <li key={`${citation.chunkId}-${index}`}>
                  · {citation.documentTitle || `切块 ${citation.chunkId}`}
                  {citation.reason ? `（${citation.reason}）` : ''}
                </li>
              ))}
            </ul>
          ) : null}

          <div class={footerCss}>
            <span class={footerTextCss}>{footerText.value}</span>
            {props.state === 'awaiting' ? (
              <div class={headerCss}>
                <button type="button" class={rejectButtonCss} disabled={!editable.value} onClick={() => emit('reject')}>
                  放弃
                </button>
                {props.replanEnabled ? (
                  <Button size="small" disabled={!canReplan.value} onClick={replan}>
                    补充后重新规划
                  </Button>
                ) : null}
                <Button
                  type="primary"
                  size="small"
                  disabled={!canConfirm.value}
                  onClick={() => emit('confirm', buildPlan())}
                >
                  确认并生成
                </Button>
              </div>
            ) : null}
          </div>
        </div>
      );
    };
  },
});
