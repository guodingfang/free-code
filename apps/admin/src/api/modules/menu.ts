import type { MenuItem } from '@free-code/types';
import { requestClient } from '@/api/request';

export namespace MenuApi {
  /**
   * 后端 MenuVO：`visible` 是 integer（读方向必须转）；根菜单 `parentId` 是 `"0"` 而非 null（不转整棵树会空）。
   * 另带视图层不消费的 `type`（1 菜单 / 2 按钮）与可能已按树返回的 `children`。
   */
  export interface MenuVO {
    id: string;
    parentId: string;
    code: string;
    label: string;
    icon: string;
    path: string;
    sort: number;
    visible: number;
    type: number;
    children: MenuVO[];
    createdAt: string;
    updatedAt: string;
  }

  /** 后端 MenuCreateDTO（required: code + label）。`parentId` 按字符串送，见 `toWriteBody` */
  export interface CreateDTO {
    parentId?: string;
    code: string;
    label: string;
    icon?: string;
    path?: string;
    sort?: number;
    visible?: number;
    type?: number;
  }

  /** 后端 MenuUpdateDTO = Partial<CreateDTO> + id（局部更新是前端契约，见 `updateMenuApi`） */
  export interface UpdateDTO extends Partial<CreateDTO> {
    id: string;
  }
}

/**
 * `visible` 必须归一成严格布尔：ElSwitch 拿到非布尔值会在挂载阶段自己 emit change，列表页开关绑了 onChange → 进页面就发 N 次保存。
 * 缺字段 / null 按既有约定视为可见。
 */
function toMenuItem(menu: MenuApi.MenuVO): MenuItem {
  const rawVisible: unknown = menu.visible;
  return {
    ...menu,
    visible:
      rawVisible == null
        ? true
        : rawVisible === true || rawVisible === 1 || rawVisible === '1' || rawVisible === 'true',
    // 后端根节点是 "0"，域类型约定是 null（见 MenuVO）
    parentId: menu.parentId === '0' || menu.parentId === '' ? null : menu.parentId,
  };
}

/** 域类型 → 写方向：`visible` 布尔 → 1/0，根节点的 parentId null → 0 */
function toWriteBody(input: {
  visible?: boolean;
  parentId?: string | null;
}): Pick<MenuApi.UpdateDTO, 'visible' | 'parentId'> {
  return {
    ...(input.visible === undefined ? {} : { visible: input.visible ? 1 : 0 }),
    // id 一律按字符串送：`Number("1789…")` 会因超过 2^53-1 静默改掉末几位（见 `normalize.ts`）
    ...(input.parentId == null ? {} : { parentId: input.parentId }),
  };
}

export async function getMenuListApi(): Promise<MenuItem[]> {
  const menus = await requestClient.post<MenuApi.MenuVO[]>('/menus/list', {});
  // 后端若给的不是数组（代理配错等），给空数组而不是让调用方在 .map 上炸掉
  return Array.isArray(menus) ? menus.map(toMenuItem) : [];
}

export async function createMenuApi(data: Omit<MenuItem, 'id' | 'createdAt' | 'updatedAt'>): Promise<MenuItem> {
  const { visible, parentId, ...rest } = data;
  const body: MenuApi.CreateDTO = {
    ...rest,
    code: data.code,
    label: data.label,
    ...toWriteBody({ visible, parentId }),
  };
  return toMenuItem(await requestClient.post<MenuApi.MenuVO>('/menus/create', body));
}

export async function updateMenuApi(id: string, partial: Partial<MenuItem>): Promise<MenuItem> {
  const { visible, parentId, ...rest } = partial;
  const body: Omit<MenuApi.UpdateDTO, 'id'> = { ...rest, ...toWriteBody({ visible, parentId }) };
  return toMenuItem(await requestClient.post<MenuApi.MenuVO>('/menus/update', { id, ...body }));
}

export async function deleteMenuApi(id: string): Promise<void> {
  await requestClient.post('/menus/delete', { id });
}
