/**
 * Agent 多轮会话：列表（含分组 / 归档筛选）、新建、打开详情，以及整理操作
 * （重命名 / 归档 / 删除 / 移动分组 / 分组 CRUD / 分组排序）。
 *
 * 会话是 Agent 的「历史」单位（一个会话含多轮 Run），不再是单条 Run 列表。
 */

import { computed, ref } from 'vue';
import type { AgentConversation, AgentConversationDetail, AgentConversationGroup } from '@free-code/ai/agent';
import {
  archiveAgentConversationApi,
  createAgentConversationApi,
  createAgentConversationGroupApi,
  deleteAgentConversationApi,
  deleteAgentConversationGroupApi,
  getAgentConversationApi,
  listAgentConversationGroupsApi,
  listAgentConversationsApi,
  moveAgentConversationApi,
  renameAgentConversationApi,
  renameAgentConversationGroupApi,
  reorderAgentConversationGroupsApi,
} from '@/api/modules/agent';

const PAGE_SIZE = 20;

/** 会话列表的两种视图：默认列表不含归档，归档视图专门看归档 */
export type AgentConversationView = 'active' | 'archived';

export function useAgentConversations() {
  const items = ref<AgentConversation[]>([]);
  const total = ref(0);
  const page = ref(1);
  const loading = ref(false);
  const loadMoreLoading = ref(false);
  const opening = ref(false);

  const groups = ref<AgentConversationGroup[]>([]);
  const groupsLoading = ref(false);

  /** 当前视图：默认只看未归档 */
  const view = ref<AgentConversationView>('active');
  /** 当前分组筛选：空串 = 全部（含未分组） */
  const groupId = ref('');

  const hasMore = computed(() => items.value.length < total.value);

  /**
   * 归档视图要的会话。
   * ⚠️ 后端 `includeArchived: true` 是「连归档一起返回」，不是「只返回归档」，
   * 所以这里必须客户端再筛一次，否则归档视图里会混进未归档会话。
   */
  const archivedItems = computed(() => items.value.filter((item) => item.archived));
  /** 列表实际渲染的内容：归档视图只看归档项 */
  const visibleItems = computed(() => (view.value === 'archived' ? archivedItems.value : items.value));
  /** 归档视图的计数只能用过滤后的条数——后端 total 含未归档，直接用会虚高 */
  const visibleTotal = computed(() => (view.value === 'archived' ? archivedItems.value.length : total.value));

  /** 当前筛选条件：refresh / loadMore 必须用同一份，否则翻页会串到别的视图 */
  const queryOf = (targetPage: number) => ({
    page: targetPage,
    pageSize: PAGE_SIZE,
    ...(groupId.value ? { groupId: groupId.value } : {}),
    ...(view.value === 'archived' ? { includeArchived: true } : {}),
  });

  /** 归档视图一次最多翻这么多页（每页 100）：归档视图是低频操作，不为它做无限加载 */
  const ARCHIVED_MAX_PAGES = 5;

  /**
   * 归档视图：`includeArchived` 会连未归档一起返回，
   * 所以要多翻几页才能把归档项凑齐——否则第 1 页里可能一条归档都没有，看着像空的。
   */
  async function loadArchived() {
    const collected: AgentConversation[] = [];
    let nextPage = 1;
    let reachedEnd = false;
    for (let index = 0; index < ARCHIVED_MAX_PAGES; index += 1) {
      const result = await listAgentConversationsApi({
        page: nextPage,
        pageSize: 100,
        includeArchived: true,
        ...(groupId.value ? { groupId: groupId.value } : {}),
      });
      collected.push(...result.list);
      total.value = result.total;
      // 拿够了或者已到末页就停
      if (collected.length >= result.total || result.list.length === 0) {
        reachedEnd = true;
        break;
      }
      nextPage += 1;
    }
    items.value = collected;
    page.value = reachedEnd ? nextPage : ARCHIVED_MAX_PAGES;
  }

  async function refresh() {
    loading.value = true;
    try {
      if (view.value === 'archived') {
        await loadArchived();
        return;
      }
      const result = await listAgentConversationsApi(queryOf(1));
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
      const result = await listAgentConversationsApi(queryOf(nextPage));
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

  async function loadGroups() {
    groupsLoading.value = true;
    try {
      const result = await listAgentConversationGroupsApi();
      groups.value = result.list;
    } catch {
      // 分组加载失败不该阻塞会话列表，保持上一次结果
    } finally {
      groupsLoading.value = false;
    }
  }

  /** 切换视图 / 分组筛选：重置分页并重新拉一次 */
  async function applyFilter(next: { view?: AgentConversationView; groupId?: string }) {
    if (next.view !== undefined) view.value = next.view;
    if (next.groupId !== undefined) groupId.value = next.groupId;
    items.value = [];
    total.value = 0;
    page.value = 1;
    await refresh();
  }

  /** 新建会话：失败返回 null，调用方可以降级成单轮运行 */
  async function create(payload: {
    title?: string;
    pageId?: string | null;
    groupId?: string | null;
  }): Promise<AgentConversation | null> {
    try {
      const created = await createAgentConversationApi(payload);
      if (created) {
        // 只有当前视图能看到新会话时才插进列表：归档视图里插一条未归档会话会让计数与内容不一致
        const visible = view.value === 'active' && (!groupId.value || created.groupId === groupId.value);
        if (visible) {
          items.value = [created, ...items.value.filter((item) => item.id !== created.id)];
          total.value += 1;
        }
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

  function removeLocal(conversationId: string) {
    const before = items.value.length;
    items.value = items.value.filter((item) => item.id !== conversationId);
    if (items.value.length !== before) total.value = Math.max(0, total.value - 1);
  }

  /** 替换一条（用后端返回的完整对象），**不重排**——改名不刷新 updatedAt 就是为这个 */
  function replaceLocal(updated: AgentConversation) {
    items.value = items.value.map((item) => (item.id === updated.id ? updated : item));
  }

  /**
   * 重命名：只替换标题。
   * 绝不能按 updatedAt 重排：后端刻意不刷新时间，就是为了让改名不把会话顶到最上面。
   */
  async function rename(conversationId: string, title: string): Promise<AgentConversation | null> {
    const text = title.trim();
    if (!text) return null;
    const updated = await renameAgentConversationApi(conversationId, text);
    if (updated) replaceLocal(updated);
    return updated;
  }

  /**
   * 归档 / 取消归档：显式给目标状态。
   * 归档后该项在当前视图（默认列表）里就不再符合条件，直接移除；
   * 归档视图里取消归档同理。
   */
  async function setArchived(conversationId: string, archived: boolean): Promise<AgentConversation | null> {
    const updated = await archiveAgentConversationApi(conversationId, archived);
    if (updated) {
      const stillVisible = view.value === 'archived' ? updated.archived : !updated.archived;
      if (stillVisible) replaceLocal(updated);
      else removeLocal(conversationId);
    }
    return updated;
  }

  /** 软删：幂等，重复调用同样成功 */
  async function remove(conversationId: string): Promise<boolean> {
    const result = await deleteAgentConversationApi(conversationId);
    if (result?.deleted) removeLocal(conversationId);
    return Boolean(result?.deleted);
  }

  /**
   * 移动到分组：移动后可能不再符合当前筛选。
   * 比如正在看「分组 A」，把会话移到分组 B —— 它就该从当前列表消失。
   */
  async function move(conversationId: string, targetGroupId: string | null): Promise<AgentConversation | null> {
    const updated = await moveAgentConversationApi(conversationId, targetGroupId);
    if (updated) {
      const matchesGroup = !groupId.value || updated.groupId === groupId.value;
      if (matchesGroup) replaceLocal(updated);
      else removeLocal(conversationId);
    }
    return updated;
  }

  /* ─────────────── 分组 ─────────────── */

  async function createGroup(name: string): Promise<AgentConversationGroup | null> {
    const text = name.trim();
    if (!text) return null;
    const created = await createAgentConversationGroupApi(text);
    if (created) groups.value = [...groups.value, created];
    return created;
  }

  async function renameGroup(groupIdToRename: string, name: string): Promise<AgentConversationGroup | null> {
    const text = name.trim();
    if (!text) return null;
    const updated = await renameAgentConversationGroupApi(groupIdToRename, text);
    if (updated) {
      groups.value = groups.value.map((group) => (group.id === updated.id ? updated : group));
    }
    return updated;
  }

  /** 排序：传完整的新顺序（本地先按新顺序渲染，再以后端返回为准） */
  async function reorderGroups(ids: string[]) {
    if (!ids.length) return;
    const byId = new Map(groups.value.map((group) => [group.id, group]));
    const optimistic = ids.map((id) => byId.get(id)).filter((group): group is AgentConversationGroup => !!group);
    if (optimistic.length === groups.value.length) groups.value = optimistic;
    try {
      const result = await reorderAgentConversationGroupsApi(ids);
      groups.value = result.list;
    } catch {
      // 失败就回滚到后端已知顺序
      await loadGroups();
    }
  }

  /**
   * 删除分组：**后端不级联删会话**，组内会话被移回未分组。
   * 本地要跟着把它们的 groupId 清空，否则它们会挂在一个已不存在的分组上。
   */
  async function removeGroup(groupIdToRemove: string): Promise<boolean> {
    const result = await deleteAgentConversationGroupApi(groupIdToRemove);
    if (!result?.deleted) return false;
    groups.value = groups.value.filter((group) => group.id !== result.id);
    const moved = new Set(result.movedConversationIds);
    items.value = items.value.map((item) =>
      moved.has(item.id) || item.groupId === result.id ? { ...item, groupId: null } : item,
    );
    // 正在按该分组筛选：视图需要退出，否则会停在一个空列表上
    if (groupId.value === result.id) await applyFilter({ groupId: '' });
    return true;
  }

  return {
    items,
    total,
    archivedItems,
    visibleItems,
    visibleTotal,
    loading,
    loadMoreLoading,
    opening,
    hasMore,
    groups,
    groupsLoading,
    view,
    groupId,
    refresh,
    loadMore,
    loadGroups,
    applyFilter,
    create,
    open,
    touch,
    prepend,
    removeLocal,
    rename,
    setArchived,
    remove,
    move,
    createGroup,
    renameGroup,
    reorderGroups,
    removeGroup,
  };
}
