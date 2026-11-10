import { computed, defineComponent, PropType, ref, watch } from 'vue';
import { css, keyframes } from '@emotion/css';
import {
  ArrowDown,
  ArrowUp,
  CircleCheck,
  CircleClose,
  Clock,
  Loading,
  RefreshRight,
  Warning,
} from '@element-plus/icons-vue';
import { Button } from '@free-code/ui';
import type { PagePlan, PagePlanSection, PagePlanVO } from '../../plan/types';
import type { AiChatPlanState, AiChatReplanPayload } from '../../types';
import { aiTokens } from '../styles';

/**
 * 规划卡片：先评审规划再生成；只允许改标题与意图，确认是整份覆盖；生成开始后收起。
 */

const spin = keyframes({ to: { transform: 'rotate(360deg)' } });

const cardCss = css({
  display: 'flex',
  flexDirection: 'column',
  width: '100%',
  boxSizing: 'border-box',
  borderRadius: 14,
  border: `1px solid ${aiTokens.borderStrong}`,
  background: aiTokens.surface,
  boxShadow: aiTokens.shadowSm,
  overflow: 'hidden',
  fontSize: 12,
  lineHeight: '18px',
  color: aiTokens.textPrimary,
});

const headerCss = css({
  display: 'flex',
  alignItems: 'flex-start',
  gap: 10,
  padding: '10px 14px',
  background: aiTokens.subtle,
  borderBottom: `1px solid ${aiTokens.border}`,
});

const stateIconCss = css({
  flexShrink: 0,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 22,
  height: 22,
  borderRadius: 7,
  border: `1px solid ${aiTokens.border}`,
  background: aiTokens.surface,
  color: aiTokens.primary,
  boxShadow: aiTokens.shadowSm,
  '& svg': { width: 13, height: 13 },
});
const stateIconSuccessCss = css({ color: aiTokens.success });
const stateIconMutedCss = css({ color: aiTokens.textSecondary });
const stateIconPrimaryCss = css({ color: aiTokens.primary });
const stateIconSpinCss = css({ animation: `${spin} 1s linear infinite` });

const headerMainCss = css({
  flex: 1,
  minWidth: 0,
  display: 'flex',
  flexDirection: 'column',
  gap: 3,
});

const titleLineCss = css({
  display: 'flex',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: 6,
});

const titleCss = css({
  fontSize: 13,
  fontWeight: 600,
  lineHeight: '18px',
  color: aiTokens.textEmphasis,
});

const tagCss = css({
  padding: '0 7px',
  borderRadius: 999,
  fontSize: 11,
  lineHeight: '17px',
  color: aiTokens.textSecondary,
  background: aiTokens.surface,
  border: `1px solid ${aiTokens.border}`,
});
const tagPrimaryCss = css({
  color: aiTokens.primary,
  background: 'var(--el-color-primary-light-9, #ecf5ff)',
  borderColor: 'transparent',
});
const tagWarnCss = css({
  color: 'var(--el-color-warning-dark-2, #b88230)',
  background: 'var(--el-color-warning-light-9, #fdf6ec)',
  borderColor: 'transparent',
});

const headerMetaCss = css({
  fontSize: 11,
  lineHeight: '16px',
  color: aiTokens.textSecondary,
});

const collapseButtonCss = css({
  flexShrink: 0,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 3,
  height: 24,
  padding: '0 8px',
  border: `1px solid ${aiTokens.border}`,
  borderRadius: 7,
  background: aiTokens.surface,
  color: aiTokens.textSecondary,
  fontSize: 11,
  cursor: 'pointer',
  whiteSpace: 'nowrap',
  transition: 'color 0.15s ease, border-color 0.15s ease',
  '&:hover': { color: aiTokens.textEmphasis, borderColor: aiTokens.borderStrong },
  '& svg': { width: 12, height: 12 },
  '&:focus-visible': { outline: `2px solid ${aiTokens.primary}`, outlineOffset: 1 },
});

const collapsedSummaryCss = css({
  padding: '8px 14px 10px',
  color: aiTokens.textSecondary,
  display: '-webkit-box',
  WebkitLineClamp: 2,
  WebkitBoxOrient: 'vertical',
  overflow: 'hidden',
  wordBreak: 'break-word',
});

const bodyCss = css({
  display: 'flex',
  flexDirection: 'column',
  gap: 12,
  padding: '12px 14px',
});

const fieldLabelCss = css({
  fontSize: 11,
  fontWeight: 600,
  lineHeight: '16px',
  letterSpacing: '0.02em',
  color: aiTokens.textSecondary,
});

const summaryCss = css({
  margin: 0,
  color: aiTokens.textPrimary,
  whiteSpace: 'pre-wrap',
  wordBreak: 'break-word',
});

