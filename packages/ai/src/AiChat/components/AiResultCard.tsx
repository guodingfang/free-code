import { computed, defineComponent, PropType, ref } from 'vue';
import { ElButton } from 'element-plus';
import { css } from '@emotion/css';
import type { AiChatMessage } from '../../types';
import { aiTokens } from '../styles';
import AiMarkdown, { toCodeFence } from './AiMarkdown';

const cardCss = css({
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
  width: '100%',
  boxSizing: 'border-box',
  padding: '12px 14px',
  borderRadius: 12,
  border: `1px solid ${aiTokens.border}`,
  background: aiTokens.subtle,
  fontSize: 12,
  lineHeight: '18px',
  color: aiTokens.textSecondary,
});

const diffCss = css({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: '6px 16px',
  fontWeight: 500,
});

const statItemCss = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
});

const statDotCss = css({
  width: 6,
  height: 6,
  borderRadius: '50%',
  background: 'currentColor',
});

const statCountCss = css({
  fontWeight: 600,
});

const addedCss = css({ color: aiTokens.success });
const modifiedCss = css({ color: aiTokens.primary });
const deletedCss = css({ color: aiTokens.danger });
/** 计数为 0 时颜色没有语义，退成次要文字，避免一片红绿 */
const idleStatCss = css({ color: aiTokens.textSecondary });

const typeListCss = css({
  display: 'flex',
  flexWrap: 'wrap',
  gap: '4px 12px',
  color: aiTokens.textSecondary,
});

const ignoredCss = css({
  color: aiTokens.textSecondary,
});

const errorItemCss = css({
  color: aiTokens.danger,
});

const warnItemCss = css({
  color: 'var(--el-color-warning-dark-2, #b88230)',
});

const appliedCss = css({
  color: aiTokens.success,
  fontWeight: 600,
});

const actionsCss = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 8,
  marginTop: 2,
  paddingTop: 8,
  borderTop: `1px solid ${aiTokens.border}`,
});

const actionsGroupCss = css({
  display: 'flex',
  alignItems: 'center',
  gap: 8,
});

/** 「查看结构」展开后的代码区：与摘要之间用分隔线断开，避免和校验信息糊在一起 */
const structureCss = css({
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
  paddingTop: 8,
  borderTop: `1px solid ${aiTokens.border}`,
});

const structureTabsCss = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: 2,
  alignSelf: 'flex-start',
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

/** 结构 JSON 一次性塞进 shiki 会明显拖慢渲染，超出后只展示前一段 */
const MAX_STRUCTURE_CHARS = 120_000;

function stringifySchema(schema?: Record<string, unknown>): string {
  if (!schema) return '';
  try {
    return JSON.stringify(schema, null, 2);
  } catch {
    return '';
  }
}

/** 助手消息下方的结果卡片：变更摘要 + 校验结果 + 结构预览 + 应用入口 */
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
      const current = validation.value;
      const errors = current?.errors || [];
      const warnings = current?.warnings || [];
      const byType = diff.value?.byType || [];
      const ignored = diff.value?.ignored || [];
      const stats = [
        { key: 'added', label: '新增', colorCss: addedCss, value: diff.value?.added ?? 0 },
        { key: 'modified', label: '修改', colorCss: modifiedCss, value: diff.value?.modified ?? 0 },
        { key: 'deleted', label: '删除', colorCss: deletedCss, value: diff.value?.deleted ?? 0 },
      ];
      const totalChanges = stats.reduce((sum, stat) => sum + stat.value, 0);
      const showActions = hasStructure.value || props.showApply || canRetry.value;

      return (
        <div class={cardCss}>
          {totalChanges ? (
            <div class={diffCss}>
              {stats.map((stat) => (
                <span key={stat.key} class={`${statItemCss} ${stat.value ? stat.colorCss : idleStatCss}`}>
                  <span class={statDotCss} />
                  {stat.label}
                  <span class={statCountCss}>{stat.value}</span>
                </span>
              ))}
            </div>
          ) : null}

          {byType.length ? (
            <div class={typeListCss}>
              {byType.map((entry) => (
                <span key={entry.type}>
                  {entry.name}
                  {entry.added ? ` +${entry.added}` : ''}
                  {entry.modified ? ` ~${entry.modified}` : ''}
                  {entry.deleted ? ` -${entry.deleted}` : ''}
                </span>
              ))}
            </div>
          ) : null}

          {ignored.length ? (
            <div class={ignoredCss}>
              未应用：
              {ignored.join('、')}
            </div>
          ) : null}

          {errors.map((issue, index) => (
            <div key={`e${index}`} class={errorItemCss}>
              {issue.message}
            </div>
          ))}

          {warnings.map((issue, index) => (
            <div key={`w${index}`} class={warnItemCss}>
              {issue.message}
            </div>
          ))}

          {(message.done?.result.warnings || []).map((warning, index) => (
            <div key={`r${index}`} class={warnItemCss}>
              {warning}
            </div>
          ))}

          {truncated.value ? <div class={warnItemCss}>结果可能不完整（模型输出被截断），已禁止一键应用。</div> : null}

          {message.applied ? <div class={appliedCss}>已应用到画布，请按 Ctrl+S 保存。</div> : null}
          {message.applyError ? <div class={errorItemCss}>{message.applyError}</div> : null}
          {message.error ? <div class={errorItemCss}>{message.error}</div> : null}

          {hasStructure.value && structureOpen.value ? (
            <div class={structureCss}>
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
              <AiMarkdown markdown={structureFence.value} codeMaxHeight="320px" enableCodeLineNumber />
              {structureOversize.value ? (
                <div class={warnItemCss}>结构较大，仅显示前 {MAX_STRUCTURE_CHARS} 个字符。</div>
              ) : null}
            </div>
          ) : null}

          {showActions ? (
            <div class={actionsCss}>
              <div class={actionsGroupCss}>
                {hasStructure.value ? (
                  <ElButton
                    link
                    type="primary"
                    size="small"
                    onClick={() => {
                      structureOpen.value = !structureOpen.value;
                    }}
                  >
                    {structureOpen.value ? '收起结构' : '查看结构'}
                  </ElButton>
                ) : null}
              </div>
              <div class={actionsGroupCss}>
                {canRetry.value ? (
                  <ElButton size="small" onClick={() => emit('retry')}>
                    重试
                  </ElButton>
                ) : null}
                {props.showApply ? (
                  <ElButton type="primary" size="small" disabled={!canApply.value} onClick={() => emit('apply')}>
                    {message.applied ? '已应用' : props.applyLabel}
                  </ElButton>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      );
    };
  },
});
