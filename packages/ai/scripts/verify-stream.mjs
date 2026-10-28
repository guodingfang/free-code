/**
 * SSE 解析与流式客户端的离线校验：用 Vite 的 ssrLoadModule 直接加载 TS，
 * 用假的 fetch / Response 覆盖分帧、错误与中断路径，不依赖后端。
 *
 * 运行：pnpm --filter @free-code/ai exec node scripts/verify-stream.mjs
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const server = await createServer({
  root,
  configFile: false,
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
});

const { streamAiChatEvents, resolveAiStreamUrl, AiStreamApiError } = await server.ssrLoadModule(
  '/src/stream/chatStream.ts',
);
const { SseBlockParser } = await server.ssrLoadModule('/src/stream/sseParser.ts');

const encoder = new TextEncoder();

const request = {
  scene: 'page_modify',
  message: '把标题改成 Hello',
  context: { pageSchema: { elements: [], elementsMap: {} } },
};

const meta = {
  conversationId: 'c1',
  userMessageId: 'u1',
  assistantMessageId: 'a1',
  scene: 'page_modify',
  model: 'mock',
  promptVersion: 'v1',
  startedAt: '2026-10-27T00:00:00.000Z',
  resultTrusted: false,
};

const done = {
  conversationId: 'c1',
  messageId: 'a1',
  finishReason: 'stop',
  content: '{"type":"full"}',
  result: {
    type: 'full',
    schema: { elements: [], elementsMap: {} },
    explanation: '改好了',
    warnings: [],
    parseOk: true,
    validated: false,
  },
  truncated: false,
  model: 'mock',
  upstreamModel: null,
};

function frame(event, data) {
  const payload = typeof data === 'string' ? data : JSON.stringify(data);
  return `event: ${event}\ndata: ${payload}\n\n`;
}

function streamResponse(chunks, { onSignal, contentType = 'text/event-stream' } = {}) {
  return async (_url, init) => {
    const body = new ReadableStream({
      start(controller) {
        for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
        controller.close();
      },
      cancel() {},
    });
    if (onSignal) onSignal(init.signal);
    return new Response(body, {
      status: 200,
      headers: { 'content-type': contentType },
    });
  };
}

/** 一直保持打开、只能被 signal 打断的流 */
function hangingResponse(prefixChunks) {
  return async (_url, init) => {
    const body = new ReadableStream({
      start(controller) {
        for (const chunk of prefixChunks) controller.enqueue(encoder.encode(chunk));
        init.signal.addEventListener('abort', () => {
          controller.error(new DOMException('Aborted', 'AbortError'));
        });
      },
    });
    return new Response(body, {
      status: 200,
      headers: { 'content-type': 'text/event-stream' },
    });
  };
}

async function collect(iterable) {
  const events = [];
  for await (const event of iterable) events.push(event);
  return events;
}

const tests = [];
function test(name, run) {
  tests.push({ name, run });
}

// ---------------------------------------------------------------------------

test('resolveAiStreamUrl 不会重复 /api', () => {
  assert.equal(resolveAiStreamUrl('/api'), '/api/ai/chat/stream');
  assert.equal(resolveAiStreamUrl('/api/'), '/api/ai/chat/stream');
  assert.equal(resolveAiStreamUrl('http://localhost:8080'), 'http://localhost:8080/api/ai/chat/stream');
  assert.equal(resolveAiStreamUrl('http://localhost:8080/api'), 'http://localhost:8080/api/ai/chat/stream');
  assert.equal(resolveAiStreamUrl(''), '/api/ai/chat/stream');
});

test('完整事件序列可按顺序解析', async () => {
  const fetchImpl = streamResponse([
    frame('meta', meta),
    frame('reasoning', { content: '想一想' }),
    frame('delta', { content: '{"a":' }),
    frame('delta', { content: '1}' }),
    frame('ping', {}),
    frame('done', done),
  ]);
  const events = await collect(streamAiChatEvents(request, { accessToken: 't', fetchImpl }));
  assert.deepEqual(
    events.map((event) => event.type),
    ['meta', 'reasoning', 'delta', 'delta', 'ping', 'done'],
  );
  assert.equal(events[1].data.content, '想一想');
  assert.equal(events[5].data.result.parseOk, true);
});

test('逐字符 chunk + 拆开的 CRLF 仍能分帧', async () => {
  const text = `: keepalive\r\n\r\n${frame('meta', meta)}${frame('delta', { content: '你好' })}${frame('done', done)}`;
  const chunks = Array.from(text);
  const events = await collect(streamAiChatEvents(request, { accessToken: 't', fetchImpl: streamResponse(chunks) }));
  assert.deepEqual(
    events.map((event) => event.type),
    ['meta', 'delta', 'done'],
  );
  assert.equal(events[1].data.content, '你好');
});

test('未知事件与注释行被忽略', async () => {
  const fetchImpl = streamResponse([
    ': ping\n\n',
    frame('future-event', { whatever: true }),
    frame('meta', meta),
    frame('done', done),
  ]);
  const events = await collect(streamAiChatEvents(request, { accessToken: 't', fetchImpl }));
  assert.deepEqual(
    events.map((event) => event.type),
    ['meta', 'done'],
  );
});

