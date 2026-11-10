import { computed, defineComponent, PropType, ref } from 'vue';
import { css } from '@emotion/css';
import { CircleCheck, CircleClose, InfoFilled, Warning } from '@element-plus/icons-vue';
import { Button } from '@free-code/ui';
import type { AiChatIssue, AiChatMessage } from '../../types';
import { aiTokens } from '../styles';
import AiMarkdown, { toCodeFence } from './AiMarkdown';

const warningText = 'var(--el-color-warning-dark-2, #b88230)';

/**
 * 生成结果卡片：状态 → 变更规模 → 明细 → 结构 → 动作。
 * 校验不通过时错误按 code 分组并置顶，应用按钮保持可见但禁用，用户能直接看到「为什么不能应用」。
 */

const cardCss = css({
  display: 'flex',
  flexDirection: 'column',
  width: '100%',
  boxSizing: 'border-box',
  borderRadius: 12,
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
  alignItems: 'center',
  gap: 10,
  padding: '9px 12px',
  background: aiTokens.subtle,
  borderBottom: `1px solid ${aiTokens.border}`,
});

const statusIconCss = css({
  flexShrink: 0,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 20,
  height: 20,
  borderRadius: 6,
  border: `1px solid ${aiTokens.border}`,
  background: aiTokens.surface,
  color: aiTokens.textSecondary,
  '& svg': { width: 12, height: 12 },
});
const statusIconSuccessCss = css({ color: aiTokens.success });
const statusIconDangerCss = css({ color: aiTokens.danger });
const statusIconWarnCss = css({ color: warningText });
const statusIconMutedCss = css({ color: aiTokens.textSecondary });

const headerMainCss = css({
  flex: 1,
  minWidth: 0,
  display: 'flex',
  flexDirection: 'column',
  gap: 1,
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
  border: '1px solid transparent',
});
const tagSuccessCss = css({
  color: aiTokens.success,
  background: 'color-mix(in srgb, var(--success-color, #67c23a) 14%, transparent)',
});
const tagDangerCss = css({
  color: aiTokens.danger,
  background: 'color-mix(in srgb, var(--danger-color, #f56c6c) 14%, transparent)',
});
const tagWarnCss = css({
  color: warningText,
  background: 'var(--el-color-warning-light-9, #fdf6ec)',
});

const headerMetaCss = css({
  fontSize: 11,
  lineHeight: '16px',
  color: aiTokens.textSecondary,
});

const headerActionCss = css({
  flexShrink: 0,
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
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
  '& svg': { width: 11, height: 11 },
});

const bodyCss = css({
  display: 'flex',
  flexDirection: 'column',
  gap: 10,
  padding: '10px 12px',
});

const statGridCss = css({
  display: 'grid',
  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
  gap: 8,
});

const statTileCss = css({
  display: 'flex',
  flexDirection: 'column',
  gap: 1,
  padding: '7px 10px',
  borderRadius: 9,
  border: `1px solid ${aiTokens.border}`,
  background: aiTokens.subtle,
});

const statValueCss = css({
  fontSize: 18,
  fontWeight: 600,
  lineHeight: '24px',
  fontVariantNumeric: 'tabular-nums',
  color: aiTokens.textEmphasis,
});
/** 计数为 0 时颜色没有语义，退成次要文字，避免一片红绿 */
const statValueIdleCss = css({ color: aiTokens.textSecondary });
const statAddedCss = css({ color: aiTokens.success });
const statModifiedCss = css({ color: aiTokens.primary });
const statDeletedCss = css({ color: aiTokens.danger });

const statLabelCss = css({
  fontSize: 11,
  lineHeight: '16px',
  color: aiTokens.textSecondary,
});

const chipListCss = css({
  display: 'flex',
  flexWrap: 'wrap',
  gap: 6,
});

const chipCss = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: 3,
  padding: '0 8px',
  borderRadius: 999,
  fontSize: 11,
  lineHeight: '19px',
  color: aiTokens.textSecondary,
  border: `1px solid ${aiTokens.border}`,
  background: aiTokens.surface,
});

const deltaAddCss = css({ color: aiTokens.success, fontWeight: 600 });
const deltaModifyCss = css({ color: aiTokens.primary, fontWeight: 600 });
const deltaDeleteCss = css({ color: aiTokens.danger, fontWeight: 600 });

const mutedLineCss = css({
  color: aiTokens.textSecondary,
});

