import type { ListResult, UserItem } from '@free-code/types';
import { requestClient } from '@/api/request';
import type { WirePage } from '../normalize';
import { withTotal } from '../normalize';

export namespace UserApi {
  /**
   * 后端 UserVO（快照 #/components/schemas/UserVO）：`status` 是 **integer**，
   * 域类型 `UserItem.status` 是 `1 | 0` —— 入口收窄（读方向）。
   *
   * `roleIds` 在 VO 里是 string[]、在 DTO 里是 int64[] —— 两个方向都不用转：
   * Jackson 默认允许 `"3"` → Long（见 `normalize.ts` 的说明）。
   *
   * ⚠️ 快照的 UserVO **没有 `avatar`**（域类型 `UserItem` 有）—— 视图没读过它，读也是 undefined。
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

  /**
   * 后端 UserListDTO：`{ page, pageSize, keyword, status, roleId }`。
   * 用户列表页目前只有关键字搜索，`status` / `roleId` 先按规格留着，要用时直接传即可。
   */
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
   * 后端 UserUpdateDTO。
   *
   * ⚠️ 规格里必填是 `id + username + nickname + password`，而用户编辑弹窗只送
   * `{ nickname, roleIds, status }`（`views/users/components/UserFormDialog.tsx:87`）——
   * 轻则 1001，重则**改密码**（后端若把缺省当空串写进密码字段就是静默废号）。
   *
   * 这是既有的契约缺口，本次只标注不改（见计划「只记录在案」#1）。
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

/**
 * UserVO → 域类型 UserItem。
 * 用户列表接口是 `{ list, total }`（`PageResultUserVO`），与域类型一致，故只有 status 要收窄。
 */
function toUserItem(user: UserApi.UserVO): UserItem {
  return { ...user, status: user.status === 1 ? 1 : 0 };
}

/** 用户列表 */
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
  return toUserItem(await requestClient.post<UserApi.UserVO>('/users', body));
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
