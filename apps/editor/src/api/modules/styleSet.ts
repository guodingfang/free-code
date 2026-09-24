import type { StyleSet } from '@free-code/types';
import { requestClient } from '@/api/request';
import type { ModuleApi } from './dataSource';
import { toEnabledStatus, toStringId } from '../normalize';

export namespace StyleSetApi {
  /**
   * 后端 PgStyleSet（快照 #/components/schemas/PgStyleSet）。三处与域类型 StyleSet 不一样：
   *
   *  1. `id` 是 **integer(int64)** —— 按 README 已知限制 5（Long 会序列化成字符串，未实测）
   *     两种都收，入口一律 `toStringId` 收敛成 string；
   *  2. `status` 是 integer（1 启用 / 0 停用），域类型是 `'enabled' | 'disabled'`；
   *  3. `tokens` 在快照里是裸 `object` —— 实际是「token 名 → CSS 值」，值都是字符串，
   *     所以按 `Record<string, string>` 声明（与域类型一致）。
   */
  export interface PgStyleSet {
    id: number | string;
    code: string;
    name: string;
    description: string;
    status: number;
    tokens: Record<string, string>;
    createdAt: string;
    updatedAt: string;
  }
}

/** PgStyleSet → 域类型 StyleSet：id 收成 string、status 收成 'enabled' | 'disabled' */
function toStyleSetItem(styleSet: StyleSetApi.PgStyleSet): StyleSet {
  const rawStatus: unknown = styleSet.status;
  return { ...styleSet, id: toStringId(styleSet.id), status: toEnabledStatus(rawStatus) };
}

/**
 * 按模块取样式集：`POST /styleSets/list` **没有请求体**（`moduleId` 后端收不到也认不到），
 * 所以路径是「模块详情 → styleSetIds → 逐个取 detail」，与 `apps/renderer/src/api/styleSet.ts` 同一写法。
 *
 * 三条注意事项：
 *  1. 模块详情是 `GET /modules/detail?id=`（注意是 GET + query，不是 POST body），
 *     响应形状复用 `ModuleApi.ModuleVO`（与 `modules/dataSource.ts` 同一份快照，这里只用 `styleSetIds`）；
 *  2. 模块取不到时返回空列表（等价于今天判 `code !== 0` 就走人），选择器空着而不是报错；
 *  3. 单个 id 不存在（如已被软删）时**静默跳过** —— 一个坏 id 不该让整个选择器空掉。
 *     这里用 try/catch 而不是判 code，是为了让它**在 `preset-interceptors` 那个兼容分支被修好
 *     之后行为不变**（修好后业务失败会抛出来，而不是给一个空 data）。
 */
export async function getStyleSetsByModuleApi(moduleId: string): Promise<StyleSet[]> {
  const module = await requestClient.get<ModuleApi.ModuleVO | null>('/modules/detail', { params: { id: moduleId } });
  if (!module) return [];

  const styleSetIds = Array.isArray(module.styleSetIds) ? module.styleSetIds : [];
  const styleSets: StyleSet[] = [];
  for (const styleSetId of styleSetIds) {
    try {
      const styleSet = await requestClient.post<StyleSetApi.PgStyleSet | null>('/styleSets/detail', {
        id: styleSetId,
      });
      if (styleSet) styleSets.push(toStyleSetItem(styleSet));
    } catch {
      // 这一条取不到就跳过：样式集是叠加用的，缺一条只影响观感，不该让整个下拉空掉。
      // 传输层错误本身另由 errorMessageResponseInterceptor 提示，这里只是不让它中断整批。
    }
  }
  return styleSets;
}
