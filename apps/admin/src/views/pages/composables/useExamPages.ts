import { onActivated, onMounted, onUnmounted, ref } from 'vue';
import { listCandidatesApi } from '@/api';

/**
 * 「这个页面是不是已经是一道题」的查询表。
 *
 * 一个页面最多一道题（第六轮的后端约束），判重键是候选的 `pageId`。所以只要拿到
 * `status=accepted` 的候选列表，就能把 `pageId → caseId` 做成一张表，
 * 不必等后端的批量查询接口（`samples/exists` 明确不做了）。
 *
 * 两个必须守住的点：
 * 1. `pageId` 可能为 `null`（早期候选 / 样本被清理）—— 必须跳过，
 *    否则会和空字符串页面误匹配；
 * 2. `accepted` 但 `caseId` 为空的候选不可用（题已被删、绑定未解）——
 *    这时页面其实可以重新登记，不能标成「已是一道题」。
 */
export const useExamPages = () => {
  /** pageId → caseId */
  const examPages = ref<Map<string, string>>(new Map());
  const loading = ref(false);

  const load = async () => {
    loading.value = true;
    try {
      const result = await listCandidatesApi('accepted').catch(() => null);
      const map = new Map<string, string>();
      (result?.list ?? []).forEach((candidate) => {
        // null / 空串跳过：空值互相匹配会把所有无 pageId 的页面都标成已有题
        if (!candidate.pageId) return;
        // 题已删但绑定没解（caseId 为空）时页面仍是「可登记」的，不能标成已有题
        if (!candidate.caseId) return;
        map.set(candidate.pageId, candidate.caseId);
      });
      examPages.value = map;
    } finally {
      loading.value = false;
    }
  };

  onMounted(load);
  // 列表页 keepAlive：从「评测 → 题库」删完题回来，标记必须跟着变
  let activatedOnce = false;
  onActivated(() => {
    if (!activatedOnce) {
      activatedOnce = true;
      return;
    }
    void load();
  });
  const onVisibilityChange = () => {
    if (document.visibilityState === 'visible') void load();
  };
  onMounted(() => document.addEventListener('visibilitychange', onVisibilityChange));
  // keep-alive 下组件不卸载：停在别处时不该继续监听
  onUnmounted(() => document.removeEventListener('visibilitychange', onVisibilityChange));

  /** 该页面已有对应题目时返回 caseId，否则 null */
  const caseIdOf = (pageId: unknown): string | null => {
    const key = pageId == null ? '' : String(pageId);
    if (!key) return null;
    return examPages.value.get(key) ?? null;
  };

  return { examPages, loading, load, caseIdOf };
};
