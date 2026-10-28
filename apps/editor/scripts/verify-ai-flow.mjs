/**
 * AI 端到端（无 UI）联调：真实 SSE 客户端 → 假后端 → 入站归一化。
 *
 * 覆盖：正常流的事件顺序、done 结果归一化、流前业务错误、raw 结果、1100 会话失效。
 *
 * 运行：pnpm --filter editor exec node scripts/verify-ai-flow.mjs
 */
import assert from 'node:assert/strict';
import net from 'node:net';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = path.resolve(root, '../..');
const internalRequire = createRequire(path.resolve(repoRoot, 'packages/internal/vite-config/package.json'));
const vueJsx = internalRequire('@vitejs/plugin-vue-jsx').default;

const MOCK_BASE = 'http://localhost:9099/api';

function waitForPort(port, timeoutMs = 8000) {
  const startedAt = Date.now();
  return new Promise((resolve, reject) => {
    const probe = () => {
      const socket = net.connect({ port, host: '127.0.0.1' });
      socket.once('connect', () => {
        socket.destroy();
        resolve();
      });
      socket.once('error', () => {
        socket.destroy();
        if (Date.now() - startedAt > timeoutMs) reject(new Error(`端口 ${port} 等待超时`));
        else setTimeout(probe, 120);
      });
    };
    probe();
  });
}

async function isMockRunning() {
  try {
    const response = await fetch(`${MOCK_BASE}/ai/config`);
    return response.ok;
  } catch {
    return false;
  }
}

const mockProcess = (await isMockRunning())
  ? null
  : spawn(process.execPath, [path.resolve(root, 'scripts/mock-ai-sse.mjs')], { stdio: 'ignore' });

if (mockProcess) await waitForPort(9099);

const server = await createServer({
  root,
  configFile: false,
  plugins: [vueJsx()],
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
  resolve: { alias: { '@': path.resolve(root, 'src') } },
  ssr: { noExternal: [/@free-code\//] },
});

const { prepareAiPageSchema } = await server.ssrLoadModule('/src/ai/pageSchema.ts');
const streamModulePath = path.resolve(repoRoot, 'packages/ai/src/stream/chatStream.ts').replace(/\\/g, '/');
const { streamAiChatEvents } = await server.ssrLoadModule(`/@fs/${streamModulePath}`);

const context = {
  pageId: 'p1',
  pageName: '测试页面',
  currentElements: [],
  currentElementsMap: {},
  currentApis: {},
};

async function collect(request, options = {}) {
  const events = [];
  try {
    for await (const event of streamAiChatEvents(request, {
      accessToken: 'mock',
      apiBaseURL: MOCK_BASE,
      idleTimeoutMs: 10_000,
      ...options,
    })) {
      events.push(event);
    }
    return { events, error: null };
  } catch (error) {
    return { events, error };
  }
}

const tests = [];
const test = (name, run) => tests.push({ name, run });

test('正常流：meta → reasoning → delta → ping → done', async () => {
  const { events, error } = await collect({
    scene: 'page_generate',
    message: '生成页面',
    context: { pageSchema: { pageId: 'p1' } },
  });
  assert.equal(error, null);
  assert.equal(events[0].type, 'meta');
  assert.ok(events.some((event) => event.type === 'reasoning'));
  assert.ok(events.some((event) => event.type === 'delta'));
  assert.ok(events.some((event) => event.type === 'ping'));
  assert.equal(events[events.length - 1].type, 'done');

  const done = events[events.length - 1].data;
  assert.equal(done.truncated, false);
  assert.equal(done.result.validated, false);
  assert.equal(done.result.type, 'full');

  const prepared = prepareAiPageSchema(done.result.schema, context);
  assert.equal(prepared.validation.ok, true, JSON.stringify(prepared.validation.errors));
  assert.equal(Object.keys(prepared.schema.elementsMap).length, 3);
  assert.equal(prepared.validation.diff.added, 3);
  assert.equal(prepared.schema.elementsMap.ai_title.parentId, 'ai_root');
});

test('流前业务错误：按 JSON 信封给 code=1200', async () => {
  const { events, error } = await collect({
    scene: 'page_generate',
    message: '业务错误',
    context: { pageSchema: { pageId: 'p1' } },
  });
  assert.equal(events.length, 0);
  assert.equal(error.code, 1200);
  assert.equal(error.stage, 'preflight');
});

test('raw 结果：parseOk=false，不进入归一化', async () => {
  const { events, error } = await collect({
    scene: 'page_generate',
    message: '原文',
    context: { pageSchema: { pageId: 'p1' } },
  });
  assert.equal(error, null);
  const done = events[events.length - 1].data;
  assert.equal(done.result.parseOk, false);
  assert.equal(done.result.type, 'raw');
});

test('会话失效：1100 可在流前拿到', async () => {
  const { error } = await collect({
    conversationId: 'missing-conv',
    scene: 'page_modify',
    message: '继续',
    context: { pageSchema: { pageId: 'p1' } },
  });
  assert.equal(error.code, 1100);
});

test('截断：没有 done 时抛 stream 错误并标记 truncated', async () => {
  const { error } = await collect({
    scene: 'page_generate',
    message: '截断',
    context: { pageSchema: { pageId: 'p1' } },
  });
  assert.ok(error);
  assert.equal(error.truncated, true);
});

test('主动停止：aborted 不当作请求失败', async () => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 500);
  const { error } = await collect(
    { scene: 'page_generate', message: '长流', context: { pageSchema: { pageId: 'p1' } } },
    { signal: controller.signal },
  );
  clearTimeout(timer);
  assert.ok(error);
  assert.equal(error.stage, 'aborted');
});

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
  mockProcess?.kill();
}

if (failed) {
  console.error(`\n${failed}/${tests.length} 个用例失败`);
  process.exit(failed ? 1 : 0);
} else {
  console.log(`\n${tests.length} 个用例全部通过`);
}
process.exit(0);
