/**
 * Agent 多轮会话：列表、新建、打开详情。
 * 会话是 Agent 的「历史」单位（一个会话含多轮 Run），不再是单条 Run 列表。
 */

import { computed, ref } from 'vue';
import type { AgentConversation, AgentConversationDetail } from '@free-code/ai/agent';
import { createAgentConversationApi, getAgentConversationApi, listAgentConversationsApi } from '@/api/modules/agent';

const PAGE_SIZE = 20;

export function useAgentConversations() {
  const items = ref<AgentConversation[]>([]);
  const total = ref(0);
  const page = ref(1);
  const loading = ref(false);
  const loadMoreLoading = ref(false);
  const opening = ref(false);

  const hasMore = computed(() => items.value.length < total.value);

  async function refresh() {
    loading.value = true;
    try {
      const result = await listAgentConversationsApi({ page: 1, pageSize: PAGE_SIZE });
      items.value = result.list;
      total.value = result.total;
      page.value = 1;
    } catch {
      // 失败提示由 requestClient 统一给出；保留上次列表
    } finally {
      loading.value = false;
    }
  }

  async function loadMore() {
    if (loadMoreLoading.value || !hasMore.value) return;
    loadMoreLoading.value = true;
    const nextPage = page.value + 1;
    try {
      const result = await listAgentConversationsApi({ page: nextPage, pageSize: PAGE_SIZE });
      // 翻页期间可能有新会话插入导致 id 重复，按 id 去重
      const seen = new Set(items.value.map((item) => item.id));
      items.value = [...items.value, ...result.list.filter((item) => !seen.has(item.id))];
      total.value = result.total;
      page.value = nextPage;
    } catch {
      // 同上
    } finally {
      loadMoreLoading.value = false;
    }
  }

  /** 新建会话：失败返回 null，调用方可以降级成单轮运行 */
  async function create(payload: { title?: string; pageId?: string | null }): Promise<AgentConversation | null> {
    try {
      const created = await createAgentConversationApi(payload);
      if (created) {
        items.value = [created, ...items.value.filter((item) => item.id !== created.id)];
        total.value += 1;
      }
      return created;
    } catch {
      return null;
    }
  }

  async function open(conversationId: string): Promise<AgentConversationDetail | null> {
    opening.value = true;
    try {
      return await getAgentConversationApi(conversationId);
    } catch {
      return null;
    } finally {
      opening.value = false;
    }
  }

  /** 会话刚跑完一轮：本地把标题/时间更新掉，避免为了刷新再打一次列表 */
  function touch(conversationId: string, patch: Partial<AgentConversation> = {}) {
    items.value = items.value.map((item) => (item.id === conversationId ? { ...item, ...patch } : item));
  }

  /** 本地先插一条（新建会话后立即切换过去，列表里能看到） */
  function prepend(conversation: AgentConversation) {
    items.value = [conversation, ...items.value.filter((item) => item.id !== conversation.id)];
  }

  return {
    items,
    total,
    loading,
    loadMoreLoading,
    opening,
    hasMore,
    refresh,
    loadMore,
    create,
    open,
    touch,
    prepend,
  };
}
