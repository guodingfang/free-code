import { computed, defineComponent, PropType, reactive, ref } from 'vue';
import { ConfigProvider, BubbleList, XSender } from 'vue-element-plus-x';
import { ElAvatar } from 'element-plus';
import { ChatDotRound, UserFilled } from '@element-plus/icons-vue';
import { css } from '@emotion/css';
import type { AiChatMessage, AiChatRequest } from '../types';
import { mockRequest } from '../mock';

let uid = 0;

/** 读取 ReadableStream 并逐段回调文本 */
async function consumeStream(
  stream: ReadableStream<Uint8Array>,
  onChunk: (text: string) => void,
  signal: AbortSignal,
): Promise<void> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  const handleAbort = () => {
    reader.cancel().catch(() => {});
  };
  signal.addEventListener('abort', handleAbort, { once: true });
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done || signal.aborted) break;
      onChunk(decoder.decode(value, { stream: true }));
    }
    onChunk(decoder.decode());
  } finally {
    signal.removeEventListener('abort', handleAbort);
    reader.releaseLock();
  }
}

const wrapCss = css({
  display: 'flex',
  flexDirection: 'column',
  width: '100%',
  height: '100%',
  overflow: 'hidden',
});

const listCss = css({
  flex: 1,
  minHeight: 0,
  // padding: '20px 20px 0 20px',
  boxSizing: 'border-box',
});

// 气泡内容默认不保留换行，这里通过 content 插槽保留 \n 换行
const contentCss = css({
  whiteSpace: 'pre-wrap',
  wordBreak: 'break-word',
});

const senderWrapCss = css({
  flexShrink: 0,
  padding: '12px 16px',
  borderTop: '1px solid var(--elx-border-color, var(--el-border-color, #dcdfe6))',
});

export default defineComponent({
  name: 'AiChat',
  props: {
    request: { type: Function as PropType<AiChatRequest>, default: undefined },
    placeholder: { type: String, default: '请输入你的问题，回车发送' },
    userAvatar: { type: String, default: '' },
    assistantAvatar: { type: String, default: '' },
    maxHeight: { type: String, default: '' },
  },
  emits: ['submit', 'finish'],
  setup(props, { emit }) {
    const messages = ref<AiChatMessage[]>([]);
    const senderRef = ref<InstanceType<typeof XSender>>();
    const loading = ref(false);
    let abortController: AbortController | null = null;

    // 映射为 BubbleList 需要的列表项（placement 决定气泡左右）
    const list = computed(() =>
      messages.value.map((message) => ({
        id: message.id,
        content: message.content,
        placement: (message.role === 'user' ? 'end' : 'start') as 'start' | 'end',
        avatar: message.avatar,
        loading: message.loading,
      })),
    );

    const runRequest = async (content: string) => {
      const request = props.request || mockRequest;
      const assistant = reactive<AiChatMessage>({
        id: `a${++uid}`,
        role: 'assistant',
        content: '',
        avatar: props.assistantAvatar || undefined,
        loading: true,
      });
      messages.value.push(assistant);
      loading.value = true;
      abortController = new AbortController();

      try {
        const result = await request(content, abortController.signal);
        if (typeof result === 'string') {
          assistant.loading = false;
          assistant.content = result;
        } else {
          await consumeStream(
            result,
            (chunk) => {
              // 首个 chunk 到达即结束 loading，让流式内容立即可见
              assistant.loading = false;
              assistant.content += chunk;
            },
            abortController.signal,
          );
        }
      } catch (error) {
        if ((error as Error)?.name !== 'AbortError') {
          assistant.loading = false;
          assistant.content = assistant.content || `请求失败：${(error as Error)?.message || '未知错误'}`;
        }
      } finally {
        assistant.loading = false;
        loading.value = false;
        abortController = null;
        emit('finish', assistant.content);
      }
    };

    const onSubmit = () => {
      if (loading.value) return;
      const model = senderRef.value?.getModelValue();
      const text = model?.text.trim();
      if (!text) return;
      messages.value.push({ id: `u${++uid}`, role: 'user', content: text, avatar: props.userAvatar || undefined });
      senderRef.value?.clear();
      emit('submit', text);
      runRequest(text);
    };
    return () => (
      <div class={wrapCss}>
        <BubbleList
          class={css(listCss, {
            '.elx-bubble-list__list': {
              paddingBottom: '20px',
              boxSizing: 'border-box',
            },
          })}
          list={list.value}
          autoScroll
          virtual={false}
          maxHeight={props.maxHeight}
          v-slots={{
            avatar: ({ item }: { item: { avatar?: string; placement?: 'start' | 'end' } }) =>
              item.avatar ? (
                <ElAvatar src={item.avatar} size={32} />
              ) : (
                <ElAvatar size={32} icon={item.placement === 'end' ? UserFilled : ChatDotRound} />
              ),
            content: ({ item }: { item: { content: string } }) => <span class={contentCss}>{item.content}</span>,
          }}
        />
        <div class={senderWrapCss}>
          <XSender
            ref={senderRef}
            class={css({
              '--chat-text': 'var(--foreground-color)',
            })}
            placeholder={props.placeholder}
            loading={loading.value}
            onSubmit={onSubmit}
          />
        </div>
      </div>
    );
  },
});
