import { defineComponent, type PropType } from 'vue';
import { LAYER_STYLE, type LayerDef } from '../model';
import RuleChip from './RuleChip';
import {
  dotCss,
  layerCountCss,
  layerRowCss,
  layerTagCss,
  phaseHeadCss,
  phaseHintCss,
  phaseTitleCss,
  rulesWrapCss,
} from '../styles';

/** 一个阶段的生效链：阶段头 + 逐层（层标签 / 条数 / 规则 chip） */
export default defineComponent({
  name: 'InterceptorPhaseBlock',
  props: {
    phase: { type: String as PropType<'before' | 'after'>, required: true },
    layers: { type: Array as PropType<LayerDef[]>, required: true },
    /** 前置静态推演结果：规则 id（`层key-下标`）→ struck 标注 */
    deduced: {
      type: Map as unknown as PropType<Map<string, { raw: any; struck?: string }>>,
      default: () => new Map(),
    },
    /** L3 列名（reference 时显示「接口(模块源)」） */
    ifaceName: { type: String, default: '本接口' },
  },
  setup(props) {
    const layerName = (layer: LayerDef) => (layer.key === 'iface' ? props.ifaceName : LAYER_STYLE[layer.key].tag);

    return () => {
      const { phase, layers, deduced } = props;
      return (
        <>
          <div class={phaseHeadCss}>
            <span
              class={dotCss}
              style={{ background: phase === 'before' ? 'var(--warning-color)' : 'var(--success-color)' }}
            />
            <span class={phaseTitleCss}>{phase === 'before' ? '前置（外 → 内）' : '后置（内 → 外）'}</span>
            <span class={phaseHintCss}>{phase === 'before' ? '请求发出前执行' : '响应 data 写回前加工'}</span>
          </div>
          {layers.map((layer) => {
            const layerStyle = LAYER_STYLE[layer.key];
            const rules = (phase === 'before' ? layer.value?.before : layer.value?.after) || [];
            return (
              <div class={layerRowCss} key={layer.key}>
                <span class={layerTagCss(layerStyle.color, layerStyle.bg)}>{layerName(layer)}</span>
                <span class={layerCountCss}>{rules.length} 条</span>
                <div class={rulesWrapCss}>
                  {rules.map((raw, ruleIndex) => {
                    const id = `${layer.key}-${ruleIndex}`;
                    const meta = phase === 'before' ? deduced.get(id) : undefined;
                    return (
                      <RuleChip key={id} rule={raw} struck={meta?.struck ?? ''} overlay={layer.key === 'overlay'} />
                    );
                  })}
                </div>
              </div>
            );
          })}
        </>
      );
    };
  },
});
