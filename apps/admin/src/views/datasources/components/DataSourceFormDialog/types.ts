import type { ApiContract, ApiSourceType, DataSourceStatus } from '@free-code/types';
import type { ApiMethod, HeaderRow } from '@free-code/utils';

/** 数据源类型切换后的动态表单草稿（全部以字符串编辑，保存时再解析 JSON / 转数字） */
export interface DataSourceForm {
  code: string;
  name: string;
  moduleIds: string[];
  status: DataSourceStatus;
  sourceType: ApiSourceType;
  autoLoad: boolean;
  description: string;
  // sourceType === 'api'
  url: string;
  method: ApiMethod;
  timeout: number | undefined;
  baseApi: string;
  testApi: string;
  preApi: string;
  prdApi: string;
  headerRows: HeaderRow[];
  paramsText: string;
  bodyText: string;
  mockDataText: string;
  resultCode: string;
  resultCodeValue: string;
  resultData: string;
  resultMsg: string;
  /** 出入参契约：后端不透明 JSON；update 传 null 不会清空服务端旧值，故 null 时整体不送键 */
  contract: ApiContract | null;
  // sourceType === 'static'
  dataText: string;
  // sourceType === 'expression'
  expressionText: string;
  // sourceType === 'database'
  connection: string;
  sqlText: string;
}
