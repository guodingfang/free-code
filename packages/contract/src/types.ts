export type { ApiContract, ApiDefinition, ContractField, ContractParam, FieldOrigin } from '@free-code/types';

/**
 * 组件字段级消费点：props 里存源字段字面量的槽位，flow 的 data-mapping 共用。
 */
export interface ConsumedPoint {
  /** 槽位当前写的源字段字面量 */
  field: string;
  /** 槽位稳定标识（如 columns:0:field / rowKey / xField / grids:0:series:1:field） */
  slotKey: string;
  /** 槽位可读标签（如「列·姓名」「X轴(xField)」） */
  slotLabel: string;
  /** 该字面量在 config.props 的路径（映射写回用） */
  propPath: Array<string | number>;
  /** 可作字段 description 的人读语义（列标题 / 系列名 / 轴名），可能为空 */
  desc?: string;
}
