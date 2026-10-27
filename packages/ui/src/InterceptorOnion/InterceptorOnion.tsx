import { defineComponent, computed, type PropType } from 'vue';
import { ElTooltip } from 'element-plus';
import { css, cx } from '@emotion/css';
import type { AfterRequestRule, BeforeRequestRule, RequestInterceptors } from '@free-code/types';
import { ENV_SHORT_LABELS } from '@free-code/types';
import { OP_META, envOverrideKeys } from '../interceptor/ruleMeta';

/**
 * InterceptorOnion —— 拦截器「生效链」紧凑视图（只读，@free-code/ui 展示层）。
 *
 * 把 L1 模块 · L2 页面全局 · L3 接口（reference 时为模块数据源快照）的前/后置、
 * 以及 reference「本页追加后置」按 Koa 洋葱顺序折叠成两组层行：
 *   前置（外→内）L1 → L2 → L3 → 请求 → 后置（内→外）L3 → 页面追加 → L2 → L1
 *
 * 每层一行（层标签 + 条数 + 规则 chip，chip 可换行），比横向列式更窄更短，
 * 适合嵌在弹框 / 侧栏里使用；单条规则的完整摘要仍走 tooltip。
 *
 * - 某层传 null → 该层不参与（自建接口无 L1 / 非 reference 无 overlay）；传空对象 → 该层无规则、不占行。
 * - 只列有规则的层；整个阶段为空时折叠成一行说明。
 * - enabled=false 规则灰显斜体（不进入生效链，也不参与推演）。
 * - when 条件规则加「条件」角标（运行期判定，设计期不推演、不参与同 key 覆盖模拟）。
 * - 前置阶段做同 key 静态推演：setHeader/delHeader/setParam/delParam 按生效顺序模拟，
 *   外层同名被内层 set 覆盖或 del 删除的规则画删除线并标注原因。
 */

type SourceKey = 'module' | 'page' | 'iface' | 'overlay';

interface LayerDef {
  key: SourceKey;
  /** 推演提示里的层名（「被页面覆盖」） */
  name: string;
  /** before 阶段由内层最后执行；本条描述该层相对请求的位置 */
  beforePhase?: boolean;
  value?: RequestInterceptors | null;
}

const LAYER_STYLE: Record<SourceKey, { color: string; bg: string; tag: string }> = {
  module: {
    color: 'var(--warning-color)',
    bg: 'color-mix(in srgb, var(--warning-color) 14%, transparent)',
    tag: '模块',
  },
  page: {
    color: 'var(--primary-color)',
    bg: 'color-mix(in srgb, var(--primary-color) 12%, transparent)',
    tag: '页面',
  },
  iface: {
    color: 'var(--success-color)',
    bg: 'color-mix(in srgb, var(--success-color) 14%, transparent)',
    tag: '接口',
  },
  overlay: {
    color: 'var(--info-color)',
    bg: 'color-mix(in srgb, var(--info-color) 14%, transparent)',
    tag: '本页追加',
  },
};

const isEnabled = (rule: any) => rule?.enabled !== false;
const isConditional = (rule: any) => typeof rule?.when === 'string' && rule.when.trim().length > 0;
const clone = <T,>(value: T): T => (value == null ? value : JSON.parse(JSON.stringify(value)));

/** 规则单行摘要（值截断） */
function summarize(raw: any): string {
  const meta = OP_META[raw?.op];
  const parts: string[] = [meta?.label ?? String(raw?.op ?? '')];
  const partsKV: string[] = [];
  if (raw.key) partsKV.push(raw.key);
  if (raw.field) partsKV.push(`${raw.field}=`);
  let value: string | undefined;
  if (raw.value !== undefined && raw.value !== null) {
    value = typeof raw.value === 'string' ? raw.value : JSON.stringify(raw.value);
  } else if (raw.message) {
    value = raw.message;
  }
  if (partsKV.length) parts.push(partsKV.join(' '));
  if (value !== undefined) {
    const truncated = value.length > 30 ? value.slice(0, 29) + '…' : value;
    if (value.includes('{{') && value.length > 30) parts.push(`{{…${value.length - 2}}}`);
    else if (value.includes('{{')) parts.push(value);
    else parts.push(truncated);
  }
  return parts.join('  ');
}

