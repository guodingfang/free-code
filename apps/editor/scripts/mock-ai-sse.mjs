/**
 * AI 后端假服务：本地联调 / CDP E2E 用，不连真实网关。
 *
 * 启动：
 *   node scripts/mock-ai-sse.mjs
 *   $env:VITE_BASE_URL='http://localhost:9099/api'; pnpm --filter editor dev
 *
 * 用 prompt 关键字切换异常路径：
 *   业务错误 → 流开始前返回 JSON code=1200
 *   SSE错误  → 先 meta 再 error 事件
 *   截断     → meta + 正文后直接断流（没有 done）
 *   原文     → parseOk=false，只有 content 原文
 *   长流     → 每 80ms 一段，持续约 20s，用来验证停止
 */
import { createServer } from 'node:http';

const PORT = 9099;
const API_PREFIX = '/api';

const nowIso = () => new Date().toISOString();
const localIso = () => {
  const date = new Date();
  const pad = (value, size = 2) => String(value).padStart(size, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(
    date.getMinutes(),
  )}:${pad(date.getSeconds())}.${pad(date.getMilliseconds(), 3)}`;
};

const conversations = [
  {
    id: 'conv-seed',
    title: '历史会话示例',
    scene: 'page_generate',
    pageId: null,
    lastMessagePreview: '新增了标题与说明文字',
    messageCount: 2,
    promptTokens: 120,
    completionTokens: 80,
    totalTokens: 200,
    createdAt: localIso(),
    updatedAt: localIso(),
    lastMessageAt: localIso(),
  },
];

const conversationMessages = {
  'conv-seed': [
    {
      id: 'msg-seed-user',
      role: 'user',
      scene: 'page_generate',
      content: '帮我搭一个简单的页面',
      explanation: null,
      status: 'final',
      model: 'mock',
      upstreamModel: null,
      promptVersion: 'mock',
      finishReason: null,
      promptTokens: 10,
      completionTokens: 0,
      totalTokens: 10,
      usageEstimated: true,
      schemaHash: null,
      resultSchemaBytes: 0,
      resultType: null,
      truncated: false,
      reasoningChars: 0,
      errorCode: null,
      errorMessage: null,
      createdAt: localIso(),
      completedAt: null,
    },
    {
      id: 'msg-seed-assistant',
      role: 'assistant',
      scene: 'page_generate',
      content: '{"elements":[],"elementsMap":{}}',
      explanation: '新增了标题与说明文字。',
      status: 'final',
      model: 'mock',
      upstreamModel: null,
      promptVersion: 'mock',
      finishReason: 'stop',
      promptTokens: 10,
      completionTokens: 20,
      totalTokens: 30,
      usageEstimated: true,
      schemaHash: 'mockhash',
      resultSchemaBytes: 40,
      resultType: 'full',
      truncated: false,
      reasoningChars: 120,
      errorCode: null,
      errorMessage: null,
      createdAt: localIso(),
      completedAt: localIso(),
    },
  ],
};

function readBody(request) {
  return new Promise((resolve) => {
    const chunks = [];
    request.on('data', (chunk) => chunks.push(chunk));
    request.on('end', () => {
      const text = Buffer.concat(chunks).toString('utf8');
      if (!text) return resolve({});
      try {
        resolve(JSON.parse(text));
      } catch {
        resolve({});
      }
    });
  });
}

function setCors(response) {
  response.setHeader('Access-Control-Allow-Origin', '*');
  response.setHeader('Access-Control-Allow-Headers', 'authorization, content-type');
  response.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
}

function sendJson(response, payload, status = 200) {
  setCors(response);
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(payload));
}

const ok = (data) => ({ code: 0, data, message: '成功' });
const fail = (code, message) => ({ code, data: null, message });

function aiConfig() {
  return {
    enabled: true,
    reason: null,
    provider: 'mock',
    defaultModel: 'mock-model',
    models: ['mock-model'],
    scenes: [
      { code: 'page_generate', name: '页面生成', model: 'mock-model', jsonMode: true },
      { code: 'page_modify', name: '页面修改', model: 'mock-model', jsonMode: true },
    ],
    stream: { heartbeatSeconds: 15, timeoutSeconds: 180 },
    limits: { maxInputChars: 60000, maxContextBytes: 131072, dailyRequests: 200, dailyTokens: 2000000 },
  };
}

function buildSchema(pageId) {
  return {
    pageId: pageId || 'mock-page',
    pageName: 'AI 生成页面',
    config: {},
    events: [],
    apis: {},
    variables: [],
    dicts: [],
    elements: [{ id: 'ai_root' }],
    elementsMap: {
      ai_root: {
        id: 'ai_root',
        type: 'Div',
        name: '容器',
        children: ['ai_title', 'ai_text'],
        config: { props: { style: { padding: '16px' } } },
      },
      ai_title: {
        id: 'ai_title',
        type: 'Title',
        name: '标题',
        config: { props: { text: 'AI 生成的标题' } },
      },
      ai_text: {
        id: 'ai_text',
        type: 'Text',
        name: '文本',
        config: { props: { text: '这是 AI 生成的页面内容，应用后可以继续编辑。' } },
      },
    },
  };
}

function startSse(request, response, body) {
  const message = String(body.message || '');
  const conversationId = body.conversationId || `conv-${Date.now().toString(36)}`;
  const scene = body.scene || 'page_generate';
  const pageId = body.pageId || body.context?.pageSchema?.pageId || 'mock-page';

  // 流开始前的业务失败：普通 JSON 信封
  if (message.includes('业务错误')) {
    sendJson(response, fail(1200, 'AI 未启用（mock）'));
    return;
  }
  if (body.conversationId === 'missing-conv') {
    sendJson(response, fail(1100, '会话不存在或非本人（mock）'));
    return;
  }

  setCors(response);
  response.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  });

  let closed = false;
  const timers = new Set();
  const later = (delay, runner) => {
    const timer = setTimeout(() => {
      timers.delete(timer);
      if (!closed) runner();
    }, delay);
    timers.add(timer);
  };
  const send = (event, data) => {
    if (closed) return;
    response.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };
  const finish = () => {
    closed = true;
    timers.forEach((timer) => clearTimeout(timer));
    timers.clear();
    response.end();
  };
  request.on('close', finish);

  const assistantMessageId = `assistant-${Date.now().toString(36)}`;
  send('meta', {
    conversationId,
    userMessageId: `user-${Date.now().toString(36)}`,
    assistantMessageId,
    scene,
    model: 'mock-model',
    promptVersion: 'mock',
    startedAt: nowIso(),
    resultTrusted: false,
  });

  const reasoning = ['先分析页面结构。', '再生成需要的组件与配置。', '最后检查插槽与层级。'];
  const explanation = '新增了标题与说明文字，并放进了容器。';
  const schema = buildSchema(pageId);

  // SSE 中途失败：meta 之后才报错
  if (message.includes('SSE错误')) {
    later(120, () => send('reasoning', { content: reasoning[0] }));
    later(260, () => {
      send('error', { code: 5000, message: '上游模型异常（mock）', retryable: true, partial: true, conversationId });
      finish();
    });
    return;
  }

  reasoning.forEach((text, index) => later(80 + index * 80, () => send('reasoning', { content: text })));

  if (message.includes('截断')) {
    later(500, () => send('delta', { content: '{"elements":[{"id":"ai_root"}' }));
    later(760, () => finish());
    return;
  }

  if (message.includes('原文')) {
    later(520, () => {
      send('done', {
        conversationId,
        messageId: assistantMessageId,
        finishReason: 'stop',
        content: '模型输出了无法解析的内容（mock）',
        result: {
          type: 'raw',
          parseOk: false,
          validated: false,
          content: '模型输出了无法解析的内容（mock）\n不是 JSON，只有原文。',
        },
        usage: { promptTokens: 10, completionTokens: 20, totalTokens: 30, estimated: true },
        durationMs: 520,
        truncated: false,
        reasoningChars: reasoning.join('').length,
      });
      finish();
    });
    return;
  }

  if (message.includes('长流')) {
    let index = 0;
    const tick = () => {
      if (closed) return;
      if (index >= 200) {
        send('done', {
          conversationId,
          messageId: assistantMessageId,
          finishReason: 'stop',
          content: '',
          result: { type: 'full', schema, explanation, warnings: [], parseOk: true, validated: false },
          usage: { promptTokens: 10, completionTokens: 20, totalTokens: 30, estimated: true },
          durationMs: 16000,
          truncated: false,
        });
        finish();
        return;
      }
      send('delta', { content: '正在生成页面结构… ' });
      index += 1;
      later(80, tick);
    };
    later(400, tick);
    return;
  }

  const chunks = ['正在生成', '页面结构，', '请稍候…'];
  chunks.forEach((text, index) => later(420 + index * 120, () => send('delta', { content: text })));
  later(760, () => send('ping', {}));
  later(900, () => {
    send('done', {
      conversationId,
      messageId: assistantMessageId,
      finishReason: 'stop',
      content: JSON.stringify(schema),
      result: { type: 'full', schema, explanation, warnings: [], parseOk: true, validated: false },
      usage: { promptTokens: 120, completionTokens: 80, totalTokens: 200, estimated: true },
      durationMs: 900,
      truncated: false,
      reasoningChars: reasoning.join('').length,
      model: 'mock-model',
    });
    // 新会话写进列表，便于验证「首条消息后历史栏出现该会话」
    if (!conversations.some((item) => item.id === conversationId)) {
      conversations.unshift({
        id: conversationId,
        title: message.slice(0, 20) || '新会话',
        scene,
        pageId,
        lastMessagePreview: explanation,
        messageCount: 2,
        promptTokens: 120,
        completionTokens: 80,
        totalTokens: 200,
        createdAt: localIso(),
        updatedAt: localIso(),
        lastMessageAt: localIso(),
      });
      conversationMessages[conversationId] = [
        {
          id: `user-${assistantMessageId}`,
          role: 'user',
          scene,
          content: message,
          explanation: null,
          status: 'final',
          model: 'mock-model',
          upstreamModel: null,
          promptVersion: 'mock',
          finishReason: null,
          promptTokens: 10,
          completionTokens: 0,
          totalTokens: 10,
          usageEstimated: true,
          schemaHash: null,
          resultSchemaBytes: 0,
          resultType: null,
          truncated: false,
          reasoningChars: 0,
          errorCode: null,
          errorMessage: null,
          createdAt: localIso(),
          completedAt: null,
        },
        {
          id: assistantMessageId,
          role: 'assistant',
          scene,
          content: JSON.stringify(schema),
          explanation,
          status: 'final',
          model: 'mock-model',
          upstreamModel: null,
          promptVersion: 'mock',
          finishReason: 'stop',
          promptTokens: 120,
          completionTokens: 80,
          totalTokens: 200,
          usageEstimated: true,
          schemaHash: 'mockhash',
          resultSchemaBytes: 1024,
          resultType: 'full',
          truncated: false,
          reasoningChars: reasoning.join('').length,
          errorCode: null,
          errorMessage: null,
          createdAt: localIso(),
          completedAt: localIso(),
        },
      ];
    }
    finish();
  });
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url || '/', `http://localhost:${PORT}`);
  const path = url.pathname.startsWith(API_PREFIX) ? url.pathname.slice(API_PREFIX.length) : url.pathname;

  setCors(response);
  if (request.method === 'OPTIONS') {
    response.writeHead(204);
    response.end();
    return;
  }

  if (request.method === 'GET' && path === '/ai/config') {
    sendJson(response, ok(aiConfig()));
    return;
  }

  // 编辑器启动时会按 localStorage 里的 token 反查用户；拿不到就会登出，AI 入口随之禁用
  if (request.method === 'GET' && path === '/auth/user') {
    sendJson(
      response,
      ok({
        user: { id: 'mock-user', username: 'mock', nickname: 'Mock 用户', roleIds: [] },
        permissions: ['*'],
      }),
    );
    return;
  }

  if (request.method === 'POST' && path === '/auth/logout') {
    sendJson(response, ok(null));
    return;
  }

  if (request.method === 'POST' && path === '/ai/conversations/list') {
    const body = await readBody(request);
    const page = Number(body.page) || 1;
    const pageSize = Math.min(Number(body.pageSize) || 20, 100);
    const start = (page - 1) * pageSize;
    sendJson(response, ok({ list: conversations.slice(start, start + pageSize), total: conversations.length }));
    return;
  }

  if (request.method === 'GET' && path === '/ai/conversations/detail') {
    const id = url.searchParams.get('id') || '';
    const conversation = conversations.find((item) => item.id === id);
    if (!conversation) {
      sendJson(response, fail(1100, '会话不存在或非本人（mock）'));
      return;
    }
    sendJson(
      response,
      ok({
        conversation,
        messages: conversationMessages[id] || [],
        hasMore: false,
      }),
    );
    return;
  }

  if (request.method === 'POST' && path === '/ai/conversations/rename') {
    const body = await readBody(request);
    const target = conversations.find((item) => item.id === body.id);
    if (target && typeof body.title === 'string' && body.title.trim()) target.title = body.title.trim();
    sendJson(response, ok(null));
    return;
  }

  if (request.method === 'POST' && path === '/ai/conversations/delete') {
    const body = await readBody(request);
    const index = conversations.findIndex((item) => item.id === body.id);
    if (index >= 0) conversations.splice(index, 1);
    sendJson(response, ok(null));
    return;
  }

  if (request.method === 'POST' && path === '/ai/chat/stream') {
    const authorization = request.headers.authorization || '';
    const body = await readBody(request);
    if (!authorization.startsWith('Bearer ')) {
      sendJson(response, fail(1002, '未认证（mock）'));
      return;
    }
    startSse(request, response, body);
    return;
  }

  sendJson(response, fail(1100, `mock 未实现：${request.method} ${path}`), 404);
});

server.listen(PORT, () => {
  console.log(`[mock-ai] http://localhost:${PORT}${API_PREFIX}`);
});