const alertCss = css({
  display: 'flex',
  gap: 8,
  padding: '8px 10px',
  borderRadius: 9,
  fontSize: 12,
  lineHeight: '18px',
  '& > svg': { flexShrink: 0, width: 14, height: 14, marginTop: 2 },
});

const alertDangerCss = css({
  border: '1px solid color-mix(in srgb, var(--danger-color, #f56c6c) 30%, transparent)',
  background: 'color-mix(in srgb, var(--danger-color, #f56c6c) 8%, transparent)',
  color: aiTokens.danger,
});

const alertWarnCss = css({
  border: '1px solid color-mix(in srgb, var(--warning-color, #e6a23c) 30%, transparent)',
  background: 'var(--el-color-warning-light-9, #fdf6ec)',
  color: warningText,
});

const alertListCss = css({
  display: 'flex',
  flexDirection: 'column',
  gap: 4,
  minWidth: 0,
});

const alertTitleCss = css({
  fontWeight: 600,
});

const issueRowCss = css({
  display: 'flex',
  alignItems: 'baseline',
  gap: 6,
  flexWrap: 'wrap',
});

const issueCodeCss = css({
  flexShrink: 0,
  padding: '0 5px',
  borderRadius: 4,
  fontSize: 10,
  lineHeight: '15px',
  fontFamily: 'var(--font-family-mono, Consolas, Menlo, monospace)',
  color: aiTokens.textSecondary,
  background: aiTokens.surface,
  border: `1px solid ${aiTokens.border}`,
});

const issueHintCss = css({
  flexBasis: '100%',
  fontSize: 11,
  lineHeight: '16px',
  color: aiTokens.textSecondary,
});

const appliedCss = css({
  display: 'flex',
  alignItems: 'center',
  gap: 6,
  color: aiTokens.success,
  fontWeight: 600,
  '& svg': { width: 13, height: 13 },
});

const structureCss = css({
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
  paddingTop: 8,
  borderTop: `1px solid ${aiTokens.border}`,
});

const structureHeaderCss = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 8,
  flexWrap: 'wrap',
});

const structureTabsCss = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: 2,
  padding: 2,
  borderRadius: 8,
  border: `1px solid ${aiTokens.border}`,
  background: aiTokens.surface,
});

const structureTabCss = css({
  padding: '3px 10px',
  border: 'none',
  borderRadius: 6,
  background: 'transparent',
  color: aiTokens.textSecondary,
  fontSize: 12,
  lineHeight: '18px',
  cursor: 'pointer',
  transition: 'background-color 0.15s ease, color 0.15s ease',
});

const structureTabActiveCss = css({
  color: aiTokens.primary,
  background: 'var(--el-color-primary-light-9, #ecf5ff)',
  fontWeight: 600,
});

const structureLabelCss = css({
  color: aiTokens.textSecondary,
});

const structureMetaCss = css({
  fontSize: 11,
  color: aiTokens.textSecondary,
  fontVariantNumeric: 'tabular-nums',
});

const footerCss = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'flex-end',
  gap: 8,
  padding: '9px 12px',
  borderTop: `1px solid ${aiTokens.border}`,
});

/** 结构 JSON 一次性塞进 shiki 会明显拖慢渲染，超出后只展示前一段 */
const MAX_STRUCTURE_CHARS = 120_000;

const COVERAGE_LABEL: Record<string, string> = { high: '高', medium: '中', low: '低' };

/** 后端校验码 → 处理建议；未收录的 code 只展示 message */
const ISSUE_GUIDANCE: Record<string, string> = {
  NO_DATA_BINDING: '数据组件没有绑定接口或变量，先在页面接口 / 变量里补绑定',
  UNKNOWN_API: '接口引用不存在，检查页面接口里的 apiId',
  UNKNOWN_DICT: '字典引用不存在，检查页面字典',
  UNKNOWN_VARIABLE: '变量未定义，检查页面变量',
  MISSING_RESOURCE: '关联的数据源 / 字典 / 变量 / 指标不存在，需要先在资源管理里补齐',
  UNKNOWN_COMPONENT: '组件类型不在目录，建议换用已注册组件',
  UNKNOWN_PROP: '属性不在组件契约内，可能不会生效',
};

function stringifySchema(schema?: Record<string, unknown>): string {
  if (!schema) return '';
  try {
    return JSON.stringify(schema, null, 2);
  } catch {
    return '';
  }
}