const summaryInputCss = css({
  width: '100%',
  minHeight: 48,
  boxSizing: 'border-box',
  padding: '7px 9px',
  border: `1px solid ${aiTokens.border}`,
  borderRadius: 8,
  background: aiTokens.surface,
  color: aiTokens.textPrimary,
  fontSize: 12,
  lineHeight: '18px',
  fontFamily: 'inherit',
  resize: 'vertical',
  outline: 'none',
  transition: 'border-color 0.15s ease',
  '&:hover': { borderColor: aiTokens.borderStrong },
  '&:focus': { borderColor: aiTokens.primary },
});

const alertWarnCss = css({
  display: 'flex',
  gap: 8,
  padding: '8px 10px',
  borderRadius: 9,
  border: '1px solid color-mix(in srgb, var(--warning-color, #e6a23c) 30%, transparent)',
  background: 'var(--el-color-warning-light-9, #fdf6ec)',
  color: 'var(--el-color-warning-dark-2, #b88230)',
  fontSize: 12,
  lineHeight: '18px',
  '& > svg': { flexShrink: 0, width: 14, height: 14, marginTop: 2 },
});

const alertListCss = css({
  display: 'flex',
  flexDirection: 'column',
  gap: 3,
  minWidth: 0,
});

const sectionListCss = css({
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
});

const sectionCss = css({
  display: 'flex',
  flexDirection: 'column',
  gap: 7,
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
  width: 20,
  height: 20,
  borderRadius: 6,
  fontSize: 11,
  fontWeight: 600,
  color: aiTokens.primary,
  background: 'var(--el-color-primary-light-9, #ecf5ff)',
});

const titleInputCss = css({
  flex: 1,
  minWidth: 0,
  padding: '2px 6px',
  border: '1px solid transparent',
  borderRadius: 6,
  background: 'transparent',
  color: aiTokens.textEmphasis,
  fontSize: 12.5,
  fontWeight: 600,
  fontFamily: 'inherit',
  outline: 'none',
  transition: 'border-color 0.15s ease, background-color 0.15s ease',
  '&:hover': { borderColor: aiTokens.border },
  '&:focus': { borderColor: aiTokens.primary, background: aiTokens.surface },
  '&:disabled': { opacity: 1, cursor: 'default' },
});

const removeButtonCss = css({
  flexShrink: 0,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 22,
  height: 22,
  padding: 0,
  border: 'none',
  borderRadius: 6,
  background: 'transparent',
  color: aiTokens.textSecondary,
  cursor: 'pointer',
  transition: 'color 0.15s ease, background-color 0.15s ease',
  '& svg': { width: 13, height: 13 },
  '&:hover': {
    color: aiTokens.danger,
    background: 'color-mix(in srgb, var(--danger-color, #f56c6c) 12%, transparent)',
  },
});

const intentCss = css({
  margin: 0,
  color: aiTokens.textSecondary,
  whiteSpace: 'pre-wrap',
  wordBreak: 'break-word',
});

const intentInputCss = css({
  width: '100%',
  minHeight: 38,
  boxSizing: 'border-box',
  padding: '6px 8px',
  border: `1px solid ${aiTokens.border}`,
  borderRadius: 7,
  background: aiTokens.surface,
  color: aiTokens.textPrimary,
  fontSize: 12,
  lineHeight: '18px',
  fontFamily: 'inherit',
  resize: 'vertical',
  outline: 'none',
  transition: 'border-color 0.15s ease',
  '&:hover': { borderColor: aiTokens.borderStrong },
  '&:focus': { borderColor: aiTokens.primary },
});

const detailGroupCss = css({
  display: 'flex',
  flexDirection: 'column',
  gap: 3,
});

const metaLineCss = css({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'baseline',
  gap: '3px 8px',
  color: aiTokens.textSecondary,
});

