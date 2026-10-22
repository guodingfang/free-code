/**
 * 组件节点各语义端口的单一来源（构建器 buildPageOverview 与 组件节点 ComponentNode 共用）。
 *
 * side 为吸附边；type 区分 source/target；color 与连线颜色一致；
 * offset 为沿吸附边中心偏移百分比（左右边→自上而下，上下边→自左而右）。
 *
 * data-in* 是「数据进入」端口，trigger-* 是「事件触发输出」端口；带 -t/-b 后缀的走行间空隙，
 * 用于同排组件靠右仍需要与右侧接口相连的情况，避免横穿同排兄弟。
 */
import { FLOW_COLORS } from './flowColors';

export const COMP_PORT_DEFS: Record<
  string,
  { side: 'left' | 'right' | 'top' | 'bottom'; type: 'source' | 'target'; color: string; offset: string }
> = {
  // 结构树端口（父→子）
  'tree-in': { side: 'top', type: 'target', color: FLOW_COLORS.tree, offset: '50%' },
  'tree-out': { side: 'bottom', type: 'source', color: FLOW_COLORS.tree, offset: '50%' },
  // 左侧泳道（变量/字典）数据进入
  'data-in': { side: 'left', type: 'target', color: FLOW_COLORS.primary, offset: '24%' },
  'data-in2': { side: 'left', type: 'target', color: FLOW_COLORS.primary, offset: '54%' },
  // 右侧接口列数据进入（同排最右侧组件走右侧）
  'data-in-r': { side: 'right', type: 'target', color: FLOW_COLORS.primary, offset: '24%' },
  'data-in-r2': { side: 'right', type: 'target', color: FLOW_COLORS.primary, offset: '54%' },
  // 接口数据进入：走两行之间空隙（避开同排兄弟），叶子常走顶/底
  'data-in-t': { side: 'top', type: 'target', color: FLOW_COLORS.primary, offset: '70%' },
  'data-in-b': { side: 'bottom', type: 'target', color: FLOW_COLORS.primary, offset: '24%' },
  // 事件触发输出（组件 → 右侧接口）
  'trigger-out': { side: 'right', type: 'source', color: FLOW_COLORS.trigger, offset: '70%' },
  'trigger-out2': { side: 'right', type: 'source', color: FLOW_COLORS.trigger, offset: '88%' },
  'trigger-out-t': { side: 'top', type: 'source', color: FLOW_COLORS.trigger, offset: '30%' },
};
