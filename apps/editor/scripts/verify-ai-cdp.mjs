/**
 * AI 助手 CDP 端到端（headless Chrome → editor dev server → mock AI 后端）。
 *
 * 前置：mock 已在 9099 运行；editor dev 已带 `VITE_BASE_URL=http://localhost:9099/api` 启动。
 *
 * 覆盖：配置探测 → 发送 → 思考过程 → 变更摘要 → 应用 → Ctrl+Z 撤销 → 关闭弹框停止长流。
 * 截图写到 scripts/.artifacts/。
 *
 * 运行：pnpm --filter editor exec node scripts/verify-ai-cdp.mjs
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const artifactsDir = path.resolve(scriptDir, '.artifacts');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const CDP_PORT = Number(process.env.CDP_PORT || 9222);
const EDITOR_URL = process.env.EDITOR_URL || 'http://localhost:9538/editor';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForCdp(timeoutMs = 20000) {
  const startedAt = Date.now();
  for (;;) {
    try {
      const response = await fetch(`http://127.0.0.1:${CDP_PORT}/json/version`);
      if (response.ok) return;
    } catch {
      // 继续等
    }
    if (Date.now() - startedAt > timeoutMs) throw new Error('Chrome 调试端口未就绪');
    await sleep(200);
  }
}

class Cdp {
  constructor(socket) {
    this.socket = socket;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
    socket.onmessage = (event) => {
      const message = JSON.parse(event.data);
      if (message.id) {
        const entry = this.pending.get(message.id);
        if (!entry) return;
        this.pending.delete(message.id);
        if (message.error) entry.reject(new Error(`${message.error.message} (${message.error.code})`));
        else entry.resolve(message.result);
        return;
      }
      for (const listener of this.listeners.get(message.method) || []) listener(message.params);
    };
  }

  static async connect(url) {
    const socket = new WebSocket(url);
    await new Promise((resolve, reject) => {
      socket.onopen = () => resolve();
      socket.onerror = () => reject(new Error('CDP WebSocket 连接失败'));
    });
    return new Cdp(socket);
  }

  send(method, params = {}) {
    const id = this.nextId;
    this.nextId += 1;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  on(method, listener) {
    const list = this.listeners.get(method) || [];
    list.push(listener);
    this.listeners.set(method, list);
  }

  async evaluate(expression) {
    const { result, exceptionDetails } = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (exceptionDetails) {
      throw new Error(exceptionDetails.exception?.description || exceptionDetails.text || '页面脚本异常');
    }
    return result.value;
  }
}

async function waitUntil(cdp, expression, options = {}) {
  const { timeoutMs = 15000, label = expression, intervalMs = 150 } = options;
  const startedAt = Date.now();
  for (;;) {
    const value = await cdp.evaluate(expression);
    if (value) return value;
    if (Date.now() - startedAt > timeoutMs) throw new Error(`等待超时：${label}`);
    await sleep(intervalMs);
  }
}

async function screenshot(cdp, name) {
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
  fs.mkdirSync(artifactsDir, { recursive: true });
  const target = path.join(artifactsDir, name);
  fs.writeFileSync(target, Buffer.from(data, 'base64'));
  return target;
}

const ASSISTANT_BUTTON = `[...document.querySelectorAll('button')].find((button) => button.textContent.trim() === 'AI 助手')`;

const clickAssistant = () => `${ASSISTANT_BUTTON}?.click()`;

const aiOverlay = `document.querySelector('.editor-ai-dialog')?.closest('.el-overlay')`;

const dialogVisible = `(() => {
  const overlay = ${aiOverlay};
  return Boolean(overlay) && getComputedStyle(overlay).display !== 'none';
})()`;

const senderEditor = `document.querySelector('.el-dialog [contenteditable="true"]')`;

const inputEnabled = `(() => {
  const editor = ${senderEditor};
  return Boolean(editor) && editor.getAttribute('contenteditable') === 'true';
})()`;

const pickpinia = `document.querySelector('#app').__vue_app__.config.globalProperties.$pinia.state.value`;

/** XSender 是富文本输入（contenteditable），内部有自定义编辑器；用 execCommand 模拟真实输入才会更新它的模型 */
const fillMessage = (text) => `(() => {
  const editor = ${senderEditor};
  if (!editor) return 'no-editor';
  editor.focus();
  const range = document.createRange();
  range.selectNodeContents(editor);
  range.collapse(false);
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
  document.execCommand('insertText', false, ${JSON.stringify(text)});
  return editor.textContent.includes(${JSON.stringify(text)}) ? 'filled' : 'not-filled:' + editor.textContent;
})()`;

const sendButton = `document.querySelector('.elx-x-sender__send-button button')`;

