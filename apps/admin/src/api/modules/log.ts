import type { WirePage } from '../normalize';
import type { ListResult, LogItem } from '@free-code/types';
import { withTotal } from '../normalize';
import { requestClient } from '@/api/request';

export namespace LogApi {
  /** 后端 LogVO（#/components/schemas/LogVO）：LogItem 的结构 + 必填 `ip` */
  export interface LogVO extends LogItem {
    ip: string;
  }

  /** 后端 LogListDTO */
  export interface ListQuery {
    page: number;
    pageSize: number;
    keyword?: string;
    action?: string;
  }
}

export async function getLogListApi(params: LogApi.ListQuery): Promise<ListResult<LogApi.LogVO>> {
  return withTotal(await requestClient.post<WirePage<LogApi.LogVO>>('/logs/list', params));
}
