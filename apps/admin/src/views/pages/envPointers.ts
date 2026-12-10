import { PAGE_ENVS } from '@free-code/types';
import type { PageEnv, PageVersionRecord, PageVersionValue } from '@free-code/types';

/** 某个环境当前指向的版本（由 versions[].envs 反推，顺序 test → pre → prod） */
export interface PageEnvPointerRow {
  env: PageEnv;
  version: PageVersionValue;
}

/** 环境指针只能从 versions[].envs 反推，不能拿「最新版本」代替某个环境的版本 */
export function resolveEnvPointers(versions: PageVersionRecord[]): PageEnvPointerRow[] {
  return PAGE_ENVS.flatMap((env) => {
    const record = versions.find((version) => version.envs.includes(env));
    return record ? [{ env, version: record.version }] : [];
  });
}
