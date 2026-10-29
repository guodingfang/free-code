import { computed, defineComponent, ref, type PropType } from 'vue';
import { ElTooltip } from 'element-plus';
import { css, cx } from '@emotion/css';
import type { RequestInterceptors } from '@free-code/types';
import { Button } from '../General/Button';
import ConfigDialog from './ConfigDialog';
import { countAll } from './ruleMeta';
import type { ContextCandidate } from './contextCandidates';

const entryCss = css({
  display: 'flex',
  alignItems: 'center',
  gap: '10px',
  border: '1px solid var(--el-border-color-lighter)',
  borderRadius: '8px',
  padding: '5px 10px',
  background: 'var(--el-fill-color-blank)',
  minHeight: '34px',
});
const captionCss = css({ fontSize: '13px', fontWeight: 600, color: 'var(--el-text-color-regular)', flexShrink: 0 });
const growCss = css({ flex: '1', display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 });
const phaseBadge = (color: string, backgroundColor: string) =>
  css({
    flexShrink: 0,
    fontSize: '12px',
    lineHeight: '20px',
    borderRadius: '4px',
    padding: '0 8px',
    color,
    background: backgroundColor,
  });
const emptyCss = css({ fontSize: '12px', color: 'var(--el-text-color-placeholder)' });
const entryCompactCss = css({
  // 窄栏（编辑器左栏约 200px）用：去掉标题行，只留摘要 + 按钮，内边距和间距一并收紧
  padding: '6px 8px',
});
const compactBodyCss = css({ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0, width: '100%' });
const growCompactCss = css({ flexWrap: 'wrap', rowGap: '4px' });
const disabledBadgeCss = css({
  fontSize: '12px',
  lineHeight: '20px',
  borderRadius: '4px',
  padding: '0 8px',
  color: 'var(--el-text-color-secondary)',
  background: 'var(--el-fill-color)',
});

/**
 * InterceptorConfigEntry —— 某「一层」请求拦截器的一行入口（模块 / 页面 / 接口 共用）。
 *
 * 替代原先内嵌平铺的规则编辑器：只渲染一行摘要（前置 n · 后置 m / 已停用 / 未配置）+ 操作按钮，
 * 点击打开公共的 InterceptorConfigDialog 编辑；确定后 emit update:modelValue（提交边界仍在宿主）。
 * readonly 时按钮为「查看」（打开只读弹窗核对完整字段）。
 */
export default defineComponent({
  name: 'InterceptorConfigEntry',
  props: {
    modelValue: { type: Object as PropType<RequestInterceptors | null>, default: null },
    only: { type: String as PropType<'before' | 'after' | 'all'>, default: 'all' },
    readonly: { type: Boolean, default: false },
    caption: { type: String, default: '请求拦截器' },
    dialogTitle: { type: String, default: '' },
    /** 页面级表达式候选（vars / apis），透传给规则表单的「可用变量」面板 */
    contextCandidates: { type: Array as PropType<ContextCandidate[]>, default: () => [] },
    /**
     * 窄栏紧凑模式：不渲染 caption（由外层区块标题提供语境），摘要与按钮同一行、摘要可换行。
     * 按钮文案同步收短（配置 / 编辑），避免在 200px 宽的面板里把摘要挤没。
     */
    compact: { type: Boolean, default: false },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const dialogVisible = ref(false);

    const enabledBefore = computed(() => {
      if (props.only === 'after') return 0;
      return (props.modelValue?.before || []).filter((rule) => rule && rule.enabled !== false).length;
    });
    const enabledAfter = computed(() => {
      if (props.only === 'before') return 0;
      return (props.modelValue?.after || []).filter((rule) => rule && rule.enabled !== false).length;
    });
    const total = computed(() => countAll(props.modelValue, props.only));

    const showEmpty = computed(() => total.value === 0);
    const hasEnabledRules = computed(() => enabledBefore.value > 0 || enabledAfter.value > 0);
    const showBeforePhase = computed(() => props.only !== 'after');
    const showAfterPhase = computed(() => props.only !== 'before');
    const btnLabel = computed(() => {
      if (props.readonly) return total.value > 0 ? '查看' : '';
      if (props.compact) return total.value > 0 ? '编辑' : '配置';
      return total.value > 0 ? '编辑配置' : '配置拦截器';
    });

    const onSave = (value: RequestInterceptors | null) => emit('update:modelValue', value);

    /**
     * 某个阶段的摘要徽标：有启用规则用阶段色，0 条用中性灰。
     * 只要这层配过规则，0 条也照样显示（如「后置 0」），比整行只写「未配置」更明确。
     */
    const renderPhaseBadge = (label: string, count: number, color: string, backgroundColor: string) =>
      count > 0 ? (
        <ElTooltip content={`${count} 条启用的${label}规则`} placement="top">
          <span class={phaseBadge(color, backgroundColor)}>
            {label} {count}
          </span>
        </ElTooltip>
      ) : (
        <span class={disabledBadgeCss}>{label} 0</span>
      );

    const renderStatus = () => (
      <>
        {total.value > 0 && hasEnabledRules.value && (
          <>
            {showBeforePhase.value &&
              renderPhaseBadge(
                '前置',
                enabledBefore.value,
                'var(--warning-color)',
                'color-mix(in srgb, var(--warning-color) 14%, transparent)',
              )}
            {showAfterPhase.value &&
              renderPhaseBadge(
                '后置',
                enabledAfter.value,
                'var(--success-color)',
                'color-mix(in srgb, var(--success-color) 14%, transparent)',
              )}
          </>
        )}
        {total.value > 0 && !hasEnabledRules.value && (
          <span class={disabledBadgeCss}>共 {total.value} 条（已停用）</span>
        )}
        {showEmpty.value && (
          <span class={emptyCss}>
            {props.readonly ? '未配置' : props.compact ? '未配置' : '未配置，点击右侧按钮添加规则'}
          </span>
        )}
      </>
    );

    const renderButton = () =>
      btnLabel.value ? (
        <Button
          type={props.readonly ? undefined : 'primary'}
          text
          size="small"
          class={css({ flexShrink: 0 })}
          onClick={() => (dialogVisible.value = true)}
        >
          {btnLabel.value}
        </Button>
      ) : null;

    return () => (
      <>
        {props.compact ? (
          <div class={cx(entryCss, entryCompactCss)}>
            <div class={compactBodyCss}>
              <div class={cx(growCss, growCompactCss)}>{renderStatus()}</div>
              {renderButton()}
            </div>
          </div>
        ) : (
          <div class={entryCss}>
            <span class={captionCss}>{props.caption}</span>
            <div class={growCss}>{renderStatus()}</div>
            {renderButton()}
          </div>
        )}
        <ConfigDialog
          modelValue={dialogVisible.value}
          value={props.modelValue}
          only={props.only}
          readonly={props.readonly}
          title={props.dialogTitle || props.caption}
          contextCandidates={props.contextCandidates}
          onUpdate:modelValue={(visible: boolean) => (dialogVisible.value = visible)}
          onSave={onSave}
        />
      </>
    );
  },
});
