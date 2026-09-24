import type { ApiResponse, ModuleItem } from '@free-code/types';
import { get } from './request';

/**
 * 读取模块详情（含 styleSetIds / envs）。
 *
 * 这里**故意不做** status 的 integer → 'enabled'|'disabled' 适配（admin/editor 侧都做了）：
 * 渲染器只消费 `styleSetIds`，从不读 `status`，转换没有消费者。renderer 的 api 层
 * 还要守住「不抛错」这条（`views/demo/index.tsx` 靠 `getPage` 失败回落演示页），
 * 所以这一层只做必要的字段提取，不多加会改变行为的适配。
 */
export async function getModule(id: string): Promise<ApiResponse<ModuleItem>> {
  return get<ModuleItem>('/modules/detail', { id });
}
