import { PAGE_ENVS } from '@free-code/types';
import type { PageEnv, PageVersionRecord } from '@free-code/types';
import { getPageVersionsApi } from '@/api';

/** 某个环境当前指向的版本（由 versions[].envs 反推，顺序 test → pre → prod） */
export interface PageEnvPointerRow {
  env: PageEnv;
  version: number;
}

/** 环境指针只能从 versions[].envs 反推，不能拿「最新版本」代替某个环境的版本 */
export function resolveEnvPointers(versions: PageVersionRecord[]): PageEnvPointerRow[] {
  return PAGE_ENVS.flatMap((env) => {
    const record = versions.find((version) => version.envs.includes(env));
    return record ? [{ env, version: record.version }] : [];
  });
}

/**
 * 批量取页面环境指针（PageMeta 不带环境字段，只能逐页查版本记录）。
 * 并发 5，避免一屏列表同时把接口打满；单页失败按「未发布」处理，不影响其它行。
 */
export async function fetchPageEnvPointers(pageIds: string[]): Promise<Record<string, PageEnvPointerRow[]>> {
  const pointers: Record<string, PageEnvPointerRow[]> = {};
  const queue = [...pageIds];
  const worker = async () => {
    for (let pageId = queue.shift(); pageId; pageId = queue.shift()) {
      try {
        pointers[pageId] = resolveEnvPointers(await getPageVersionsApi(pageId));
      } catch {
        pointers[pageId] = [];
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(5, pageIds.length) }, () => worker()));
  return pointers;
}
