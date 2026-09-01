import type { ApiResponse, ListResult, UserItem } from '@free-code/types';
import { del, get, post, put } from './request';

type UserCreateInput = {
  username: string;
  nickname: string;
  password: string;
  roleIds: string[];
  status: 1 | 0;
};

/** 用户列表（关键字/分页） */
export async function getUserList(params: { keyword?: string; page: number; pageSize: number }): Promise<ApiResponse<ListResult<UserItem>>> {
  return get<ListResult<UserItem>>('/users', params);
}

export async function createUser(data: UserCreateInput): Promise<ApiResponse<UserItem>> {
  return post<UserItem>('/users', data);
}

export async function updateUser(
  id: string,
  partial: Partial<Pick<UserItem, 'nickname' | 'roleIds' | 'status'>>,
): Promise<ApiResponse<UserItem>> {
  return put<UserItem>(`/users/${id}`, partial);
}

export async function deleteUser(id: string): Promise<ApiResponse<null>> {
  return del<null>(`/users/${id}`);
}

export async function resetUserPassword(id: string, password: string): Promise<ApiResponse<null>> {
  return post<null>(`/users/${id}/reset-password`, { password });
}