/** apis 是 id → 定义的对象；dicts / variables 后端可能给数组也可能给对象，两种形状都兼容 */
function resourceCount(value: unknown): number {
  if (Array.isArray(value)) return value.length;
  if (value && typeof value === 'object') return Object.keys(value).length;
  return 0;
}

export default defineComponent({
  name: 'AiResultCard',
  props: {
    message: { type: Object as PropType<AiChatMessage>, required: true },
    applyLabel: { type: String, default: '应用到画布' },
    showApply: { type: Boolean, default: true },
    /** 默认展开结构代码（预览页用），对话里保持收起 */
    defaultStructureOpen: { type: Boolean, default: false },
  },
  emits: ['apply', 'retry'],
  setup(props, { emit }) {
    const validation = computed(() => props.message.validation);
    const diff = computed(() => validation.value?.diff);
    const truncated = computed(() => props.message.done?.truncated === true);
    const coverageLabel = computed(() => COVERAGE_LABEL[validation.value?.catalogCoverage || ''] || '');

    /** 后端校验按 code 分组：同一类问题（多个 MISSING_RESOURCE）集中展示，便于逐个补资源 */
    const errorGroups = computed(() => {
      const groups = new Map<string, AiChatIssue[]>();
      for (const issue of validation.value?.errors || []) {
        const list = groups.get(issue.code) || [];
        list.push(issue);
        groups.set(issue.code, list);
      }
      return [...groups.entries()].map(([code, issues]) => ({ code, issues }));
    });

    /**
     * 警告分两处：后端/本地校验 issues（带 code、elementId）与 done.result.warnings 纯文本。
     * 截断提示后端也会塞进 result.warnings，按文案去重，避免同一句展示两次。
     */
    const warningIssues = computed(() => validation.value?.warnings || []);
    const extraWarnings = computed(() => {
      const issueMessages = new Set(warningIssues.value.map((issue) => issue.message));
      const texts: string[] = [];
      for (const warning of props.message.done?.result.warnings || []) {
        if (warning === props.message.done?.truncatedMessage) continue;
        if (issueMessages.has(warning) || texts.includes(warning)) continue;
        texts.push(warning);
      }
      if (truncated.value) {
        const truncatedText =
          props.message.done?.truncatedMessage || '结果可能不完整（模型输出被截断），已禁止一键应用。';
        if (!texts.includes(truncatedText)) texts.push(truncatedText);
      }
      return texts;
    });

    /** 生成结果里实际带上的资源数量：apis / dicts / variables 三种形状都兼容 */
    const bindingSummary = computed(() => {
      const schema = props.message.schema || props.message.done?.result.schema;
      if (!schema) return '';
      const apis = resourceCount(schema.apis);
      const dicts = resourceCount(schema.dicts);
      const variables = resourceCount(schema.variables);
      if (!apis && !dicts && !variables) return '';
      return `已绑定 ${apis} 个接口 / ${dicts} 个字典 / ${variables} 个变量`;
    });

    const statusKind = computed<'ok' | 'invalid' | 'truncated' | 'error' | 'neutral'>(() => {
      if (props.message.error) return 'error';
      if (truncated.value) return 'truncated';
      if (validation.value && !validation.value.ok) return 'invalid';
      if (validation.value?.ok) return 'ok';
      return 'neutral';
    });

    const statusTitle = computed(
      () =>
        ({ ok: '变更摘要', invalid: '校验未通过', truncated: '结果不完整', error: '生成失败', neutral: '生成结果' })[
          statusKind.value
        ],
    );

    const statusTag = computed(() => {
      switch (statusKind.value) {
        case 'ok':
          return props.message.applied ? '已应用' : '结构校验通过';
        case 'invalid':
        case 'truncated':
          return '已禁止应用';
        case 'error':
          return '生成中断';
        default:
          return '';
      }
    });

    const statusIcon = computed(() => {
      switch (statusKind.value) {
        case 'ok':
          return { component: CircleCheck, className: statusIconSuccessCss };
        case 'invalid':
        case 'error':
          return { component: CircleClose, className: statusIconDangerCss };
        case 'truncated':
          return { component: Warning, className: statusIconWarnCss };
        default:
          return { component: InfoFilled, className: statusIconMutedCss };
      }
    });

    const statusTagClass = computed(() => {
      switch (statusKind.value) {
        case 'ok':
          return tagSuccessCss;
        case 'invalid':
        case 'error':
          return tagDangerCss;
        case 'truncated':
          return tagWarnCss;
        default:
          return '';
      }
    });

    const statsMeta = computed(() => {
      const stats = validation.value?.stats;
      if (!stats) return '';
      return [`共 ${stats.elements} 个组件`, stats.maxDepth ? `最深 ${stats.maxDepth} 层` : '']
        .filter(Boolean)
        .join(' · ');
    });

    const structureOpen = ref(props.defaultStructureOpen);
    const structureMode = ref<'raw' | 'applied'>('raw');

    const hasStructure = computed(() => Boolean(props.message.rawSchema || props.message.schema));
    /** 两个结构只在展开时才做字符串化，避免每条结果卡片都跑一遍大对象序列化 */
    const rawStructure = computed(() => stringifySchema(props.message.rawSchema));
    const appliedStructure = computed(() => stringifySchema(props.message.schema));
    const structureDiffers = computed(
      () =>
        Boolean(rawStructure.value) && Boolean(appliedStructure.value) && rawStructure.value !== appliedStructure.value,
    );
    const activeStructure = computed(() => {
      if (!structureDiffers.value) return appliedStructure.value || rawStructure.value;
      return structureMode.value === 'applied' ? appliedStructure.value || rawStructure.value : rawStructure.value;
    });
    const structureOversize = computed(() => activeStructure.value.length > MAX_STRUCTURE_CHARS);
    const structureFence = computed(() => toCodeFence(activeStructure.value.slice(0, MAX_STRUCTURE_CHARS), 'json'));
    const structureLines = computed(() => (activeStructure.value ? activeStructure.value.split('\n').length : 0));

    const canApply = computed(() => {
      const message = props.message;
      if (!props.showApply) return false;
      if (message.historical || message.applied) return false;
      if (!message.schema || !message.validation?.ok) return false;
      if (message.done?.truncated) return false;
      return true;
    });

    const canRetry = computed(() => Boolean(props.message.errorRetryable) && !props.message.historical);

    return () => {
      const message = props.message;
      const errors = validation.value?.errors || [];
      const byType = diff.value?.byType || [];
      const ignored = diff.value?.ignored || [];
      const stats = [
        { key: 'added', label: '新增', className: statAddedCss, value: diff.value?.added ?? 0 },
        { key: 'modified', label: '修改', className: statModifiedCss, value: diff.value?.modified ?? 0 },
        { key: 'deleted', label: '删除', className: statDeletedCss, value: diff.value?.deleted ?? 0 },
      ];
      const totalChanges = stats.reduce((sum, stat) => sum + stat.value, 0);
      const StatusIcon = statusIcon.value.component;
      const showFooter = canRetry.value || props.showApply;

      return (
        <div class={cardCss}>
          <div class={headerCss}>
            <span class={`${statusIconCss} ${statusIcon.value.className}`} aria-hidden="true">
              <StatusIcon />
            </span>
            <div class={headerMainCss}>
              <div class={titleLineCss}>
                <span class={titleCss}>{statusTitle.value}</span>
                {statusTag.value ? <span class={`${tagCss} ${statusTagClass.value}`}>{statusTag.value}</span> : null}
              </div>
              {statsMeta.value ? <div class={headerMetaCss}>{statsMeta.value}</div> : null}
            </div>
            {hasStructure.value ? (
              <button
                type="button"
                class={headerActionCss}
                aria-expanded={structureOpen.value}
                onClick={() => {
                  structureOpen.value = !structureOpen.value;
                }}
              >
                {structureOpen.value ? '收起结构' : '查看结构'}
              </button>
            ) : null}
          </div>

          <div class={bodyCss}>
            {totalChanges ? (
              <div class={statGridCss}>
                {stats.map((stat) => (
                  <div key={stat.key} class={statTileCss}>
                    <span class={`${statValueCss} ${stat.value ? stat.className : statValueIdleCss}`}>
                      {stat.value}
                    </span>
                    <span class={statLabelCss}>{stat.label}</span>
                  </div>
                ))}
              </div>
            ) : null}

            {byType.length ? (
              <div class={chipListCss}>
                {byType.map((entry) => (
                  <span key={entry.type} class={chipCss}>
                    {entry.name}
                    {entry.added ? <span class={deltaAddCss}>+{entry.added}</span> : null}
                    {entry.modified ? <span class={deltaModifyCss}>~{entry.modified}</span> : null}
                    {entry.deleted ? <span class={deltaDeleteCss}>-{entry.deleted}</span> : null}
                  </span>
                ))}
              </div>
            ) : null}

            {bindingSummary.value ? <div class={mutedLineCss}>{bindingSummary.value}</div> : null}

            {ignored.length ? <div class={mutedLineCss}>未应用：{ignored.join('、')}</div> : null}

            {errors.length ? (
              <div class={`${alertCss} ${alertDangerCss}`}>
                <CircleClose />
                <div class={alertListCss}>
                  <span class={alertTitleCss}>校验未通过，已禁止应用；请先处理下列问题或重新生成。</span>
                  {errorGroups.value.map((group) => (
                    <div key={group.code} class={alertListCss}>
                      {ISSUE_GUIDANCE[group.code] ? (
                        <span class={issueHintCss}>{ISSUE_GUIDANCE[group.code]}</span>
                      ) : null}
                      {group.issues.map((issue, index) => (
                        <div key={`e${index}`} class={issueRowCss}>
                          <code class={issueCodeCss}>{group.code}</code>
                          <span>{issue.message}</span>
                          {issue.elementId ? <code class={issueCodeCss}>{issue.elementId}</code> : null}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {warningIssues.value.length || extraWarnings.value.length ? (
              <div class={`${alertCss} ${alertWarnCss}`}>
                <Warning />
                <div class={alertListCss}>
                  {warningIssues.value.map((issue, index) => (
                    <div key={`wi${index}`} class={issueRowCss}>
                      <code class={issueCodeCss}>{issue.code}</code>
                      <span>{issue.message}</span>
                      {issue.elementId ? <code class={issueCodeCss}>{issue.elementId}</code> : null}
                      {ISSUE_GUIDANCE[issue.code] ? (
                        <span class={issueHintCss}>{ISSUE_GUIDANCE[issue.code]}</span>
                      ) : null}
                    </div>
                  ))}
                  {extraWarnings.value.map((text, index) => (
                    <span key={`w${index}`}>{text}</span>
                  ))}
                </div>
              </div>
            ) : null}

            {coverageLabel.value ? (
              <div class={mutedLineCss}>
                <code class={issueCodeCss}>catalogCoverage</code> 组件契约覆盖：{coverageLabel.value}
                （仅表示有契约的组件类型占比，不代表校验强度）
              </div>
            ) : null}

            {message.error ? (
              <div class={`${alertCss} ${alertDangerCss}`}>
                <CircleClose />
                <span>{message.error}</span>
              </div>
            ) : null}

            {message.applyError ? (
              <div class={`${alertCss} ${alertDangerCss}`}>
                <CircleClose />
                <span>{message.applyError}</span>
              </div>
            ) : null}

            {message.applied ? (
              <div class={appliedCss}>
                <CircleCheck />
                已应用到画布，请按 Ctrl+S 保存。
              </div>
            ) : null}

            {hasStructure.value && structureOpen.value ? (
              <div class={structureCss}>
                <div class={structureHeaderCss}>
                  {structureDiffers.value ? (
                    <div class={structureTabsCss}>
                      <button
                        type="button"
                        class={`${structureTabCss} ${structureMode.value === 'raw' ? structureTabActiveCss : ''}`}
                        onClick={() => {
                          structureMode.value = 'raw';
                        }}
                      >
                        返回结构
                      </button>
                      <button
                        type="button"
                        class={`${structureTabCss} ${structureMode.value === 'applied' ? structureTabActiveCss : ''}`}
                        onClick={() => {
                          structureMode.value = 'applied';
                        }}
                      >
                        应用结构
                      </button>
                    </div>
                  ) : (
                    <div class={structureLabelCss}>页面结构 JSON</div>
                  )}
                  <span class={structureMetaCss}>{structureLines.value.toLocaleString()} 行 · JSON</span>
                </div>
                <AiMarkdown markdown={structureFence.value} codeMaxHeight="320px" enableCodeLineNumber />
                {structureOversize.value ? (
                  <div class={mutedLineCss}>结构较大，仅显示前 {MAX_STRUCTURE_CHARS} 个字符。</div>
                ) : null}
              </div>
            ) : null}
          </div>

          {showFooter ? (
            <div class={footerCss}>
              {canRetry.value ? (
                <Button size="small" onClick={() => emit('retry')}>
                  重试
                </Button>
              ) : null}
              {props.showApply ? (
                <Button type="primary" size="small" disabled={!canApply.value} onClick={() => emit('apply')}>
                  {message.applied ? '已应用' : props.applyLabel}
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      );
    };
  },
});
