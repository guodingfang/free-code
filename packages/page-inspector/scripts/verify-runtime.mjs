/**
 * 运行时自检纯规则的离线校验：用 Vite 的 ssrLoadModule 直接加载 TS，
 * 输入全部是普通快照，不依赖 Pinia / 网络 / 浏览器。
 *
 * 运行：pnpm --filter @free-code/page-inspector exec node scripts/verify-runtime.mjs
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

const { buildRuntimeSelfCheckPreflight, selectRuntimeSelfCheckApiIds } =
  await server.ssrLoadModule('/src/runtime/preflight.ts');
const { buildRuntimeSelfCheckReport } = await server.ssrLoadModule('/src/runtime/report.ts');

const definitions = {
  api_ok: { id: 'api_ok', name: '订单列表', sourceType: 'api', autoLoad: true, url: '/orders' },
  api_empty: { id: 'api_empty', name: '空列表', sourceType: 'api', autoLoad: true, url: '/empty' },
  api_network: { id: 'api_network', name: '网络失败', sourceType: 'api', autoLoad: true, url: '/network' },
  api_business: {
    id: 'api_business',
    name: '业务失败',
    sourceType: 'api',
    autoLoad: true,
    url: '/business',
    result: { code: 'code', codeValue: 0, data: 'data', msg: 'message' },
  },
  api_pending: { id: 'api_pending', name: '慢接口', sourceType: 'api', autoLoad: true, url: '/slow' },
  api_orphan: {
    id: 'api_orphan',
    name: '挂载目标丢失',
    sourceType: 'api',
    autoLoad: true,
    autoLoadElementId: 'el_deleted',
  },
  api_manual: { id: 'api_manual', name: '手工加载', sourceType: 'api', autoLoad: false, url: '/manual' },
  // 组件 config.api 绑定：非 autoLoad，但组件挂载时由 ensureLoaded 立即加载，自检要一并重放
  api_select: { id: 'api_select', name: '下拉选项', sourceType: 'api', autoLoad: false, url: '/select-options' },
  api_mock: { id: 'api_mock', name: 'Mock 接口', sourceType: 'api', autoLoad: true, useMock: true },
  api_expression: {
    id: 'api_expression',
    name: '表达式数据',
    sourceType: 'expression',
    autoLoad: true,
    expression: '{{ 1 + 1 }}',
  },
  api_write: { id: 'api_write', name: '保存订单', sourceType: 'api', autoLoad: false, url: '/save', method: 'POST' },
  api_event_fail: {
    id: 'api_event_fail',
    name: '事件失败接口',
    sourceType: 'api',
    autoLoad: false,
    url: '/event-fail',
  },
};

const page = {
  pageId: 'page_1',
  pageName: '自检验证页',
  apis: definitions,
  variables: [{ name: 'keyword', defaultValue: '', type: 'string', description: '' }],
  elements: [
    { id: 'el_table', type: 'TablePro' },
    { id: 'el_text', type: 'Text' },
    { id: 'el_empty_table', type: 'TablePro' },
    { id: 'el_button', type: 'Button' },
    { id: 'el_broken_button', type: 'Button' },
    { id: 'el_select', type: 'Select' },
    { id: 'el_missing_binding', type: 'Select' },
  ],
  elementsMap: {
    el_table: { id: 'el_table', type: 'TablePro', name: '订单表格', config: { api: { apiId: 'api_network' } } },
    el_empty_table: {
      id: 'el_empty_table',
      type: 'TablePro',
      name: '空数据表格',
      config: { api: { apiId: 'api_empty' } },
    },
    el_text: {
      id: 'el_text',
      type: 'Text',
      name: '标题文本',
      config: { props: { text: '{{ vars.missingVariable }}' } },
    },
    el_select: {
      id: 'el_select',
      type: 'Select',
      name: '下拉框',
      config: { api: { apiId: 'api_select' } },
    },
    // 绑定的数据源已被删除：运行时 ensureLoaded 会拿到「未找到数据源」，报告里要能定位到它
    el_missing_binding: {
      id: 'el_missing_binding',
      type: 'Select',
      name: '失效绑定下拉框',
      config: { api: { apiId: 'api_deleted' } },
    },
    el_button: {
      id: 'el_button',
      type: 'Button',
      name: '查询按钮',
      config: {
        events: [
          {
            eventName: 'onClick',
            nickName: '点击事件',
            actions: [
              { type: 'callApi', params: { apiId: 'api_manual' } },
              { type: 'callApi', params: { apiId: 'api_write' } },
            ],
          },
        ],
      },
    },
    el_broken_button: {
      id: 'el_broken_button',
      type: 'Button',
      name: '提交按钮',
      config: {
        events: [
          {
            eventName: 'onSubmit',
            nickName: '提交事件',
            actions: [{ type: 'callApi', params: { apiId: 'api_event_fail' } }],
          },
        ],
      },
    },
  },
};

const preflight = buildRuntimeSelfCheckPreflight(page, 'dev', definitions);
assert.equal(preflight.autoLoadCount, 8, `autoLoad 计数不对：${preflight.autoLoadCount}`);
// 真实请求口径含组件绑定：autoLoad 的 6 个 + 下拉框选项 1 个
assert.equal(preflight.realRequestCount, 7, `真实请求计数不对：${preflight.realRequestCount}`);
assert.equal(preflight.mockCount, 1);
assert.equal(preflight.expressionCount, 1);
assert.equal(preflight.mountedCount, 1);
assert.equal(preflight.boundCount, 2, `组件绑定计数不对：${preflight.boundCount}`);
assert.deepEqual(preflight.boundNames, ['下拉选项', 'api_deleted'], `组件绑定清单不对：${preflight.boundNames}`);
assert.deepEqual(preflight.skippedNames, ['挂载目标丢失'], `跳过的数据源不对：${preflight.skippedNames}`);
assert.equal(preflight.eventCount, 2, `事件计数不对：${preflight.eventCount}`);
assert.equal(preflight.writeActionCount, 1, `写请求动作计数不对：${preflight.writeActionCount}`);
assert.deepEqual(
  preflight.eventNames,
  ['查询按钮 · 点击事件', '提交按钮 · 提交事件'],
  `事件清单不对：${preflight.eventNames}`,
);
console.log('✓ 预检统计：autoLoad / 真实请求 / Mock / 表达式 / 挂载型 / 跳过 / 事件 / 写请求');

const selection = selectRuntimeSelfCheckApiIds(page, definitions);
assert.equal(selection.replayApiIds.length, 9, `重放数量不对：${selection.replayApiIds.length}`);
assert.deepEqual(selection.skippedApiIds, ['api_orphan']);
assert.deepEqual(selection.boundApiIds, ['api_select', 'api_deleted'], '组件绑定的数据源应进入重放列表');
console.log('✓ 重放列表：排除挂载目标已删除的数据源，并纳入组件绑定的非 autoLoad 数据源');

const now = Date.now();
const probe = {
  startedAt: now,
  apiIds: selection.replayApiIds,
  requests: {
    api_ok: { apiId: 'api_ok', startedAt: now, finishedAt: now + 40, status: 'ok' },
    api_empty: { apiId: 'api_empty', startedAt: now, finishedAt: now + 20, status: 'ok' },
    api_network: {
      apiId: 'api_network',
      startedAt: now,
      finishedAt: now + 80,
      status: 'failed',
      message: 'Network Error',
      errorName: 'AxiosError',
      isAxiosError: true,
    },
    api_business: {
      apiId: 'api_business',
      startedAt: now,
      finishedAt: now + 60,
      status: 'failed',
      message: '用户无权限',
      errorName: 'Error',
    },
    api_pending: { apiId: 'api_pending', startedAt: now, status: 'pending' },
    api_mock: { apiId: 'api_mock', startedAt: now, finishedAt: now + 10, status: 'ok' },
    // 事件触发的非 autoLoad 数据源：一条成功、一条失败
    api_manual: { apiId: 'api_manual', startedAt: now, finishedAt: now + 30, status: 'ok' },
    // 组件绑定：一个挂载即加载成功，一个绑定到已删除的数据源
    api_select: { apiId: 'api_select', startedAt: now, finishedAt: now + 25, status: 'ok' },
    api_deleted: {
      apiId: 'api_deleted',
      startedAt: now,
      finishedAt: now + 5,
      status: 'failed',
      message: '未找到数据源: api_deleted',
      errorName: 'Error',
    },
    api_event_fail: {
      apiId: 'api_event_fail',
      startedAt: now,
      finishedAt: now + 50,
      status: 'failed',
      message: 'Request failed with status code 500',
      errorName: 'AxiosError',
      isAxiosError: true,
    },
  },
  variableWrites: [],
  events: [
    {
      elementId: 'el_button',
      elementName: '查询按钮',
      eventName: 'onClick',
      nickName: '点击事件',
      startedAt: now,
      finishedAt: now + 40,
      outcome: 'ok',
      actions: [
        { type: 'callApi', apiId: 'api_manual', outcome: 'ok' },
        { type: 'callApi', apiId: 'api_write', outcome: 'skipped', message: '未勾选「包含写请求」，已跳过' },
      ],
    },
    {
      elementId: 'el_broken_button',
      elementName: '提交按钮',
      eventName: 'onSubmit',
      nickName: '提交事件',
      startedAt: now + 50,
      finishedAt: now + 60,
      outcome: 'failed',
      actions: [
        { type: 'callApi', apiId: 'api_event_fail', outcome: 'ok' },
        { type: 'message', outcome: 'failed', message: 'ElMessage 未就绪' },
      ],
    },
  ],
};

const states = {
  api_ok: { loading: false, data: [{ id: 1 }, { id: 2 }], rawData: {}, error: undefined },
  api_empty: { loading: false, data: [], rawData: {}, error: undefined },
  api_network: { loading: false, data: undefined, rawData: undefined, error: new Error('Network Error') },
  api_business: { loading: false, data: undefined, rawData: undefined, error: new Error('用户无权限') },
  api_pending: { loading: true, data: undefined, rawData: undefined, error: undefined },
  api_mock: { loading: false, data: { total: 3 }, rawData: {}, error: undefined },
  api_manual: { loading: false, data: [{ id: 9 }], rawData: {}, error: undefined },
  api_event_fail: { loading: false, data: undefined, rawData: undefined, error: new Error('500') },
  api_select: {
    loading: false,
    data: [{ label: '选项 A', value: 'a' }],
    rawData: {},
    error: undefined,
  },
  api_deleted: { loading: false, data: undefined, rawData: undefined, error: '未找到数据源: api_deleted' },
};

const report = buildRuntimeSelfCheckReport({
  page,
  definitions,
  states,
  variableValues: { keyword: 'abc' },
  probe,
  collectedErrors: [
    {
      message: 'Cannot read properties of undefined (reading "name")',
      source: 'vue',
      elementId: 'el_text',
      componentName: 'Text',
      timestamp: now,
    },
    { message: '[structure-script] 第 1 条脚本执行失败', source: 'console', timestamp: now },
  ],
  environment: {
    env: 'dev',
    pageName: page.pageName,
    startedAt: now,
    durationMs: 3200,
    timedOut: true,
    realRequestCount: 5,
    requestedCount: 0,
  },
});

const issuesById = new Map(report.issues.map((issue) => [issue.id, issue]));
const requestsById = new Map(report.requests.map((request) => [request.apiId, request]));

assert.equal(report.requests.length, 12, `结果表条目数不对：${report.requests.length}`);
assert.equal(requestsById.get('api_orphan').status, 'skipped');
assert.equal(requestsById.get('api_pending').status, 'pending');
assert.equal(requestsById.get('api_network').status, 'failed');
assert.equal(requestsById.get('api_ok').dataShape, '数组 · 2 条');
assert.equal(requestsById.get('api_ok').durationMs, 40);
assert.equal(requestsById.get('api_ok').trigger, 'autoLoad');
assert.equal(requestsById.get('api_select').trigger, 'binding', '组件绑定的数据源应标 binding');
assert.equal(requestsById.get('api_select').status, 'ok');
assert.equal(requestsById.get('api_deleted').trigger, 'binding');
console.log('✓ 结果表：成功 / 失败 / 未完成 / 跳过与数据形状，组件绑定单独分组');

const networkIssue = issuesById.get('runtime:api:api_network');
assert.ok(networkIssue, '缺少网络失败问题');
assert.equal(networkIssue.severity, 'error');
assert.match(networkIssue.detail, /网络 \/ HTTP 失败/);
assert.equal(networkIssue.elementId, 'el_table', '网络失败应定位到引用它的组件');

const businessIssue = issuesById.get('runtime:api:api_business');
assert.ok(businessIssue, '缺少业务失败问题');
assert.match(businessIssue.detail, /业务失败/);
console.log('✓ 接口失败按网络 / 业务 / 引擎归类，并带回引用组件');

const emptyIssue = issuesById.get('runtime:empty:api_empty');
assert.ok(emptyIssue, '缺少空数据问题');
assert.equal(emptyIssue.severity, 'warning');
assert.equal(emptyIssue.kind, 'binding');
assert.equal(emptyIssue.elementId, 'el_empty_table');
console.log('✓ 成功但返回空数据 → warning，定位到引用组件');

// 组件绑定的数据源失败：单独归类，并定位到绑定它的组件
const bindingIssue = issuesById.get('runtime:binding-api:api_deleted');
assert.ok(bindingIssue, '缺少组件绑定数据源的失败问题');
assert.equal(bindingIssue.severity, 'error');
assert.equal(bindingIssue.kind, 'api');
assert.equal(bindingIssue.elementId, 'el_missing_binding', '应定位到绑定它的组件');
assert.match(bindingIssue.title, /组件绑定的接口加载失败/);
console.log('✓ 组件绑定的数据源：结果单独成行，失败归到绑定它的组件');

const pendingIssue = issuesById.get('runtime:pending:api_pending');
assert.ok(pendingIssue, '缺少未完成问题');
assert.equal(pendingIssue.kind, 'timeout');
assert.ok(issuesById.get('runtime:timeout'), '缺少整体超时问题');

const renderIssue = issuesById.get('runtime:render:0');
assert.ok(renderIssue, '缺少渲染异常');
assert.equal(renderIssue.severity, 'error');
assert.equal(renderIssue.elementId, 'el_text');
assert.equal(renderIssue.elementName, '标题文本', '应从页面树补齐组件名');

const consoleIssue = issuesById.get('runtime:warning:1');
assert.ok(consoleIssue, '缺少引擎告警');
assert.equal(consoleIssue.severity, 'warning');

const variableIssue = issuesById.get('runtime:variable:missingVariable');
assert.ok(variableIssue, '缺少变量无值问题');
assert.equal(variableIssue.elementId, 'el_text');
assert.ok(!issuesById.has('runtime:variable:keyword'), '有值的变量不应报警');
console.log('✓ 渲染异常 / 引擎告警 / 变量无值');

// 事件动作演练：成功事件不报问题，失败事件与失败接口各自归类
assert.ok(!issuesById.has('runtime:event:el_button:onClick'), '全部成功的事件不应报问题');
const eventApiIssue = issuesById.get('runtime:event-api:api_event_fail');
assert.ok(eventApiIssue, '缺少事件触发的接口失败');
assert.equal(eventApiIssue.kind, 'api');
assert.equal(eventApiIssue.severity, 'error');
assert.equal(eventApiIssue.elementId, 'el_broken_button', '事件触发失败应归到触发它的元素');
assert.match(eventApiIssue.detail, /提交按钮 · 提交事件/);

const eventIssue = issuesById.get('runtime:event:el_broken_button:onSubmit');
assert.ok(eventIssue, '缺少事件动作失败');
assert.equal(eventIssue.kind, 'event');
assert.equal(eventIssue.severity, 'error');
assert.match(eventIssue.detail, /ElMessage 未就绪/);

const skippedWriteIssue = issuesById.get('runtime:event-skipped-writes');
assert.ok(skippedWriteIssue, '缺少跳过写请求的说明');
assert.equal(skippedWriteIssue.severity, 'info');
assert.match(skippedWriteIssue.detail, /api_write/);

const eventRequest = report.requests.find((request) => request.apiId === 'api_manual');
assert.equal(eventRequest?.trigger, 'event', '事件触发的数据源应标 event');
assert.equal(eventRequest?.status, 'ok');
assert.equal(report.environment.eventCount, 2);
assert.equal(report.environment.skippedWriteCount, 1);
console.log('✓ 事件演练：失败接口归到触发元素 / 动作失败 / 跳过写请求');

assert.equal(report.timedOut, true);
assert.equal(report.issueCounts.total, report.issues.length);
const issueIds = report.issues.map((issue) => issue.id);
assert.equal(new Set(issueIds).size, issueIds.length, '问题 id 必须唯一');
const severityRank = { error: 0, warning: 1, info: 2 };
for (let index = 1; index < report.issues.length; index += 1) {
  assert.ok(
    severityRank[report.issues[index - 1].severity] <= severityRank[report.issues[index].severity],
    '问题应按严重级别排序',
  );
}
console.log('✓ 计数 / 排序 / id 唯一');

// 空页面 + 没有自动加载数据源：不应产生接口类问题
const emptyReport = buildRuntimeSelfCheckReport({
  page: { elements: [], elementsMap: {}, apis: {}, variables: [] },
  definitions: {},
  states: {},
  variableValues: {},
  probe: { startedAt: now, apiIds: [], requests: {}, variableWrites: [] },
  collectedErrors: [],
  environment: {
    env: 'dev',
    pageName: '空页',
    startedAt: now,
    durationMs: 0,
    timedOut: false,
    realRequestCount: 0,
    requestedCount: 0,
  },
});
assert.equal(emptyReport.issues.length, 0);
assert.equal(emptyReport.requests.length, 0);
console.log('✓ 空页面：无自动加载数据源时不产生问题');

await server.close();
console.log('全部断言通过');
