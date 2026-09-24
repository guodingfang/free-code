import type { ApiResponse, UserItem } from '@free-code/types';
import { post } from './request';

type UserCreateInput = {
  username: string;
  nickname: string;
  password: string;
  roleIds: string[];
  status: 1 | 0;
};

/** 用户列表结果（正式后端返回 rows，非 list） */
export type UserListResult = { rows: UserItem[]; total: number };

/** 用户列表（关键字/分页） */
export async function getUserList(params: { keyword?: string; page: number; pageSize: number }): Promise<ApiResponse<UserListResult>> {
  return post<UserListResult>('/users/list', params);
}

export async function createUser(data: UserCreateInput): Promise<ApiResponse<UserItem>> {
  return post<UserItem>('/users', data);
}

export async function updateUser(
  id: string,
  partial: Partial<Pick<UserItem, 'nickname' | 'roleIds' | 'status'>>,
): Promise<ApiResponse<UserItem>> {
  return post<UserItem>('/users/update', { id, ...partial });
}

export async function deleteUser(id: string): Promise<ApiResponse<null>> {
  return post<null>('/users/delete', { id });
}

export async function resetUserPassword(id: string, password: string): Promise<ApiResponse<null>> {
  return post<null>('/users/reset-password', { id, newPassword: password });
}
