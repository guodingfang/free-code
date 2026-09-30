import { computed, defineComponent, ref, type PropType } from 'vue';
import { ElButton, ElTooltip } from 'element-plus';
import { css, cx } from '@emotion/css';
import type { RequestInterceptors } from '@free-code/types';
import ConfigDialog from './ConfigDialog';
import { countAll } from './ruleMeta';
import type { ContextCandidate } from './contextCandidates';

const entryCss = css({
  display: 'flex',
  alignItems: 'center',
  gap: '10px',
  border: '1px solid var(--el-border-color-lighter)',
  borderRadius: '6px',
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

    const summaryText = computed(() => {
      const segments: string[] = [];
      if (enabledBefore.value) segments.push(`前置 ${enabledBefore.value}`);
      if (enabledAfter.value) segments.push(`后置 ${enabledAfter.value}`);
      if (segments.length) return segments.join(' · ');
      return total.value > 0 ? `共 ${total.value} 条（已停用）` : '';
    });

    const showEmpty = computed(() => !summaryText.value && enabledBefore.value === 0 && enabledAfter.value === 0);
    const btnLabel = computed(() => {
      if (props.readonly) return total.value > 0 ? '查看' : '';
      return total.value > 0 ? '编辑配置' : '配置拦截器';
    });

    const onSave = (value: RequestInterceptors | null) => emit('update:modelValue', value);

    return () => (
      <>
        <div class={entryCss}>
          <span class={captionCss}>{props.caption}</span>
          <div class={growCss}>
            {enabledBefore.value > 0 && (
              <ElTooltip content={`${enabledBefore.value} 条启用的前置规则`} placement="top">
                <span class={phaseBadge('#b25e09', 'rgba(230,162,60,.14)')}>前置 {enabledBefore.value}</span>
              </ElTooltip>
            )}
            {enabledAfter.value > 0 && (
              <ElTooltip content={`${enabledAfter.value} 条启用的后置规则`} placement="top">
                <span class={phaseBadge('#138a3e', 'rgba(103,194,58,.14)')}>后置 {enabledAfter.value}</span>
              </ElTooltip>
            )}
            {!enabledBefore.value && !enabledAfter.value && total.value > 0 && (
              <span class={disabledBadgeCss}>共 {total.value} 条（已停用）</span>
            )}
            {showEmpty && <span class={emptyCss}>{props.readonly ? '未配置' : '未配置，点击右侧按钮添加规则'}</span>}
          </div>
          {btnLabel.value ? (
            <ElButton
              type={props.readonly ? undefined : 'primary'}
              text
              size="small"
              class={css({ flexShrink: 0 })}
              onClick={() => (dialogVisible.value = true)}
            >
              {btnLabel.value}
            </ElButton>
          ) : null}
        </div>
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