/** 判断规则是否为同 key 覆盖推演参与者（仅前置 set/del 头/参数，且启用、无条件） */
function isDeductible(raw: any): raw is BeforeRequestRule {
  return ['setHeader', 'delHeader', 'setParam', 'delParam'].includes(raw?.op) && isEnabled(raw) && !isConditional(raw);
}

/** 前置同 key 静态推演：输入按生效顺序（L1→L2→L3）的层规则，返回各规则 struck 标注 */
function deduceBefore(layers: LayerDef[]): Map<string, { raw: any; struck?: string }> {
  const result = new Map<string, { raw: any; struck?: string }>();
  const headerOwner = new Map<string, string>();
  const paramOwner = new Map<string, string>();
  const markStruck = (id: string, note: string) => {
    const entry = result.get(id);
    if (entry && !entry.struck) entry.struck = note;
  };
  layers.forEach((layer) => {
    // 用原始下标做 id（renderRule 也按原始下标取），跳过不可推演的规则但不错位
    (layer.value?.before || []).forEach((rule, index) => {
      if (!isDeductible(rule)) return;
      const id = `${layer.key}-${index}`;
      result.set(id, { raw: rule });
      const key = (rule as any).key;
      if (!key) return;
      if (rule.op === 'setHeader' || rule.op === 'setParam') {
        const map = rule.op === 'setHeader' ? headerOwner : paramOwner;
        const previous = map.get(key);
        if (previous && previous !== id) markStruck(previous, `被${layer.name}覆盖`);
        map.set(key, id);
      } else if (rule.op === 'delHeader' || rule.op === 'delParam') {
        const map = rule.op === 'delHeader' ? headerOwner : paramOwner;
        const previous = map.get(key);
        if (previous && previous !== id) markStruck(previous, `被${layer.name}删除`);
        map.delete(key);
      }
    });
  });
  return result;
}

const rootFlatCss = css({ display: 'flex', flexDirection: 'column' });
const rootBoxCss = css({
  border: '1px solid var(--el-border-color-lighter)',
  borderRadius: '6px',
  padding: '8px 10px',
  background: 'var(--el-fill-color-blank)',
});

const phaseHeadCss = css({
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  margin: '4px 0 2px',
});
const dotCss = css({ flexShrink: 0, width: '6px', height: '6px', borderRadius: '50%' });
const phaseTitleCss = css({ fontSize: '12px', fontWeight: 600, color: 'var(--el-text-color-primary)' });
const phaseHintCss = css({ marginLeft: 'auto', fontSize: '11px', color: 'var(--el-text-color-placeholder)' });

const layerRowCss = css({
  display: 'flex',
  alignItems: 'flex-start',
  gap: '6px',
  padding: '2px 0',
});
const layerTagCss = (color: string, background: string) =>
  css({
    flexShrink: 0,
    fontSize: '11px',
    lineHeight: '18px',
    borderRadius: '3px',
    padding: '0 5px',
    color,
    background,
    whiteSpace: 'nowrap',
  });
const layerCountCss = css({
  flexShrink: 0,
  fontSize: '11px',
  lineHeight: '18px',
  color: 'var(--el-text-color-placeholder)',
  whiteSpace: 'nowrap',
});

