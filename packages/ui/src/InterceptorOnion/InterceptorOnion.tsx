import { defineComponent, computed, type PropType } from 'vue';
import { ElScrollbar, ElTooltip } from 'element-plus';
import { css, cx } from '@emotion/css';
import type { AfterRequestRule, BeforeRequestRule, RequestInterceptors } from '@free-code/types';
import { OP_META } from '../interceptor/ruleMeta';

/**
 * InterceptorOnion —— 拦截器「生效链洋葱」视图（只读，@free-code/ui 展示层）。
 *
 * 把 L1 模块 · L2 页面全局 · L3 接口（reference 时为模块数据源快照）的前/后置、
 * 以及 reference「本页追加后置」在同一个视图中按 Koa 洋葱顺序呈现：
 *   前置(外→内) L1 → L2 → L3 → 请求 → 后置(内→外) L3 → 页面追加 → L2 → L1
 *
 * - 某层传 null → 该列不渲染（自建接口无 L1 / 非 reference 无 overlay）；
 *   传空对象 → 列渲染且显示「未配置」。
 * - enabled=false 规则灰显斜体（不进入生效链，也不参与推演）。
 * - when 条件规则加「条件」角标（运行期判定，设计期不推演、不参与同 key 覆盖模拟）。
 * - 前置阶段做同 key 静态推演：setHeader/delHeader/setParam/delParam 按生效顺序模拟，
 *   外层同名被内层 set 覆盖或 del 删除的规则画删除线并标注原因。
 */

type SourceKey = 'module' | 'page' | 'iface' | 'overlay';

interface RuleView {
  raw: any;
  /** 命中静态推演：覆盖/删除说明（undefined = 正常） */
  struck?: string;
}

interface LayerDef {
  key: SourceKey;
  name: string;
  color: string;
  /** before 阶段由内层最后执行；本条描述该层相对请求的位置 */
  beforePhase?: boolean;
  value?: RequestInterceptors | null;
  overlayRules?: AfterRequestRule[] | null;
}

