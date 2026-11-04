import type { ListResult, UserItem } from '@free-code/types';
import { requestClient } from '@/api/request';
import type { WirePage } from '../normalize';
import { withTotal } from '../normalize';

export namespace UserApi {
  /**
   * 后端 UserVO：`status` 是 integer（入口收窄为 `1 | 0`）；`roleIds` 在 VO / DTO 类型不同，但 Jackson 允许 `"3"` → Long，无需转换。
   * 快照的 UserVO 没有 `avatar`（域类型有），视图没读过它。
   */
  export interface UserVO {
    id: string;
    username: string;
    nickname: string;
    roleIds: string[];
    status: number;
    createdAt: string;
    updatedAt: string;
  }

  /** 后端 UserListDTO；列表页目前只用关键字搜索，`status` / `roleId` 按规格先留着 */
  export interface ListQuery {
    keyword?: string;
    page: number;
    pageSize: number;
    status?: number;
    roleId?: string;
  }

  /** 后端 UserCreateDTO（DTO 里 `roleIds` 是 int64[]） */
  export interface CreateDTO {
    username: string;
    nickname: string;
    password: string;
    roleIds: string[];
    status: number;
  }

  /**
   * 后端 UserUpdateDTO。⚠️ 规格必填 `id + username + nickname + password`，但编辑弹窗只送 `{ nickname, roleIds, status }`：
   * 轻则 1001，重则后端把缺省当空串写进密码字段导致静默废号（契约缺口，只记录在案）。
   */
  export interface UpdateDTO {
    id: string;
    username?: string;
    nickname?: string;
    password?: string;
    roleIds?: string[];
    status?: number;
  }
}

function toUserItem(user: UserApi.UserVO): UserItem {
  return { ...user, status: user.status === 1 ? 1 : 0 };
}

export async function getUserListApi(params: UserApi.ListQuery): Promise<ListResult<UserItem>> {
  const page = await requestClient.post<WirePage<UserApi.UserVO>>('/users/list', params);
  const { list, total } = withTotal(page);
  return { list: list.map(toUserItem), total };
}

export async function createUserApi(data: {
  username: string;
  nickname: string;
  password: string;
  roleIds: string[];
  status: 1 | 0;
}): Promise<UserItem> {
  const body: UserApi.CreateDTO = data;
  return toUserItem(await requestClient.post<UserApi.UserVO>('/users/create', body));
}

export async function updateUserApi(
  id: string,
  partial: Partial<Pick<UserItem, 'nickname' | 'roleIds' | 'status'>>,
): Promise<UserItem> {
  const body: Omit<UserApi.UpdateDTO, 'id'> = partial;
  return toUserItem(await requestClient.post<UserApi.UserVO>('/users/update', { id, ...body }));
}

export async function deleteUserApi(id: string): Promise<void> {
  await requestClient.post('/users/delete', { id });
}

export async function resetUserPasswordApi(id: string, password: string): Promise<void> {
  await requestClient.post('/users/reset-password', { id, newPassword: password });
}
