import type { WirePage } from '../normalize';
import type { ListResult, LogItem } from '@free-code/types';
import { withTotal } from '../normalize';
import { requestClient } from '@/api/request';

export namespace LogApi {
  /** 后端 LogVO（快照 #/components/schemas/LogVO）：比域类型 LogItem 多一个 `ip`，其余同形 */
  export interface LogVO {
    id: string;
    operator: string;
    operatorId: string | null;
    action: string;
    actionLabel: string;
    targetType: string;
    targetId: string;
    detail: string;
    ip: string;
    createdAt: string;
  }

  /** 后端 LogListDTO */
  export interface ListQuery {
    page: number;
    pageSize: number;
    keyword?: string;
    action?: string;
  }
}

export async function getLogListApi(params: LogApi.ListQuery): Promise<ListResult<LogItem>> {
  return withTotal(await requestClient.post<WirePage<LogApi.LogVO>>('/logs/list', params));
}
