import type { AiChatRequest } from './types';

const encoder = new TextEncoder();

/** 根据用户输入拼接一段内置的 mock 回复 */
function buildMockReply(content: string): string {
  const question = content.trim().replace(/\s+/g, ' ').slice(0, 80);
  return [
    `你好，我收到了你的问题：「${question}」。`,
    '',
    '这是内置的 mock 流式回复，用于在未接入真实大模型接口时预览对话效果。',
    '',
    '你可以通过 `request` 属性传入自定义请求函数（返回 `Promise<string>` 或 `ReadableStream`），',
    '从而对接任意后端的大模型或 SSE 接口。',
  ].join('\n');
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * 内置 mock：以 ReadableStream 流式返回预设文案，
 * 与真实 SSE 接口走完全相同的渲染路径。
 */
export const mockRequest: AiChatRequest = (content, signal) => {
  const reply = buildMockReply(content);
  const characters = Array.from(reply);

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      let position = 0;
      while (position < characters.length) {
        if (signal.aborted) {
          controller.close();
          return;
        }
        // 每次吐出 2 个字符，模拟逐字流式输出
        controller.enqueue(encoder.encode(characters.slice(position, position + 2).join('')));
        position += 2;
        await sleep(24);
      }
      controller.close();
    },
    cancel() {
      // 取消时无需额外清理
    },
  });
};