const sendEnabled = `(() => {
  const button = ${sendButton};
  return Boolean(button) && !button.disabled;
})()`;

const clickSend = `(() => {
  const button = ${sendButton};
  if (!button) return 'missing';
  if (button.disabled) return 'disabled';
  button.click();
  return 'clicked';
})()`;

async function submitMessage(cdp, text) {
  assert.equal(await cdp.evaluate(fillMessage(text)), 'filled');
  await waitUntil(cdp, sendEnabled, { label: '发送按钮可用' });
  assert.equal(await cdp.evaluate(clickSend), 'clicked');
}

const pageElements = `${pickpinia}.page?.elements ?? null`;

const historyPast = `${pickpinia}.editor?._historyPast?.length ?? -1`;

const historyFuture = `${pickpinia}.editor?._historyFuture?.length ?? -1`;

const clickApply = `(() => {
  const button = [...document.querySelectorAll('.el-dialog button')].find((item) => item.textContent.trim() === '应用到画布');
  if (!button) return 'missing';
  button.click();
  return 'clicked';
})()`;

const closeDialog = `(() => {
  const button = ${aiOverlay}?.querySelector('.el-dialog__headerbtn');
  if (!button) return 'missing';
  button.click();
  return 'clicked';
})()`;

const chromeProfile = fs.mkdtempSync(path.join(os.tmpdir(), 'free-code-ai-cdp-'));
const chrome = spawn(
  CHROME,
  [
    '--headless=new',
    `--remote-debugging-port=${CDP_PORT}`,
    `--user-data-dir=${chromeProfile}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    '--window-size=1440,900',
    'about:blank',
  ],
  { stdio: 'ignore' },
);

const tests = [];
const test = (name, run) => tests.push({ name, run });

let cdp = null;
let pageId = null;
const streamRequests = [];

try {
  await waitForCdp();
  const created = await fetch(`http://127.0.0.1:${CDP_PORT}/json/new?about:blank`, { method: 'PUT' }).then((response) =>
    response.json(),
  );
  pageId = created.id;
  cdp = await Cdp.connect(created.webSocketDebuggerUrl);

  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Network.enable');
  cdp.on('Network.requestWillBeSent', (params) => {
    if (params.request.url.includes('/ai/chat/stream') && params.request.method === 'POST') {
      const headers = params.request.headers || {};
      streamRequests.push({
        method: params.request.method,
        url: params.request.url,
        authorization: headers.Authorization || headers.authorization || '',
      });
    }
  });
  cdp.on('Runtime.exceptionThrown', (params) => {
    console.log('[页面异常]', params.exceptionDetails.exception?.description || params.exceptionDetails.text);
  });
  cdp.on('Runtime.consoleAPICalled', (params) => {
    if (params.type !== 'error' && params.type !== 'warning') return;
    console.log('[页面控制台]', params.args.map((arg) => arg.value ?? arg.description ?? '').join(' '));
  });

  // token 必须在应用脚本之前落到同源 localStorage，否则 isLogin 为假、AI 入口会被禁用
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
    source: `try { localStorage.setItem('token', 'mock-cdp-token'); } catch (error) {}`,
  });
  await cdp.send('Page.navigate', { url: EDITOR_URL });
  await waitUntil(cdp, `document.readyState === 'complete'`, { label: '首屏加载' });
  // addScriptToEvaluateOnNewDocument 在部分 Chrome 版本上不覆盖首次导航，这里再显式写一次并重载，
  // 保证 store 初始化时能读到 token（否则 isLogin 为假，AI 入口直接禁用）
  await cdp.evaluate(`localStorage.setItem('token', 'mock-cdp-token')`);
  await cdp.send('Page.reload', { ignoreCache: true });
  await sleep(500);
  await waitUntil(cdp, `document.readyState === 'complete'`, { label: '重载完成' });
  await waitUntil(cdp, `Boolean(${ASSISTANT_BUTTON})`, { label: '顶栏 AI 助手按钮', timeoutMs: 30000 });

  test('打开面板：/ai/config 生效，输入框可编辑', async () => {
    await cdp.evaluate(clickAssistant());
    await waitUntil(cdp, dialogVisible, { label: 'AI 弹框出现' });
    await waitUntil(cdp, `Boolean(document.querySelector('.el-dialog [contenteditable]'))`, {
      label: '聊天输入框加载',
      timeoutMs: 20000,
    });
    await waitUntil(cdp, inputEnabled, { label: '输入框启用（config 就绪）', timeoutMs: 20000 });
    const disabledText = await cdp.evaluate(
      `[...document.querySelectorAll('.el-dialog *')].some((node) => /登录后才能使用|正在检测 AI 服务|暂未启用/.test(node.textContent || ''))`,
    );
    assert.equal(disabledText, false);
    const emptyState = await cdp.evaluate(`document.querySelector('.el-dialog')?.innerText || ''`);
    assert.match(emptyState, /AI 助手/);
  });

  test('发送消息：思考过程 → 变更摘要 → 应用按钮可用', async () => {
    await submitMessage(cdp, '生成页面');
    const thoughtSeen = await waitUntil(cdp, `Boolean(document.querySelector('.el-dialog .elx-thinking'))`, {
      label: '思考过程组件出现',
      timeoutMs: 8000,
    });
    assert.equal(thoughtSeen, true);
    await waitUntil(
      cdp,
      `(() => {
        const card = document.querySelector('.el-dialog');
        return Boolean(card) && card.innerText.includes('新增') && card.innerText.includes('应用到画布');
      })()`,
      { label: '变更摘要', timeoutMs: 15000 },
    );
    const applyEnabled = await cdp.evaluate(`(() => {
      const button = [...document.querySelectorAll('.el-dialog button')].find((item) => item.textContent.trim() === '应用到画布');
      return Boolean(button) && !button.disabled;
    })()`);
    assert.equal(applyEnabled, true);
  });

  test('请求路径只有一次 /api/ai/chat/stream，且带 Bearer', async () => {
    assert.equal(streamRequests.length, 1);
    assert.equal(streamRequests[0].method, 'POST');
    assert.ok(streamRequests[0].url.endsWith('/api/ai/chat/stream'), streamRequests[0].url);
    assert.ok(streamRequests[0].authorization.startsWith('Bearer '));
  });

  test('应用到画布：结构替换并可撤销', async () => {
    const before = await cdp.evaluate(`JSON.stringify(${pageElements})`);
    const beforePast = await cdp.evaluate(historyPast);
    assert.equal(await cdp.evaluate(clickApply), 'clicked');
    await waitUntil(cdp, `document.querySelector('.el-dialog').innerText.includes('已应用到画布')`, {
      label: '应用成功提示',
    });
    const after = await cdp.evaluate(`JSON.stringify(${pageElements})`);
    assert.notEqual(after, before);
    const afterParsed = JSON.parse(after);
    assert.deepEqual(
      afterParsed.map((node) => node.id),
      ['ai_root'],
    );
    assert.equal(await cdp.evaluate(historyPast), beforePast + 1);

    await cdp.evaluate(
      `document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', code: 'KeyZ', ctrlKey: true, bubbles: true, cancelable: true }))`,
    );
    await waitUntil(cdp, `(${historyPast}) === ${beforePast}`, { label: '撤销回到应用前' });
    const restored = await cdp.evaluate(`JSON.stringify(${pageElements})`);
    assert.equal(restored, before);
    assert.ok((await cdp.evaluate(historyFuture)) >= 1);
  });

  test('关闭弹框会停止长流，重开后可继续发送', async () => {
    const light = await screenshot(cdp, 'ai-cdp-light.png');
    console.log(`截图：${light}`);
    await submitMessage(cdp, '长流');
    await sleep(1200);
    assert.equal(await cdp.evaluate(closeDialog), 'clicked');
    await waitUntil(cdp, `!${dialogVisible}`, { label: '弹框关闭' });
    await sleep(600);
    // 关闭后不应出现请求失败提示；重新打开时输入框仍可用（单流锁已释放）
    await cdp.evaluate(clickAssistant());
    await waitUntil(cdp, dialogVisible, { label: '重开弹框' });
    await waitUntil(cdp, inputEnabled, { label: '重开后输入框启用', timeoutMs: 20000 });
    const dialogText = await cdp.evaluate(`document.querySelector('.el-dialog')?.innerText || ''`);
    assert.ok(!dialogText.includes('请求失败'));
    assert.ok(!dialogText.includes('AI 未返回完整结果'));
    const dark = await screenshot(cdp, 'ai-cdp-after-stop.png');
    console.log(`截图：${dark}`);
  });

  let failed = 0;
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

  if (failed) {
    console.error(`\n${failed}/${tests.length} 个用例失败`);
    process.exitCode = 1;
  } else {
    console.log(`\n${tests.length} 个用例全部通过`);
  }
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  try {
    cdp?.socket?.close();
  } catch {
    // ignore
  }
  if (pageId) {
    try {
      await fetch(`http://127.0.0.1:${CDP_PORT}/json/close/${pageId}`);
    } catch {
      // ignore
    }
  }
  chrome.kill();
  await sleep(200);
  try {
    fs.rmSync(chromeProfile, { recursive: true, force: true });
  } catch {
    // ignore
  }
}

process.exit(process.exitCode || 0);