const LAYER_STYLE: Record<SourceKey, { color: string; bg: string; tag: string }> = {
  module: { color: '#b25e09', bg: 'rgba(230,162,60,.14)', tag: '模块' },
  page: { color: '#1f6feb', bg: 'rgba(64,158,255,.12)', tag: '页面' },
  iface: { color: '#138a3e', bg: 'rgba(103,194,58,.14)', tag: '接口' },
  overlay: { color: '#8a4bd6', bg: 'rgba(144,103,240,.14)', tag: '本页追加' },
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
    const rules = (layer.value?.before || []).filter(isDeductible);
    rules.forEach((rule, index) => {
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

const colCss = css({ flex: '0 0 auto', padding: '0 8px' });
const chipCss = css({
  border: '1px solid var(--el-border-color)',
  borderRadius: '4px',
  padding: '3px 6px',
  fontSize: '12px',
  lineHeight: '1.4',
  fontFamily: "'JetBrains Mono', Consolas, Menlo, monospace",
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  background: 'var(--el-bg-color)',
});
const ruleCss = css({ display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '4px' });
const condCss = css({
  flexShrink: 0,
  fontSize: '10px',
  lineHeight: '16px',
  borderRadius: '3px',
  padding: '0 4px',
  color: '#b25e09',
  background: 'rgba(230,162,60,.16)',
  cursor: 'help',
});
const emptyCss = css({
  color: 'var(--el-text-color-placeholder)',
  fontSize: '12px',
  padding: '2px 0',
  textAlign: 'center',
});
const arrowColCss = css({
  flex: '0 0 auto',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  color: 'var(--el-text-color-secondary)',
  fontSize: '13px',
  padding: '0 2px',
});
const phaseHeadCss = css({
  textAlign: 'center',
  fontSize: '12px',
  fontWeight: 600,
  marginBottom: '6px',
  color: 'var(--el-text-color-secondary)',
  whiteSpace: 'nowrap',
});
const struckCss = css({ textDecoration: 'line-through', opacity: 0.75 });
const disabledCss = css({ opacity: 0.5, fontStyle: 'italic' });
const noteCss = css({ fontSize: '11px', color: '#f56c6c', whiteSpace: 'nowrap' });
const centerCss = css({
  flex: '0 0 auto',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  border: '1px dashed var(--el-color-primary)',
  color: 'var(--el-color-primary)',
  borderRadius: '6px',
  fontSize: '12px',
  fontWeight: 600,
  padding: '8px 12px',
  margin: '0 2px',
  background: 'var(--el-color-primary-light-9)',
});

export default defineComponent({
  name: 'InterceptorOnion',
  props: {
    /** L1 当前环境名（dev/stg/pre/prd），用于模块列徽标 */
    env: { type: String, default: '' },
    moduleL1: { type: Object as PropType<RequestInterceptors | null>, default: null },
    pageL2: { type: Object as PropType<RequestInterceptors | null>, default: null },
    defL3: { type: Object as PropType<RequestInterceptors | null>, default: null },
    overlay: { type: Array as PropType<AfterRequestRule[] | null>, default: null },
    /** L3 列名（reference 时显示「接口(模块源)」） */
    ifaceName: { type: String, default: '本接口' },
  },
  setup(props) {
    const layerDefs = computed<LayerDef[]>(() => {
      const list: LayerDef[] = [];
      if (props.moduleL1 != null)
        list.push({
          key: 'module',
          name: '模块',
          color: LAYER_STYLE.module.color,
          value: props.moduleL1,
          beforePhase: true,
        });
      if (props.pageL2 != null)
        list.push({ key: 'page', name: '页面', color: LAYER_STYLE.page.color, value: props.pageL2, beforePhase: true });
      if (props.defL3 != null)
        list.push({
          key: 'iface',
          name: '接口',
          color: LAYER_STYLE.iface.color,
          value: props.defL3,
          beforePhase: true,
        });
      return list;
    });

    /** before 侧列（外→内 L1→L2→L3） */
    const beforeLayers = computed(() => layerDefs.value.filter((layerDef) => layerDef.beforePhase));
    /** after 侧列（内→外 L3 → overlay → L2 → L1） */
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
          color: LAYER_STYLE.overlay.color,
          value: { after: clone(props.overlay) },
        });
      }
      if (page) list.push({ ...page });
      if (module_) list.push({ ...module_ });
      return list;
    });

    const deduced = computed(() => {
      const map = new Map<string, { raw: any; struck?: string }>();
      beforeLayers.value.forEach((layer, layerIndex) => {
        (layer.value?.before || []).forEach((rule, ruleIndex) => map.set(`${layer.key}-${ruleIndex}`, { raw: rule }));
      });
      const deductions = deduceBefore(beforeLayers.value);
      deductions.forEach((entry, id) => {
        if (entry.struck) {
          const current = map.get(id);
          if (current) current.struck = entry.struck;
        }
      });
      return map;
    });

    const isEmpty = (rules: any[]) => rules.length === 0;

    const layerRuleList = (layer: LayerDef, phase: 'before' | 'after') => {
      const rules = (phase === 'before' ? layer.value?.before : layer.value?.after) || [];
      if (isEmpty(rules)) {
        return <div class={emptyCss}>未配置</div>;
      }
      return rules.map((raw, ruleIndex) => {
        const id = `${layer.key}-${ruleIndex}`;
        const meta = phase === 'before' ? deduced.value.get(id) : undefined;
        const struck = meta?.struck;
        const disabled = !isEnabled(raw);
        const conditional = isConditional(raw);
        const full = [
          summarize(raw),
          conditional ? '（含条件，运行期判定）' : '',
          disabled ? '（已停用）' : '',
          struck ? `【${struck}】` : '',
        ]
          .filter(Boolean)
          .join(' ');
        return (
          <div class={ruleCss}>
            <ElTooltip content={full} placement="top">
              <span
                class={cx(
                  chipCss,
                  disabled && disabledCss,
                  struck && struckCss,
                  layer.key === 'overlay' &&
                    css({ borderColor: LAYER_STYLE.overlay.color, background: 'rgba(144,103,240,.06)' }),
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
            {struck && <span class={noteCss}>{struck}</span>}
          </div>
        );
      });
    };

    const layerCol = (layer: LayerDef, phase: 'before' | 'after') => {
      const layerStyle = LAYER_STYLE[layer.key];
      const count = (phase === 'before' ? layer.value?.before : layer.value?.after || [])?.length || 0;
      const isModule = layer.key === 'module';
      const name = layer.key === 'iface' ? props.ifaceName : layerStyle.tag;
      return (
        <div class={colCss}>
          <div
            class={css({ display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '5px', minHeight: '20px' })}
          >
            <span
              class={css({
                fontSize: '11px',
                lineHeight: '18px',
                borderRadius: '3px',
                padding: '0 5px',
                color: layerStyle.color,
                background: layerStyle.bg,
                whiteSpace: 'nowrap',
              })}
            >
              {isModule ? `模块 · ${props.env || '?'}` : name}
            </span>
            <span class={css({ fontSize: '11px', color: 'var(--el-text-color-placeholder)' })}>{count}条</span>
          </div>
          {layerRuleList(layer, phase)}
        </div>
      );
    };

    const arrow = (direction: 'l' | 'r') => (
      <div class={arrowColCss}>
        <span>{direction === 'r' ? '→' : '←'}</span>
      </div>
    );

    return () => {
      const before = beforeLayers.value;
      const after = afterLayers.value;
      const totalActive =
        before.reduce((count, layer) => count + (layer.value?.before || []).length, 0) +
        after.reduce((count, layer) => count + (layer.value?.after || []).length, 0);
      return (
        <div
          class={css({
            border: '1px solid var(--el-border-color-lighter)',
            borderRadius: '6px',
            padding: '8px 10px',
            background: 'var(--el-fill-color-blank)',
          })}
        >
          {totalActive === 0 ? (
            <div class={emptyCss}>未配置任何拦截器（各层均无启用规则）</div>
          ) : (
            <ElScrollbar>
              <div class={css({ display: 'flex', alignItems: 'flex-start', paddingBottom: '4px' })}>
                {before.map((layer, index) => (
                  <>
                    {index > 0 && arrow('l')}
                    {layerCol(layer, 'before')}
                  </>
                ))}
                <div class={centerCss}>请求</div>
                {after.map((layer, index) => (
                  <>
                    {layerCol(layer, 'after')}
                    {index < after.length - 1 && arrow('r')}
                  </>
                ))}
              </div>
            </ElScrollbar>
          )}
          <div
            class={css({
              fontSize: '11px',
              color: 'var(--el-text-color-secondary)',
              marginTop: '6px',
              lineHeight: 1.6,
            })}
          >
            顺序：前置 L1模块→L2页面→L3接口（内层最后执行、同 key 内层胜出）；请求后 after 原路折返： L3→
            {props.overlay != null ? '页面追加→' : ''}L2→L1（模块层最后执行，可再改写内层加工结果）。
            {before.length < 2 ? '本接口自建，无 L1 模块层。' : ''}
          </div>
        </div>
      );
    };
  },
});
