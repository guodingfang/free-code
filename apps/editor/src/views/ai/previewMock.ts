import type { AiChatMessage, AiStreamDone } from '@free-code/ai';

/**
 * 「AI 结果结构预览」用的 mock 数据，不连接任何后端。
 *
 * 两个结构刻意做得不一样：
 * - `rawSchema` 是模型返回的形状（`elements` 里用 `children` 指向子节点，`config` 可能缺字段）
 * - `schema` 是前端归一化后的形状（`elements` 是轻量树、`elementsMap` 扁平、config 已补默认值）
 * 预览页两个 tab 都能看到，用来确认「返回结构 / 应用结构」的展示效果。
 */

/** 模型返回的页面结构（doc 风格：children 引用 + 缺省 config） */
const rawPageSchema: Record<string, unknown> = {
  version: 1,
  pageId: 'page_ai_preview',
  pageName: '客户列表',
  elements: [{ id: 'root_page', type: 'Page', name: '页面', children: ['flex_main'] }],
  elementsMap: {
    root_page: {
      id: 'root_page',
      type: 'Page',
      name: '页面',
      children: ['flex_main'],
      config: { props: { padding: 16 }, style: { minHeight: '100%' } },
    },
    flex_main: {
      id: 'flex_main',
      type: 'Flex',
      name: '弹性布局',
      children: ['title_header', 'table_customer', 'btn_export'],
      config: { props: { direction: 'column', gap: 12 } },
    },
    title_header: {
      id: 'title_header',
      type: 'Title',
      name: '标题',
      config: { props: { text: '客户列表', level: 2 } },
    },
    table_customer: {
      id: 'table_customer',
      type: 'TablePro',
      name: '表格',
      config: {
        props: {
          columns: [
            { field: 'customerName', title: '客户名称' },
            { field: 'contact', title: '联系人' },
            { field: 'status', title: '状态' },
          ],
          pageSize: 10,
        },
      },
    },
    btn_export: {
      id: 'btn_export',
      type: 'Button',
      name: '导出按钮',
      config: { props: { text: '导出', type: 'primary' } },
    },
  },
};

/** 前端归一化后的页面结构（仓库原生：轻量树 + 扁平表 + 补全的 config） */
const appliedPageSchema: Record<string, unknown> = {
  version: 1,
  pageId: 'page_ai_preview',
  pageName: '客户列表',
  elements: [
    {
      id: 'root_page',
      type: 'Page',
      name: '页面',
      elements: [
        {
          id: 'flex_main',
          type: 'Flex',
          name: '弹性布局',
          parentId: 'root_page',
          elements: [
            { id: 'title_header', type: 'Title', name: '标题', parentId: 'flex_main', elements: [] },
            { id: 'table_customer', type: 'TablePro', name: '表格', parentId: 'flex_main', elements: [] },
            { id: 'btn_export', type: 'Button', name: '导出按钮', parentId: 'flex_main', elements: [] },
          ],
        },
      ],
    },
  ],
  elementsMap: {
    root_page: {
      id: 'root_page',
      type: 'Page',
      name: '页面',
      config: {
        props: { padding: 16 },
        style: { minHeight: '100%' },
        scopeCss: '',
        scopeStyle: {},
        events: [],
        api: { sourceType: 'json', id: '', sourceField: '' },
        source: '',
      },
      methods: [],
      api: {},
    },
    flex_main: {
      id: 'flex_main',
      type: 'Flex',
      name: '弹性布局',
      parentId: 'root_page',
      config: {
        props: { direction: 'column', gap: 12, align: 'stretch', justify: 'flex-start' },
        style: {},
        scopeCss: '',
        scopeStyle: {},
        events: [],
        api: { sourceType: 'json', id: '', sourceField: '' },
        source: '',
      },
      methods: [],
      api: {},
    },
    title_header: {
      id: 'title_header',
      type: 'Title',
      name: '标题',
      parentId: 'flex_main',
      config: {
        props: { text: '客户列表', level: 2, align: 'left' },
        style: {},
        scopeCss: '',
        scopeStyle: {},
        events: [],
        api: { sourceType: 'json', id: '', sourceField: '' },
        source: '',
      },
      methods: [],
      api: {},
    },
    table_customer: {
      id: 'table_customer',
      type: 'TablePro',
      name: '表格',
      parentId: 'flex_main',
      config: {
        props: {
          columns: [
            { field: 'customerName', title: '客户名称' },
            { field: 'contact', title: '联系人' },
            { field: 'status', title: '状态' },
          ],
          pageSize: 10,
          height: 420,
          showPagination: true,
        },
        style: { flex: 1, minHeight: 0 },
        scopeCss: '',
        scopeStyle: {},
        events: [],
        api: { sourceType: 'api', id: 'api_customer_list', sourceField: '' },
        source: '',
      },
      methods: [],
      api: {},
    },
    btn_export: {
      id: 'btn_export',
      type: 'Button',
      name: '导出按钮',
      parentId: 'flex_main',
      config: {
        props: { text: '导出', type: 'primary', size: 'default', plain: false },
        style: { alignSelf: 'flex-start' },
        scopeCss: '',
        scopeStyle: {},
        events: [],
        api: { sourceType: 'json', id: '', sourceField: '' },
        source: '',
      },
      methods: [],
      api: {},
    },
  },
  apis: {
    api_customer_list: {
      id: 'api_customer_list',
      name: '客户列表',
      description: '分页查询客户',
      sourceType: 'api',
      autoLoad: true,
      url: '/api/customer/page',
      method: 'GET',
      contentType: 'application/json',
      result: { dataPath: 'data.records', totalPath: 'data.total' },
    },
  },
};

