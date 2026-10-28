import type { MenuItem } from '@free-code/types';
import { requestClient } from '@/api/request';

export namespace MenuApi {
  /**
   * 后端 MenuVO（快照 #/components/schemas/MenuVO）。三处和域类型不一样：
   *
   *  1. `visible` 是 **integer**（1 是 / 0 否），域类型是布尔 —— 读方向必须转（见 `toMenuItem` 的长注释）。
   *  2. 根菜单的 `parentId` 是 **`"0"`**，不是 `null`。视图层按域类型的约定用 `null` 判根
   *     （`!"0"` 是 false，所以不转的话根节点会被当子节点，整棵树会空）。
   *  3. 多两个域类型没有的字段：`type`（1 菜单 / 2 按钮·权限点）、`children`（列表接口**可能**
   *     直接返回树，未实测 —— 所以视图层现有的「flat → tree」逻辑本次不动）。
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
 * MenuVO → MenuItem。`visible` 必须归一成严格布尔：ElSwitch 拿到非布尔值会在
 * **挂载阶段**自己 emit change，而列表页每个开关都绑了 onChange → updateMenu，
 * 于是进页面就发 N 次保存。缺字段 / null 按既有约定视为可见。
 */
function toMenuItem(menu: MenuApi.MenuVO): MenuItem {
  const rawVisible: unknown = menu.visible;
  return {
    ...menu,
    visible:
      rawVisible == null
        ? true
        : rawVisible === true || rawVisible === 1 || rawVisible === '1' || rawVisible === 'true',
    // 后端根节点是 "0"，域类型约定是 null（见 MenuVO 注释第 2 条）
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
  return toMenuItem(await requestClient.post<MenuApi.MenuVO>('/menus', body));
}

export async function updateMenuApi(id: string, partial: Partial<MenuItem>): Promise<MenuItem> {
  const { visible, parentId, ...rest } = partial;
  const body: Omit<MenuApi.UpdateDTO, 'id'> = { ...rest, ...toWriteBody({ visible, parentId }) };
  return toMenuItem(await requestClient.post<MenuApi.MenuVO>('/menus/update', { id, ...body }));
}

export async function deleteMenuApi(id: string): Promise<void> {
  await requestClient.post('/menus/delete', { id });
}
