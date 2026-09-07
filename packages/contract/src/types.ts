export type {
  ApiContract,
  ApiDefinition,
  ContractField,
  ContractParam,
  FieldOrigin,
} from '@free-code/types';

/**
 * 组件字段级消费点（契约「消费反推」通道的扫描产物）。
 * 描述一个组件 config.props 里「存着源字段字面量」的槽位 —— 即页面真实消费了响应里的哪个字段。
 * 与 flow 的 data-mapping 字段级展开共用同一份扫描结果（flow 据此构造 MappingTarget 写回字面量）。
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
