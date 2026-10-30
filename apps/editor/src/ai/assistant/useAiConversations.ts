/**
 * 会话历史：列表映射、分页、改名/删除、详情回填。
 *
 * 后端时间字段是服务器本地时间（不带时区），分组只按字符串前缀比日期，不做 UTC 解析。
 */
import { computed, ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { useUserStore } from '@free-code/store';
import type { AiChatMessage } from '@free-code/ai';
import type { AiConversationItem } from '@free-code/ai';
import {
  deleteAiConversationApi,
  getAiConversationDetailApi,
  listAiConversationsApi,
  renameAiConversationApi,
  type AiApi,
} from '@/api';

const PAGE_SIZE = 20;

function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** 服务器时间字符串形如 `2026-10-26T17:20:12.715`：截前 10 位就是服务器本地日期 */
function groupOf(lastMessageAt: string): string {
  const key = (lastMessageAt || '').slice(0, 10);
  if (!key) return '更早';
  const today = new Date();
  if (key === formatLocalDate(today)) return '今天';
  const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);
  if (key === formatLocalDate(yesterday)) return '昨天';
  return '更早';
}

function toConversationItem(conversation: AiApi.Conversation): AiConversationItem {
  return {
    id: conversation.id,
    label: conversation.title || conversation.lastMessagePreview || '未命名会话',
    group: groupOf(conversation.lastMessageAt),
  };
}

/** 历史消息的正文：优先 explanation；缺失时截断模型原始输出（历史接口不返回 result） */
function historyContent(message: AiApi.AiMessage): string {
  if (message.role === 'user') return message.content;
  if (message.explanation) return message.explanation;
  const raw = (message.content || '').trim();
  if (!raw) return message.status === 'cancelled' ? '已停止生成' : '';
  try {
    const parsed = JSON.parse(raw) as { explanation?: unknown; result?: { explanation?: unknown } };
    const explanation = parsed?.explanation ?? parsed?.result?.explanation;
    if (typeof explanation === 'string' && explanation.trim()) return explanation;
  } catch {
    // 不是 JSON，按原文截断
  }
  return raw.length > 200 ? `${raw.slice(0, 200)}…` : raw;
}

/** 后端历史消息 → AiChat 消息。历史消息一律不允许应用（拿不到可信 schema） */
export function toHistoryMessage(message: AiApi.AiMessage): AiChatMessage {
  const status: AiChatMessage['status'] =
    message.role === 'assistant'
      ? message.status === 'failed'
        ? 'error'
        : message.status === 'cancelled'
          ? 'cancelled'
          : 'done'
      : 'done';
  return {
    id: message.id,
    role: message.role,
    content: historyContent(message),
    status,
    historical: true,
    reasoningChars: message.reasoningChars || 0,
    ...(status === 'error' ? { error: message.errorMessage || '生成失败', errorRetryable: false } : {}),
  };
}

export function useAiConversations() {
  const userStore = useUserStore();
  const list = ref<AiApi.Conversation[]>([]);
  const total = ref(0);
  const page = ref(1);
  const loading = ref(false);
  const loadMoreLoading = ref(false);

  const items = computed<AiConversationItem[]>(() => list.value.map(toConversationItem));
  const hasMore = computed(() => list.value.length < total.value);

  async function fetchPage(nextPage: number, append: boolean) {
    const result = await listAiConversationsApi({ page: nextPage, pageSize: PAGE_SIZE });
    total.value = result.total;
    page.value = nextPage;
    list.value = append ? [...list.value, ...result.list] : result.list;
  }

  /** 打开面板 / 切换页面时重新拉第一页 */
  async function refresh() {
    // 未登录时列表接口只会 401，弹一条无意义的错误提示；面板本身已按 disabledReason 禁用输入
    if (!userStore.isLogin) return;
    if (loading.value) return;
    loading.value = true;
    try {
      await fetchPage(1, false);
    } catch {
      // 失败提示由 requestClient 拦截器统一给出，这里保留已有列表
    } finally {
      loading.value = false;
    }
  }

  async function loadMore() {
    if (!hasMore.value || loading.value || loadMoreLoading.value) return;
    loadMoreLoading.value = true;
    try {
      await fetchPage(page.value + 1, true);
    } catch {
      // 失败提示由 requestClient 拦截器统一给出
    } finally {
      loadMoreLoading.value = false;
    }
  }

  /** 拉取详情并映射消息；会话已被删除（1100）时返回 null，由调用方清理当前会话 */
  async function openConversation(
    conversationId: string,
  ): Promise<{ conversation: AiApi.Conversation; messages: AiChatMessage[]; hasMore: boolean } | null> {
    const detail = await getAiConversationDetailApi(conversationId);
    if (!detail) return null;
    return {
      conversation: detail.conversation,
      messages: (detail.messages || []).map(toHistoryMessage),
      hasMore: Boolean(detail.hasMore),
    };
  }

  async function renameConversation(conversationId: string): Promise<boolean> {
    const current = list.value.find((item) => item.id === conversationId);
    try {
      const { value } = await ElMessageBox.prompt('请输入新的会话名称', '重命名会话', {
        inputValue: current?.title || '',
        inputPlaceholder: '1–100 个字符',
        confirmButtonText: '保存',
        cancelButtonText: '取消',
        inputValidator: (input: string) => {
          const title = (input || '').trim();
          if (!title) return '会话名称不能为空';
          if (title.length > 100) return '会话名称不能超过 100 个字符';
          return true;
        },
      });
      const title = String(value || '').trim();
      if (!title) return false;
      await renameAiConversationApi(conversationId, title);
      const target = list.value.find((item) => item.id === conversationId);
      if (target) target.title = title;
      return true;
    } catch {
      // 取消（'cancel' / 'close'）与接口失败都不改本地状态
      return false;
    }
  }

  async function removeConversation(conversationId: string): Promise<boolean> {
    try {
      await ElMessageBox.confirm('删除后该会话不再展示，确定删除吗？', '删除会话', {
        type: 'warning',
        confirmButtonText: '删除',
        cancelButtonText: '取消',
      });
    } catch {
      return false;
    }
    try {
      await deleteAiConversationApi(conversationId);
      list.value = list.value.filter((item) => item.id !== conversationId);
      total.value = Math.max(0, total.value - 1);
      ElMessage.success('会话已删除');
      return true;
    } catch {
      return false;
    }
  }

  return {
    items,
    loading,
    hasMore,
    loadMoreLoading,
    refresh,
    loadMore,
    openConversation,
    renameConversation,
    removeConversation,
  };
}
