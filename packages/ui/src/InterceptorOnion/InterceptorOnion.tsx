import { defineComponent, computed, type PropType } from 'vue';
import type { AfterRequestRule, RequestInterceptors } from '@free-code/types';
import { cloneJson } from '@free-code/utils';
import { deduceBefore, type LayerDef } from './model';
import PhaseBlock from './components/PhaseBlock';
import { dividerCss, emptyCss, phaseEmptyCss, rootBoxCss, rootFlatCss } from './styles';

/**
 * 拦截器「生效链」紧凑只读视图：L1 模块 · L2 页面 · L3 接口按 Koa 洋葱折叠成两阶段，
 * 前置 L1→L2→L3 → 请求 → 后置 L3→页面追加→L2→L1，每层一行。
 * 某层 null 表示不参与，空对象表示无规则不占行；enabled=false 灰显斜体；
 * when 规则加「条件」角标（设计期不推演）；前置阶段按顺序静态推演同 key 覆盖 / 删除并画删除线。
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
