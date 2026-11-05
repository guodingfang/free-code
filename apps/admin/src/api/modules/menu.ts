import type { MenuItem, MenuType } from '@free-code/types';
import { requestClient } from '@/api/request';

export namespace MenuApi {
  /**
   * 后端 MenuVO：`visible` 是 integer（读方向必须转）；根菜单 `parentId` 是 `"0"` 而非 null（不转整棵树会空）。
   * `type` 已改为 catalog / menu / button 枚举，但存量行仍是数字，读方向两种都收。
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
    type: MenuType | number | string;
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
    type?: MenuType;
  }

  /** 后端 MenuUpdateDTO = Partial<CreateDTO> + id（局部更新是前端契约，见 `updateMenuApi`） */
  export interface UpdateDTO extends Partial<CreateDTO> {
    id: string;
  }
}

/** 存量数字：1 菜单 / 2 按钮（见原 MenuVO 注释）；目录是这次枚举化才有的 */
const LEGACY_TYPE: Record<string, MenuType> = {
  '1': 'menu',
  '2': 'button',
};

function toMenuType(raw: MenuApi.MenuVO['type']): MenuType {
  if (raw === 'catalog' || raw === 'menu' || raw === 'button') return raw;
  return LEGACY_TYPE[String(raw)] ?? 'menu';
}

/**
 * `visible` 必须归一成严格布尔：ElSwitch 拿到非布尔值会在挂载阶段自己 emit change，列表页开关绑了 onChange → 进页面就发 N 次保存。
 * 缺字段 / null 按既有约定视为可见。
 */
function toMenuItem(menu: MenuApi.MenuVO): MenuItem {
  const rawVisible: unknown = menu.visible;
  return {
    id: menu.id,
    // 后端根节点是 "0"，域类型约定是 null（见 MenuVO）
    parentId: menu.parentId === '0' || menu.parentId === '' || menu.parentId == null ? null : menu.parentId,
    code: menu.code,
    label: menu.label,
    icon: menu.icon || undefined,
    path: menu.path || undefined,
    sort: Number(menu.sort) || 0,
    visible:
      rawVisible == null
        ? true
        : rawVisible === true || rawVisible === 1 || rawVisible === '1' || rawVisible === 'true',
    type: toMenuType(menu.type),
    createdAt: menu.createdAt,
    updatedAt: menu.updatedAt,
  };
}

/** 后端按树返回；树表 / 权限树都按 parentId 自己拼，这里统一拍平（含按钮节点） */
function flattenMenuTree(nodes: MenuApi.MenuVO[]): MenuItem[] {
  const result: MenuItem[] = [];
  const walk = (list: MenuApi.MenuVO[]) => {
    for (const node of list) {
      result.push(toMenuItem(node));
      if (Array.isArray(node.children) && node.children.length) walk(node.children);
    }
  };
  walk(nodes);
  return result;
}

/** 域类型 → 写方向：`visible` 布尔 → 1/0，根节点的 parentId null → "0" */
function toWriteBody(input: {
  visible?: boolean;
  parentId?: string | null;
}): Pick<MenuApi.UpdateDTO, 'visible' | 'parentId'> {
  return {
    ...(input.visible === undefined ? {} : { visible: input.visible ? 1 : 0 }),
    // 只有显式传了 parentId 才写：null = 移到顶级，后端根节点用 "0"
    ...(input.parentId === undefined ? {} : { parentId: input.parentId ?? '0' }),
  };
}

export async function getMenuListApi(): Promise<MenuItem[]> {
  const menus = await requestClient.post<MenuApi.MenuVO[]>('/menus/list', {});
  // 后端若给的不是数组（代理配错等），给空数组而不是让调用方在 .map 上炸掉
  return Array.isArray(menus) ? flattenMenuTree(menus) : [];
}

export async function createMenuApi(data: Omit<MenuItem, 'id' | 'createdAt' | 'updatedAt'>): Promise<MenuItem> {
  const { visible, parentId, ...rest } = data;
  const body: MenuApi.CreateDTO = {
    ...rest,
    icon: data.icon || undefined,
    path: data.path || undefined,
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