test('流结束没有结尾空行时 flush 仍能产出 done', async () => {
  const fetchImpl = streamResponse([frame('meta', meta), `event: done\ndata: ${JSON.stringify(done)}`]);
  const events = await collect(streamAiChatEvents(request, { accessToken: 't', fetchImpl }));
  assert.equal(events.at(-1).type, 'done');
});

test('流前业务失败按 preflight 抛出', async () => {
  const fetchImpl = async () =>
    new Response(JSON.stringify({ code: 1200, message: 'AI 服务繁忙，请稍后重试', data: null }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  await assert.rejects(
    () => collect(streamAiChatEvents(request, { accessToken: 't', fetchImpl })),
    (error) => {
      assert.ok(error instanceof AiStreamApiError);
      assert.equal(error.stage, 'preflight');
      assert.equal(error.code, 1200);
      assert.equal(error.retryable, true);
      assert.match(error.message, /繁忙/);
      return true;
    },
  );
});

test('HTTP 500 按 preflight 抛出且可重试', async () => {
  const fetchImpl = async () => new Response('boom', { status: 500, headers: { 'content-type': 'text/plain' } });
  await assert.rejects(
    () => collect(streamAiChatEvents(request, { accessToken: 't', fetchImpl })),
    (error) => {
      assert.equal(error.stage, 'preflight');
      assert.equal(error.status, 500);
      assert.equal(error.retryable, true);
      return true;
    },
  );
});

test('SSE error 事件立即终止并带上 partial', async () => {
  const fetchImpl = streamResponse([
    frame('meta', meta),
    frame('delta', { content: '部分' }),
    frame('error', { code: 1200, message: 'AI 服务繁忙，请稍后重试', retryable: true, partial: true }),
  ]);
  await assert.rejects(
    () => collect(streamAiChatEvents(request, { accessToken: 't', fetchImpl })),
    (error) => {
      assert.equal(error.stage, 'stream');
      assert.equal(error.code, 1200);
      assert.equal(error.retryable, true);
      assert.equal(error.partial, true);
      assert.equal(error.conversationId, 'c1');
      return true;
    },
  );
});

test('事件 JSON 损坏按 parse 抛出', async () => {
  const fetchImpl = streamResponse([frame('meta', meta), 'event: delta\ndata: {not-json}\n\n']);
  await assert.rejects(
    () => collect(streamAiChatEvents(request, { accessToken: 't', fetchImpl })),
    (error) => {
      assert.equal(error.stage, 'parse');
      return true;
    },
  );
});

test('主动 abort 落到 aborted，不当作错误', async () => {
  const controller = new AbortController();
  const fetchImpl = hangingResponse([frame('meta', meta)]);
  const iterator = streamAiChatEvents(request, {
    accessToken: 't',
    fetchImpl,
    signal: controller.signal,
  });
  await assert.rejects(
    async () => {
      const events = [];
      for await (const event of iterator) {
        events.push(event);
        controller.abort();
      }
      return events;
    },
    (error) => {
      assert.equal(error.stage, 'aborted');
      assert.equal(error.code, 0);
      return true;
    },
  );
});

test('空闲超时落到 timeout 且标记 truncated', async () => {
  const fetchImpl = hangingResponse([frame('meta', meta)]);
  await assert.rejects(
    () => collect(streamAiChatEvents(request, { accessToken: 't', fetchImpl, idleTimeoutMs: 40 })),
    (error) => {
      assert.equal(error.stage, 'timeout');
      assert.equal(error.truncated, true);
      assert.equal(error.retryable, true);
      return true;
    },
  );
});

test('只有 [DONE] 时按截断错误处理', async () => {
  const fetchImpl = streamResponse([frame('meta', meta), 'data: [DONE]\n\n']);
  await assert.rejects(
    () => collect(streamAiChatEvents(request, { accessToken: 't', fetchImpl })),
    (error) => {
      assert.equal(error.truncated, true);
      assert.match(error.message, /结束标记/);
      return true;
    },
  );
});

test('缺少 token 时不发请求，直接配置错误', async () => {
  let called = false;
  const fetchImpl = async () => {
    called = true;
    return new Response('');
  };
  await assert.rejects(
    () => collect(streamAiChatEvents(request, { accessToken: '  ', fetchImpl })),
    (error) => {
      assert.equal(error.stage, 'configuration');
      assert.equal(error.code, 1002);
      return true;
    },
  );
  assert.equal(called, false);
});

test('SseBlockParser 的 flush 处理孤立的 \\r 结尾', () => {
  const parser = new SseBlockParser();
  const blocks = parser.push('event: delta\ndata: {"content":"x"}\r');
  assert.equal(blocks.length, 0);
  const rest = parser.flush();
  assert.equal(rest.length, 1);
  assert.equal(rest[0].event, 'delta');
  assert.equal(rest[0].data, '{"content":"x"}');
});

// ---------------------------------------------------------------------------

let failed = 0;
try {
  for (const { name, run } of tests) {
    try {
      await run();
      console.log(`ok   ${name}`);
    } catch (error) {
      failed += 1;
      console.error(`FAIL ${name}`);
      console.error(error);
    }
  }
} finally {
  await server.close();
}

if (failed) {
  console.error(`\n${failed}/${tests.length} 个用例失败`);
  process.exitCode = 1;
} else {
  console.log(`\n${tests.length} 个用例全部通过`);
}
