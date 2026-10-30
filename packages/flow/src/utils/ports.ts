/**
 * 组件节点各语义端口的单一来源（buildPageOverview 与 ComponentNode 共用）：side/type/color/offset
 * 对应吸附边、方向、连线色与沿边偏移；data-in* 进数据、trigger-* 出事件，-t/-b 后缀走行间空隙避免横穿同排兄弟。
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