const rulesWrapCss = css({
  flex: '1 1 auto',
  minWidth: 0,
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: '4px',
});
const chipCss = css({
  maxWidth: '190px',
  border: '1px solid var(--el-border-color)',
  borderRadius: '4px',
  padding: '0 5px',
  fontSize: '11px',
  lineHeight: '18px',
  fontFamily: "'JetBrains Mono', Consolas, Menlo, monospace",
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  background: 'var(--el-bg-color)',
});
const overlayChipCss = css({
  borderColor: LAYER_STYLE.overlay.color,
  background: 'color-mix(in srgb, var(--info-color) 6%, transparent)',
});
const condCss = css({
  flexShrink: 0,
  fontSize: '10px',
  lineHeight: '16px',
  borderRadius: '3px',
  padding: '0 4px',
  color: 'var(--warning-color)',
  background: 'color-mix(in srgb, var(--warning-color) 16%, transparent)',
  cursor: 'help',
});
/** 分环境取值徽标（chip 只显示默认值摘要，此处标出哪些环境单独覆盖） */
const envCss = css({
  flexShrink: 0,
  fontSize: '10px',
  lineHeight: '16px',
  borderRadius: '3px',
  padding: '0 4px',
  color: 'var(--info-color)',
  background: 'color-mix(in srgb, var(--info-color) 16%, transparent)',
  cursor: 'help',
});
const struckCss = css({ textDecoration: 'line-through', opacity: 0.75 });
const disabledCss = css({ opacity: 0.5, fontStyle: 'italic' });
const noteCss = css({ fontSize: '11px', lineHeight: '18px', color: 'var(--danger-color)', whiteSpace: 'nowrap' });
const emptyCss = css({
  fontSize: '11px',
  lineHeight: '18px',
  color: 'var(--el-text-color-placeholder)',
});
/** 整个阶段都没有规则时的单行说明（不再逐层列「未配置」） */
const phaseEmptyCss = css({
  fontSize: '11px',
  lineHeight: '18px',
  color: 'var(--el-text-color-placeholder)',
  padding: '2px 0',
});

const dividerCss = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  margin: '6px 0 2px',
  fontSize: '11px',
  color: 'var(--el-text-color-placeholder)',
  '&::before, &::after': {
    content: '""',
    flex: '1 1 auto',
    height: '1px',
    background: 'var(--el-border-color-lighter)',
  },
});