const previewDone: AiStreamDone = {
  conversationId: 'conv_preview',
  messageId: 'msg_preview',
  finishReason: 'stop',
  content: '（模型原始输出，这里只用于结构预览）',
  result: {
    type: 'full',
    parseOk: true,
    validated: false,
    explanation: '已按需求生成客户列表页面。',
    warnings: ['「表格」的列宽由模型默认值补齐'],
    schema: rawPageSchema,
    schemaBytes: 4180,
    schemaHash: '6c1f0b1e',
  },
  usage: { promptTokens: 1820, completionTokens: 2400, totalTokens: 4220, estimated: false },
  durationMs: 4210,
  truncated: false,
  reasoningChars: 312,
  model: 'deepseek-chat',
};

/** 场景一：生成成功，校验通过，可应用到画布 */
export const successMessage: AiChatMessage = {
  id: 'preview-success',
  role: 'assistant',
  status: 'done',
  loading: false,
  content: `已按需求生成「客户列表」页面：

- **标题**：展示页面名称
- **表格**：绑定接口 \`api_customer_list\`，默认每页 10 条
- **按钮**：导出当前列表

结构已通过校验，确认变更摘要后点「应用到画布」即可。`,
  done: previewDone,
  validation: {
    ok: true,
    errors: [],
    warnings: [
      {
        level: 'warning',
        code: 'missing_config',
        message: '「表格」缺少 config 字段，已按组件默认配置补齐',
      },
    ],
    diff: {
      added: 4,
      modified: 0,
      deleted: 0,
      byType: [
        { type: 'Page', name: '页面', added: 1, modified: 0, deleted: 0 },
        { type: 'Flex', name: '弹性布局', added: 1, modified: 0, deleted: 0 },
        { type: 'Title', name: '标题', added: 1, modified: 0, deleted: 0 },
        { type: 'TablePro', name: '表格', added: 1, modified: 0, deleted: 0 },
        { type: 'Button', name: '按钮', added: 1, modified: 0, deleted: 0 },
      ],
      ignored: ['页面变量 variables'],
    },
    stats: { elements: 5, maxDepth: 3 },
  },
  schema: appliedPageSchema,
  rawSchema: rawPageSchema,
};

/** 场景二：校验失败，不能应用，但仍然可以查看模型返回的结构 */
export const invalidMessage: AiChatMessage = {
  id: 'preview-invalid',
  role: 'assistant',
  status: 'done',
  loading: false,
  content: '已生成页面结构，但其中有组件不在当前可用清单里。',
  done: {
    ...previewDone,
    messageId: 'msg_preview_invalid',
    result: {
      type: 'full',
      parseOk: true,
      validated: false,
      explanation: '已生成页面结构。',
      warnings: [],
      schema: {
        version: 1,
        pageId: 'page_ai_preview',
        pageName: '客户列表',
        elements: [{ id: 'root_page', type: 'Page', name: '页面', children: ['chart_sales'] }],
        elementsMap: {
          root_page: { id: 'root_page', type: 'Page', name: '页面', children: ['chart_sales'] },
          chart_sales: { id: 'chart_sales', type: 'SalesChart', name: '销售趋势' },
        },
      },
    },
  },
  validation: {
    ok: false,
    errors: [
      {
        level: 'error',
        code: 'unknown_type',
        message: '组件类型「SalesChart」不在可用清单里，可用类型：Title / Text / Flex / TablePro / Button',
        elementId: 'chart_sales',
        elementType: 'SalesChart',
      },
    ],
    warnings: [],
    diff: {
      added: 1,
      modified: 0,
      deleted: 0,
      byType: [{ type: 'Page', name: '页面', added: 1, modified: 0, deleted: 0 }],
    },
  },
  rawSchema: {
    version: 1,
    pageId: 'page_ai_preview',
    pageName: '客户列表',
    elements: [{ id: 'root_page', type: 'Page', name: '页面', children: ['chart_sales'] }],
    elementsMap: {
      root_page: { id: 'root_page', type: 'Page', name: '页面', children: ['chart_sales'] },
      chart_sales: { id: 'chart_sales', type: 'SalesChart', name: '销售趋势' },
    },
  },
};

/** 场景里配合展示的用户消息 */
export const previewUserMessage: AiChatMessage = {
  id: 'preview-user',
  role: 'user',
  status: 'done',
  content: '帮我做一个客户列表页：顶部标题、带分页的表格，再加一个导出按钮。',
};
