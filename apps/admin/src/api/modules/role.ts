import type { RoleItem } from '@free-code/types';
import { requestClient } from '@/api/request';

export namespace RoleApi {
  /**
   * 后端 RoleVO（快照 #/components/schemas/RoleVO）。
   *
   * 比域类型 RoleItem 多一个 `isBuiltin: integer` —— 后端拿它保护内置角色（视图层暂不消费，
   * 所以"内置角色不能删"这类规则目前是缺的）。其余字段与 RoleItem 同形。
   */
  export interface RoleVO {
    id: string;
    code: string;
    name: string;
    description: string;
    isBuiltin: number;
    menuCodes: string[];
    createdAt: string;
    updatedAt: string;
  }

  /** 后端 RoleCreateDTO。规格里 RoleCreateDTO/RoleUpdateDTO **都没有 required**，故全部可选 */
  export interface CreateDTO {
    code?: string;
    name?: string;
    description?: string;
    menuCodes?: string[];
  }

  /** 后端 RoleUpdateDTO = CreateDTO + id */
  export interface UpdateDTO extends CreateDTO {
    id: string;
  }
}

/**
 * 角色列表。
 *
 * 后端返回**裸数组**、不分页（`RoleListDTO` 只有 `keyword`，没有 page/pageSize），
 * 所以这里没有 total，视图也不需要分页器。
 */
export async function getRoleListApi(): Promise<RoleItem[]> {
  return requestClient.post<RoleApi.RoleVO[]>('/roles/list', {});
}

export async function createRoleApi(data: RoleApi.CreateDTO): Promise<RoleItem> {
  return requestClient.post<RoleApi.RoleVO>('/roles', data);
}

export async function updateRoleApi(id: string, partial: Omit<RoleApi.UpdateDTO, 'id'>): Promise<RoleItem> {
  return requestClient.post<RoleApi.RoleVO>('/roles/update', { id, ...partial });
}

export async function deleteRoleApi(id: string): Promise<void> {
  await requestClient.post('/roles/delete', { id });
}