const metaKeyCss = css({
  padding: '0 5px',
  borderRadius: 4,
  fontSize: 11,
  lineHeight: '17px',
  color: aiTokens.textPrimary,
  border: `1px solid ${aiTokens.border}`,
  background: aiTokens.surface,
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

const moreToggleCss = css({
  alignSelf: 'flex-start',
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
  height: 24,
  padding: '0 4px',
  border: 'none',
  borderRadius: 6,
  background: 'transparent',
  color: aiTokens.textSecondary,
  fontSize: 11.5,
  cursor: 'pointer',
  '& svg': { width: 12, height: 12 },
  '&:hover': { color: aiTokens.textEmphasis },
});

const moreBodyCss = css({
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
  paddingTop: 4,
});

const riskBlockCss = css({
  display: 'flex',
  flexDirection: 'column',
  gap: 3,
});

const questionPanelCss = css({
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
  padding: '10px 12px',
  borderRadius: 10,
  border: `1px solid ${aiTokens.border}`,
  borderLeft: `3px solid ${aiTokens.primary}`,
  background: aiTokens.subtle,
});

const questionHeaderCss = css({
  display: 'flex',
  alignItems: 'center',
  gap: 6,
});

const questionMarkCss = css({
  flexShrink: 0,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 16,
  height: 16,
  borderRadius: '50%',
  fontSize: 11,
  fontWeight: 600,
  color: aiTokens.primary,
  background: 'var(--el-color-primary-light-9, #ecf5ff)',
});

const questionHintCss = css({
  fontSize: 11,
  color: aiTokens.textSecondary,
});

const questionCss = css({
  display: 'flex',
  flexDirection: 'column',
  gap: 5,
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
  padding: '9px 14px',
  borderTop: `1px solid ${aiTokens.border}`,
  background: aiTokens.surface,
});
const footerCollapsedCss = css({ borderTop: 'none' });

const footerStatusCss = css({
  display: 'flex',
  alignItems: 'center',
  gap: 6,
  minWidth: 0,
  fontSize: 11.5,
  lineHeight: '18px',
  color: aiTokens.textSecondary,
});

const footerActionsCss = css({
  display: 'flex',
  alignItems: 'center',
  gap: 8,
});

const rejectButtonCss = css({
  height: 24,
  padding: '0 10px',
  border: `1px solid ${aiTokens.border}`,
  borderRadius: 7,
  background: 'transparent',
  color: aiTokens.textSecondary,
  fontSize: 12,
  cursor: 'pointer',
  transition: 'color 0.15s ease, border-color 0.15s ease',
  '&:hover': { color: aiTokens.textEmphasis, borderColor: aiTokens.borderStrong },
  '&:disabled': { cursor: 'not-allowed', opacity: 0.5 },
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
    const collapsed = ref(false);
    const moreOpen = ref(false);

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

    // 进入生成 / 已生成 / 已放弃后自动收起；生成失败退回 awaiting 时重新展开
    watch(
      () => props.state,
      (state) => {
        collapsed.value = state !== 'awaiting';
      },
      { immediate: true },
    );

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
    const componentCount = computed(() =>
      sections.value.reduce((total, section) => total + (section.source.components?.length || 0), 0),
    );
    const metaText = computed(() =>
      [`${sections.value.length} 个区域`, componentCount.value ? `${componentCount.value} 个组件` : '']
        .filter(Boolean)
        .join(' · '),
    );

    const stateIcon = computed(() => {
      switch (props.state) {
        case 'replanning':
        case 'generating':
          return { component: Loading, className: stateIconSpinCss, tone: stateIconPrimaryCss };
        case 'generated':
          return { component: CircleCheck, className: '', tone: stateIconSuccessCss };
        case 'rejected':
          return { component: CircleClose, className: '', tone: stateIconMutedCss };
        case 'superseded':
          return { component: RefreshRight, className: '', tone: stateIconMutedCss };
        default:
          return { component: Clock, className: '', tone: stateIconPrimaryCss };
      }
    });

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
      const extraCount = risks.length + citations.length;
      const StateIcon = stateIcon.value.component;

      return (
        <div class={cardCss}>
          <div class={headerCss}>
            <span class={`${stateIconCss} ${stateIcon.value.className} ${stateIcon.value.tone}`} aria-hidden="true">
              <StateIcon />
            </span>
            <div class={headerMainCss}>
              <div class={titleLineCss}>
                <span class={titleCss}>实现规划</span>
                {version.value > 1 ? <span class={`${tagCss} ${tagPrimaryCss}`}>第 {version.value} 版</span> : null}
                {confidence.value ? <span class={tagCss}>{confidence.value}</span> : null}
                {props.plan.mode ? (
                  <span class={tagCss}>{props.plan.mode === 'hybrid' ? '混合检索' : '关键词检索'}</span>
                ) : null}
                {props.plan.fallback ? <span class={`${tagCss} ${tagWarnCss}`}>知识检索降级</span> : null}
              </div>
              <div class={headerMetaCss}>{metaText.value}</div>
            </div>
            <button
              type="button"
              class={collapseButtonCss}
              aria-expanded={!collapsed.value}
              onClick={() => {
                collapsed.value = !collapsed.value;
              }}
            >
              {collapsed.value ? <ArrowDown /> : <ArrowUp />}
              {collapsed.value ? '展开' : '收起'}
            </button>
          </div>

          {collapsed.value ? (
            summary.value ? (
              <div class={collapsedSummaryCss}>{summary.value}</div>
            ) : null
          ) : (
            <div class={bodyCss}>
              {editable.value || summary.value ? (
                <div class={questionCss}>
                  <span class={fieldLabelCss}>规划摘要</span>
                  {editable.value ? (
                    <textarea
                      class={summaryInputCss}
                      value={summary.value}
                      placeholder="规划摘要"
                      onInput={(event: Event) => {
                        summary.value = (event.target as HTMLTextAreaElement).value;
                      }}
                    />
                  ) : (
                    <p class={summaryCss}>{summary.value}</p>
                  )}
                </div>
              ) : null}

              {warnings.length || degraded.value ? (
                <div class={alertWarnCss}>
                  <Warning />
                  <div class={alertListCss}>
                    {degraded.value ? <span>知识检索不可用，本次规划未使用语义召回。</span> : null}
                    {warnings.map((warning, index) => (
                      <span key={index}>{warning}</span>
                    ))}
                  </div>
                </div>
              ) : null}

              <div class={sectionListCss}>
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
                        <button
                          type="button"
                          class={removeButtonCss}
                          title="移除该区域"
                          aria-label="移除该区域"
                          onClick={() => removeSection(section.id)}
                        >
                          <CircleClose />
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
                      <div class={detailGroupCss}>
                        <span class={fieldLabelCss}>数据绑定</span>
                        {section.source.dataBindings.map((binding, bindingIndex) => (
                          <div key={bindingIndex} class={metaLineCss}>
                            {binding.apiId ? <span class={metaKeyCss}>接口 {binding.apiId}</span> : null}
                            {binding.dataSourceCode ? (
                              <span class={metaKeyCss}>数据源 {binding.dataSourceCode}</span>
                            ) : null}
                            {!binding.apiId && !binding.dataSourceCode ? (
                              <span class={`${tagCss} ${tagWarnCss}`}>未指定接口 / 数据源</span>
                            ) : null}
                            {binding.fields?.length ? <span>字段 {binding.fields.join('、')}</span> : null}
                            {binding.dictTypes?.length ? <span>字典 {binding.dictTypes.join('、')}</span> : null}
                            {binding.variableCodes?.length ? (
                              <span>变量 {binding.variableCodes.join('、')}</span>
                            ) : null}
                            {binding.metricCodes?.length ? <span>指标 {binding.metricCodes.join('、')}</span> : null}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div class={metaLineCss}>
                        <span class={`${tagCss} ${tagWarnCss}`}>缺少数据绑定</span>
                        <span>该区域没有声明接口 / 字典 / 变量</span>
                      </div>
                    )}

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

              {openQuestions.length ? (
                <div class={questionPanelCss}>
                  <div class={questionHeaderCss}>
                    <span class={questionMarkCss}>?</span>
                    <span class={fieldLabelCss}>待确认</span>
                    {editable.value ? <span class={questionHintCss}>填写后重新规划</span> : null}
                  </div>
                  {openQuestions.map((question, index) => (
                    <div key={index} class={questionCss}>
                      <p class={questionTextCss}>{question}</p>
                      {editable.value ? (
                        <textarea
                          class={intentInputCss}
                          value={answers.value[index] || ''}
                          maxlength={2000}
                          placeholder="你的确认 / 选择…"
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
                  <span class={fieldLabelCss}>其他补充</span>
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

              {extraCount ? (
                <div>
                  <button
                    type="button"
                    class={moreToggleCss}
                    aria-expanded={moreOpen.value}
                    onClick={() => {
                      moreOpen.value = !moreOpen.value;
                    }}
                  >
                    {moreOpen.value ? <ArrowUp /> : <ArrowDown />}
                    风险与引用（{extraCount}）
                  </button>
                  {moreOpen.value ? (
                    <div class={moreBodyCss}>
                      {risks.length ? (
                        <div class={riskBlockCss}>
                          <span class={fieldLabelCss}>风险</span>
                          <ul class={listCss}>
                            {risks.map((risk, index) => (
                              <li key={index}>· {risk}</li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                      {citations.length ? (
                        <div class={riskBlockCss}>
                          <span class={fieldLabelCss}>引用来源</span>
                          <ul class={listCss}>
                            {citations.map((citation, index) => (
                              <li key={`${citation.chunkId}-${index}`}>
                                · {citation.documentTitle || `切块 ${citation.chunkId}`}
                                {citation.reason ? `（${citation.reason}）` : ''}
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          )}

          <div class={`${footerCss} ${collapsed.value ? footerCollapsedCss : ''}`}>
            <span class={footerStatusCss}>{footerText.value}</span>
            {props.state === 'awaiting' ? (
              <div class={footerActionsCss}>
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
