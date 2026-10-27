import { defineComponent, computed, type PropType } from 'vue';
import type { AfterRequestRule, RequestInterceptors } from '@free-code/types';
import { cloneJson } from '@free-code/utils';
import { deduceBefore, type LayerDef } from './model';
import PhaseBlock from './components/PhaseBlock';
import { dividerCss, emptyCss, phaseEmptyCss, rootBoxCss, rootFlatCss } from './styles';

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
          value: { after: cloneJson(props.overlay) },
        });
      }
      if (page) list.push({ ...page });
      if (module_) list.push({ ...module_ });
      return list;
    });

    /** 前置规则 id → struck 标注；不可推演的规则不出现在结果里 */
    const deduced = computed(() => deduceBefore(beforeLayers.value));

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
            <PhaseBlock phase="before" layers={beforeRows.value} deduced={deduced.value} ifaceName={props.ifaceName} />
          ) : (
            <div class={phaseEmptyCss}>前置：无规则，请求按原样发出</div>
          )}
          <div class={dividerCss}>请求</div>
          {afterRows.value.length > 0 ? (
            <PhaseBlock phase="after" layers={afterRows.value} deduced={deduced.value} ifaceName={props.ifaceName} />
          ) : (
            <div class={phaseEmptyCss}>后置：无规则，响应按原样返回</div>
          )}
        </div>
      );
    };
  },
});