export default defineComponent({
  name: 'InterceptorOnion',
  props: {
    moduleL1: { type: Object as PropType<RequestInterceptors | null>, default: null },
    pageL2: { type: Object as PropType<RequestInterceptors | null>, default: null },
    defL3: { type: Object as PropType<RequestInterceptors | null>, default: null },
    overlay: { type: Array as PropType<AfterRequestRule[] | null>, default: null },
    /** L3 列名（reference 时显示「接口(模块源)」） */
    ifaceName: { type: String, default: '本接口' },
    /** 嵌在折叠面板 / 卡片内时去掉自身边框与内边距（避免双层盒子） */
    flat: { type: Boolean, default: false },
  },
  setup(props) {
    const layerDefs = computed<LayerDef[]>(() => {
      const list: LayerDef[] = [];
      if (props.moduleL1 != null) list.push({ key: 'module', name: '模块', value: props.moduleL1, beforePhase: true });
      if (props.pageL2 != null) list.push({ key: 'page', name: '页面', value: props.pageL2, beforePhase: true });
      if (props.defL3 != null) list.push({ key: 'iface', name: '接口', value: props.defL3, beforePhase: true });
      return list;
    });

    /** before 侧层（外→内 L1→L2→L3） */
    const beforeLayers = computed(() => layerDefs.value.filter((layerDef) => layerDef.beforePhase));
    /** after 侧层（内→外 L3 → overlay → L2 → L1） */
    const afterLayers = computed(() => {
      const iface = layerDefs.value.find((layerDef) => layerDef.key === 'iface');
      const page = layerDefs.value.find((layerDef) => layerDef.key === 'page');
      const module_ = layerDefs.value.find((layerDef) => layerDef.key === 'module');
      const list: LayerDef[] = [];
      if (iface) list.push({ ...iface });
      if (props.overlay != null) {
        list.push({
          key: 'overlay',
          name: '本页追加',
          value: { after: clone(props.overlay) },
        });
      }
      if (page) list.push({ ...page });
      if (module_) list.push({ ...module_ });
      return list;
    });

    /** 前置规则 id → struck 标注；不可推演的规则不出现在结果里 */
    const deduced = computed(() => deduceBefore(beforeLayers.value));

    /** 层标签：L1 模块拦截器不区分环境，不再按 env 拼徽标 */
    const layerName = (layer: LayerDef) => (layer.key === 'iface' ? props.ifaceName : LAYER_STYLE[layer.key].tag);

    const renderRule = (layer: LayerDef, phase: 'before' | 'after', raw: any, ruleIndex: number) => {
      const id = `${layer.key}-${ruleIndex}`;
      const meta = phase === 'before' ? deduced.value.get(id) : undefined;
      const struck = meta?.struck;
      const disabled = !isEnabled(raw);
      const conditional = isConditional(raw);
      const envKeys = envOverrideKeys(raw?.valueByEnv as Record<string, unknown> | undefined);
      // 分环境值是 raw JSON，这里只做展示摘要（与 chip 的默认值摘要同一截断口径）
      const envSummary = envKeys
        .map((env) => {
          const value = raw.valueByEnv[env];
          const text = typeof value === 'string' ? value : JSON.stringify(value);
          return `${env}=${text.length > 30 ? text.slice(0, 29) + '…' : text}`;
        })
        .join('；');
      const full = [
        summarize(raw),
        envKeys.length ? `（分环境值：${envSummary}）` : '',
        conditional ? '（含条件，运行期判定）' : '',
        disabled ? '（已停用）' : '',
        struck ? `【${struck}】` : '',
      ]
        .filter(Boolean)
        .join(' ');
      return (
        <>
          <ElTooltip content={full} placement="top">
            <span
              class={cx(
                chipCss,
                disabled && disabledCss,
                struck && struckCss,
                layer.key === 'overlay' && overlayChipCss,
              )}
            >
              {summarize(raw)}
            </span>
          </ElTooltip>
          {conditional && (
            <span class={condCss} title={full}>
              条件
            </span>
          )}
          {envKeys.length > 0 && (
            <span class={envCss} title={full}>
              分环境 {envKeys.map((env) => ENV_SHORT_LABELS[env]).join('/')}
            </span>
          )}
          {struck && <span class={noteCss}>{struck}</span>}
        </>
      );
    };

    const layerRow = (layer: LayerDef, phase: 'before' | 'after') => {
      const layerStyle = LAYER_STYLE[layer.key];
      const rules = (phase === 'before' ? layer.value?.before : layer.value?.after) || [];
      return (
        <div class={layerRowCss}>
          <span class={layerTagCss(layerStyle.color, layerStyle.bg)}>{layerName(layer)}</span>
          <span class={layerCountCss}>{rules.length} 条</span>
          <div class={rulesWrapCss}>{rules.map((raw, ruleIndex) => renderRule(layer, phase, raw, ruleIndex))}</div>
        </div>
      );
    };

    const phaseHead = (phase: 'before' | 'after') => (
      <div class={phaseHeadCss}>
        <span
          class={dotCss}
          style={{ background: phase === 'before' ? 'var(--warning-color)' : 'var(--success-color)' }}
        />
        <span class={phaseTitleCss}>{phase === 'before' ? '前置（外 → 内）' : '后置（内 → 外）'}</span>
        <span class={phaseHintCss}>{phase === 'before' ? '请求发出前执行' : '响应 data 写回前加工'}</span>
      </div>
    );

    /** 只列有规则的层：空层不占行高，「未配置」由阶段级空态统一表达 */
    const beforeRows = computed(() => beforeLayers.value.filter((layer) => (layer.value?.before || []).length > 0));
    const afterRows = computed(() => afterLayers.value.filter((layer) => (layer.value?.after || []).length > 0));

    return () => {
      const rootClass = props.flat ? rootFlatCss : rootBoxCss;
      if (beforeRows.value.length === 0 && afterRows.value.length === 0) {
        return (
          <div class={rootClass}>
            <div class={emptyCss}>未配置任何拦截器（各层均无规则）</div>
          </div>
        );
      }
      return (
        <div class={rootClass}>
          {beforeRows.value.length > 0 ? (
            <>
              {phaseHead('before')}
              {beforeRows.value.map((layer) => layerRow(layer, 'before'))}
            </>
          ) : (
            <div class={phaseEmptyCss}>前置：无规则，请求按原样发出</div>
          )}
          <div class={dividerCss}>请求</div>
          {afterRows.value.length > 0 ? (
            <>
              {phaseHead('after')}
              {afterRows.value.map((layer) => layerRow(layer, 'after'))}
            </>
          ) : (
            <div class={phaseEmptyCss}>后置：无规则，响应按原样返回</div>
          )}
        </div>
      );
    };
  },
});
