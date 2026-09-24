import type { ApiResponse, MenuItem } from '@free-code/types';
import { post } from './request';

/**
 * 归一化 `visible` 为严格布尔值。
 *
 * 必须在数据入口做，不能指望用它的组件兜底：Element Plus 的 ElSwitch 要求 modelValue 严格等于
 * activeValue / inactiveValue（默认 true / false），拿到非布尔值时它会在 **setup（挂载）阶段**
 * 自己 emit 一次 change（EP switch 的 "model-value must be active-value or inactive-value"
 * 分支，`emit(CHANGE_EVENT, inactiveValue)`）。
 *
 * 后果不是"显示不对"而是**写数据**：菜单列表页每个开关都绑了 `onChange → toggleVisible → updateMenu`，
 * 于是一进入页面，每个 visible 不是布尔的菜单都会自动触发一次保存请求（N 行 = N 次 updateMenu），
 * 且提交的值是 `!row.visible`。换 `v-model` 也躲不掉——挂载时 `update:modelValue` 一起发了。
 *
 * 后端若给 tinyint 1/0、字符串或干脆缺字段都会命中这条路径；缺字段/null 按仓库既有约定
 * 视为可见（对齐 mock `createMenu` 的 `visible: body.visible ?? true`）。
 */
function normalizeMenu(menu: MenuItem): MenuItem {
  const raw: unknown = (menu as { visible?: unknown }).visible;
  return { ...menu, visible: raw == null ? true : raw === true || raw === 1 || raw === '1' || raw === 'true' };
}

export async function getMenuList(): Promise<ApiResponse<MenuItem[]>> {
  const response = await post<MenuItem[]>('/menus/list', {});
  return Array.isArray(response.data) ? { ...response, data: response.data.map(normalizeMenu) } : response;
}

export async function createMenu(data: Omit<MenuItem, 'id' | 'createdAt' | 'updatedAt'>): Promise<ApiResponse<MenuItem>> {
  return post<MenuItem>('/menus', data);
}

export async function updateMenu(id: string, partial: Partial<MenuItem>): Promise<ApiResponse<MenuItem>> {
  return post<MenuItem>('/menus/update', { id, ...partial });
}

export async function deleteMenu(id: string): Promise<ApiResponse<null>> {
  return post<null>('/menus/delete', { id });
}
