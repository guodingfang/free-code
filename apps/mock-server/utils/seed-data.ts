import type {
  ComponentAsset,
  ComponentConfigItem,
  DataSource,
  DictItem,
  LogItem,
  MenuItem,
  ModuleItem,
  ModuleVariable,
  PageSchema,
  PageStatus,
  PageVersionRecord,
  RoleItem,
  StyleSet,
  SystemSettings,
  TemplateItem,
  UserItem,
} from '@free-code/types';
import pageData from './mockPageData';
import { genId, now, writeObject, writeTable } from './db';

/**
 * mock 种子数据：从 mockPageData 派生 2 个页面 + 1 个模板，另预置用户/角色/访问统计/系统设置。
 * 与改造前 localStorage 版 seed.ts 内容保持一致，仅把 localStorage.setItem 换成 writeTable。
 */
export async function seedData(): Promise<void> {
  const t = now();

  // ===== 角色 =====
  const roles: RoleItem[] = [
    {
      id: 'r_admin',
      code: 'admin',
      name: '超级管理员',
      description: '拥有全部权限',
      menuCodes: ['*'],
      createdAt: t,
      updatedAt: t,
    },
    {
      id: 'r_user',
      code: 'user',
      name: '普通用户',
      description: '可查看页面/模板/看板/设置',
      menuCodes: ['dashboard', 'pages', 'templates', 'settings'],
      createdAt: t,
      updatedAt: t,
    },
  ];

  // ===== 用户 =====
  const users: UserItem[] = [
    {
      id: 'u_admin',
      username: 'admin',
      password: 'admin123',
      nickname: '超级管理员',
      roleIds: ['r_admin'],
      status: 1,
      createdAt: t,
      updatedAt: t,
    },
    {
      id: 'u_user',
      username: 'user',
      password: 'user123',
      nickname: '普通用户',
      roleIds: ['r_user'],
      status: 1,
      createdAt: t,
      updatedAt: t,
    },
  ];

  await writeTable('roles', roles);
  await writeTable('users', users);

  // ===== 菜单（RBAC 权限树）=====
  const menus: MenuItem[] = [
    { id: 'm_dashboard', parentId: null, code: 'dashboard', label: '数据看板', icon: 'ep/monitor', path: '/admin/dashboard', sort: 0, visible: true, createdAt: t, updatedAt: t },
    { id: 'm_pages', parentId: null, code: 'pages', label: '页面管理', icon: 'ep/document', path: '/admin/pages', sort: 1, visible: true, createdAt: t, updatedAt: t },
    { id: 'm_pages_trash', parentId: 'm_pages', code: 'pages.trash', label: '回收站', icon: 'ep/delete', path: '/admin/pages/trash', sort: 0, visible: false, createdAt: t, updatedAt: t },
    { id: 'm_modules', parentId: null, code: 'modules', label: '模块管理', icon: 'ep/box', path: '/admin/modules', sort: 2, visible: true, createdAt: t, updatedAt: t },
    { id: 'm_templates', parentId: null, code: 'templates', label: '模板管理', icon: 'ep/files', path: '/admin/templates', sort: 3, visible: true, createdAt: t, updatedAt: t },
    { id: 'm_assets', parentId: null, code: 'assets', label: '资产管理', icon: 'ep/briefcase', sort: 4, visible: true, createdAt: t, updatedAt: t },
    { id: 'm_dicts', parentId: 'm_assets', code: 'dicts', label: '字典管理', icon: 'ep/collection', path: '/admin/assets/dicts', sort: 0, visible: true, createdAt: t, updatedAt: t },
    { id: 'm_stylesets', parentId: 'm_assets', code: 'stylesets', label: '样式集管理', icon: 'ep/brush', path: '/admin/assets/stylesets', sort: 1, visible: true, createdAt: t, updatedAt: t },
    { id: 'm_datasources', parentId: 'm_assets', code: 'datasources', label: '数据源管理', icon: 'ep/connection', path: '/admin/assets/datasources', sort: 2, visible: true, createdAt: t, updatedAt: t },
    { id: 'm_variables', parentId: 'm_assets', code: 'variables', label: '变量管理', icon: 'ep/operation', path: '/admin/assets/variables', sort: 3, visible: true, createdAt: t, updatedAt: t },
    { id: 'm_components', parentId: 'm_assets', code: 'components', label: '组件管理', icon: 'ep/cpu', path: '/admin/assets/components', sort: 4, visible: true, createdAt: t, updatedAt: t },
    { id: 'm_system', parentId: null, code: 'system', label: '系统管理', icon: 'ep/setting', sort: 5, visible: true, createdAt: t, updatedAt: t },
    { id: 'm_users', parentId: 'm_system', code: 'users', label: '用户管理', icon: 'ep/user', path: '/admin/system/users', sort: 0, visible: true, createdAt: t, updatedAt: t },
    { id: 'm_roles', parentId: 'm_system', code: 'roles', label: '角色管理', icon: 'ep/user-filled', path: '/admin/system/roles', sort: 1, visible: true, createdAt: t, updatedAt: t },
    { id: 'm_menus', parentId: 'm_system', code: 'menus', label: '菜单管理', icon: 'ep/menu', path: '/admin/system/menus', sort: 2, visible: true, createdAt: t, updatedAt: t },
    { id: 'm_logs', parentId: 'm_system', code: 'logs', label: '操作日志', icon: 'ep/document', path: '/admin/system/logs', sort: 3, visible: true, createdAt: t, updatedAt: t },
    { id: 'm_settings', parentId: 'm_system', code: 'settings', label: '系统设置', icon: 'ep/tools', path: '/admin/system/settings', sort: 4, visible: true, createdAt: t, updatedAt: t },
  ];
  await writeTable('menus', menus);

  // ===== 页面（从 mockPageData 派生：1 已发布 + 1 草稿）=====
  const clone = <T>(src: T): T => JSON.parse(JSON.stringify(src)) as T;
  const mainSchema = clone<PageSchema>(pageData as unknown as PageSchema);
  const draftSchema = clone<PageSchema>(pageData as unknown as PageSchema);
  draftSchema.pageId = 'pg_draft_001';
  draftSchema.pageName = '产品中心';
  draftSchema.moduleId = 'mod_shaanxi';

  const pages: {
    id: string;
    name: string;
    description?: string;
    status: PageStatus;
    version: number;
    author: string;
    preview_img: string;
    moduleId: string | null;
    createdAt: string;
    updatedAt: string;
    deletedAt: string | null;
  }[] = [
    {
      id: mainSchema.pageId,
      name: mainSchema.pageName,
      description: '现货交易业务看板',
      status: 'published',
      version: 1,
      author: 'admin',
      preview_img: mainSchema.preview_img || '',
      moduleId: mainSchema.moduleId || null,
      createdAt: t,
      updatedAt: t,
      deletedAt: null,
    },
    {
      id: draftSchema.pageId,
      name: draftSchema.pageName,
      description: '产品中心（草稿）',
      status: 'draft',
      version: 1,
      author: 'admin',
      preview_img: draftSchema.preview_img || '',
      moduleId: draftSchema.moduleId || null,
      createdAt: t,
      updatedAt: t,
      deletedAt: null,
    },
  ];

  await writeTable('pages', pages);
  await writeTable('page_schemas', [
    { pageId: mainSchema.pageId, schema: mainSchema },
    { pageId: draftSchema.pageId, schema: draftSchema },
  ]);

  const versions: PageVersionRecord[] = [
    {
      id: genId('ver'),
      pageId: mainSchema.pageId,
      version: 1,
      operator: 'admin',
      remark: '首次发布',
      createdAt: t,
      schema: mainSchema,
    },
  ];
  await writeTable('page_versions', versions);

  // ===== 模板 =====
  const templateSchema = clone<PageSchema>(pageData as unknown as PageSchema);
  templateSchema.pageId = 'tpl_001';
  templateSchema.pageName = '数据看板模板';
  const templates: TemplateItem[] = [
    {
      id: 'tpl_001',
      name: '数据看板模板',
      description: '基于现货交易页面的示例模板',
      preview_img: '',
      author: 'admin',
      createdAt: t,
      updatedAt: t,
      schema: templateSchema,
    },
  ];
  await writeTable('templates', templates);

  // ===== 模块（业务域，示例两个新能源模块）=====
  const modules: ModuleItem[] = [
    {
      id: 'mod_shanxi',
      code: 'shanxi',
      name: '山西新能源',
      description: '山西新能源业务域',
      status: 'enabled',
      leader: 'admin',
      icon: 'ep/box',
      envs: {
        dev: { apiPrefix: '/api', baseUrl: 'http://localhost:4000', timeout: 10000, headers: {} },
        prd: { apiPrefix: '/api', baseUrl: 'https://api.shanxi.example.com', timeout: 15000, headers: {} },
      },
      styleSetIds: ['style_shanxi_green', 'style_corporate_blue', 'style_dark'],
      defaultDictScopes: [],
      createdAt: t,
      updatedAt: t,
    },
    {
      id: 'mod_shaanxi',
      code: 'shaanxi',
      name: '陕西新能源',
      description: '陕西新能源业务域',
      status: 'enabled',
      leader: 'admin',
      icon: 'ep/box',
      envs: {
        dev: { apiPrefix: '/api', baseUrl: 'http://localhost:4000', timeout: 10000, headers: {} },
        prd: { apiPrefix: '/api', baseUrl: 'https://api.shaanxi.example.com', timeout: 15000, headers: {} },
      },
      styleSetIds: ['style_shaanxi_orange', 'style_tech_purple', 'style_dark'],
      defaultDictScopes: [],
      createdAt: t,
      updatedAt: t,
    },
  ];
  await writeTable('modules', modules);

  // ===== 样式集（主题 token 覆盖，模块 styleSetIds 勾选）=====
  const styleSets: StyleSet[] = [
    {
      id: 'style_shanxi_green',
      code: 'shanxi_green',
      name: '山西绿主题',
      description: '山西新能源模块主题（绿色品牌色）',
      status: 'enabled',
      tokens: {
        '--primary-color': '#07c160',
        '--primary-color-foreground': '#ffffff',
        '--foreground-color': '#1a2a3a',
        '--foreground-color-secondary': '#5c6b7a',
        '--foreground-color-emphasis': '#0a1628',
        '--foreground-color-active': '#07c160',
        '--background-color': '#f5f7fa',
        '--background-color-subtle': '#eef1f6',
        '--background-color-emphasis': '#e8ecf2',
        '--background-color-white': '#ffffff',
        '--border-color': '#dce1e8',
        '--border-radius': '6px',
      },
      createdAt: t,
      updatedAt: t,
    },
    {
      id: 'style_shaanxi_orange',
      code: 'shaanxi_orange',
      name: '陕西橙主题',
      description: '陕西新能源模块主题（橙色品牌色）',
      status: 'enabled',
      tokens: {
        '--primary-color': '#ff7d00',
        '--primary-color-foreground': '#ffffff',
        '--foreground-color': '#2d1f0e',
        '--foreground-color-secondary': '#8a6d3b',
        '--foreground-color-emphasis': '#1a1008',
        '--foreground-color-active': '#ff7d00',
        '--background-color': '#fdf8f0',
        '--background-color-subtle': '#faf0e0',
        '--background-color-emphasis': '#f5e6cc',
        '--background-color-white': '#ffffff',
        '--border-color': '#ecd5b3',
        '--border-radius': '8px',
      },
      createdAt: t,
      updatedAt: t,
    },
    {
      id: 'style_corporate_blue',
      code: 'corporate_blue',
      name: '企业蓝主题',
      description: '通用企业级蓝色主题（稳重商务风）',
      status: 'enabled',
      tokens: {
        '--primary-color': '#1677ff',
        '--primary-color-foreground': '#ffffff',
        '--foreground-color': '#141414',
        '--foreground-color-secondary': '#595959',
        '--foreground-color-emphasis': '#000000',
        '--foreground-color-active': '#1677ff',
        '--background-color': '#f5f5f5',
        '--background-color-subtle': '#fafafa',
        '--background-color-emphasis': '#e6e6e6',
        '--background-color-white': '#ffffff',
        '--overlay-color': 'rgba(0,0,0,0.45)',
        '--border-color': '#d9d9d9',
        '--border-radius': '6px',
      },
      createdAt: t,
      updatedAt: t,
    },
    {
      id: 'style_tech_purple',
      code: 'tech_purple',
      name: '科技紫主题',
      description: '科技感紫色主题（创新技术风格）',
      status: 'enabled',
      tokens: {
        '--primary-color': '#722ed1',
        '--primary-color-foreground': '#ffffff',
        '--foreground-color': '#1d1029',
        '--foreground-color-secondary': '#6b5a7d',
        '--foreground-color-emphasis': '#0e0816',
        '--foreground-color-active': '#722ed1',
        '--background-color': '#f8f5fc',
        '--background-color-subtle': '#f0eaf7',
        '--background-color-emphasis': '#e3d8f0',
        '--background-color-glass': 'rgba(255,255,255,0.8)',
        '--background-color-white': '#ffffff',
        '--border-color': '#d3bfe8',
        '--border-radius': '10px',
      },
      createdAt: t,
      updatedAt: t,
    },
    {
      id: 'style_dark',
      code: 'dark',
      name: '深色主题',
      description: '全局深色模式（护眼暗色风格）',
      status: 'enabled',
      tokens: {
        '--primary-color': '#4096ff',
        '--primary-color-foreground': '#ffffff',
        '--foreground-color': '#e8e8e8',
        '--foreground-color-secondary': '#8a8a8a',
        '--foreground-color-emphasis': '#ffffff',
        '--foreground-color-active': '#4096ff',
        '--background-color': '#141414',
        '--background-color-subtle': '#1f1f1f',
        '--background-color-emphasis': '#2a2a2a',
        '--background-color-glass': 'rgba(20,20,20,0.85)',
        '--background-color-white': '#1a1a1a',
        '--overlay-color': 'rgba(0,0,0,0.65)',
        '--border-color': '#3a3a3a',
        '--border-radius': '6px',
      },
      createdAt: t,
      updatedAt: t,
    },
  ];
  await writeTable('styleSets', styleSets);

  // ===== 数据源（模块级 API 注册中心，挂 mod_shanxi）=====
  const dataSources: DataSource[] = [
    {
      id: 'ds_user_list',
      code: 'user_list',
      name: '用户列表',
      moduleId: 'mod_shanxi',
      status: 'enabled',
      description: '山西新能源用户列表（HTTP GET）',
      sourceType: 'api',
      autoLoad: true,
      url: '/api/shanxi/users',
      method: 'GET',
      baseApi: '/api/shanxi/users',
      stgApi: 'https://stg.shanxi.example.com/api/users',
      prdApi: 'https://api.shanxi.example.com/api/users',
      timeout: 10000,
      headers: {},
      params: { page: 1, pageSize: 20 },
      result: { code: 'code', codeValue: 0, data: 'data', msg: 'msg' },
      sourceField: 'list',
      mockData: {
        code: 0,
        msg: 'ok',
        data: {
          list: [
            { id: 1, name: '张三', status: 'running' },
            { id: 2, name: '李四', status: 'stopped' },
          ],
          total: 2,
        },
      },
      createdAt: t,
      updatedAt: t,
    },
    {
      id: 'ds_sales_static',
      code: 'sales_static',
      name: '销售统计（静态）',
      moduleId: 'mod_shanxi',
      status: 'enabled',
      description: '销售统计静态数据（无需请求）',
      sourceType: 'static',
      autoLoad: true,
      data: [
        { month: '1月', sales: 1200 },
        { month: '2月', sales: 1500 },
        { month: '3月', sales: 1300 },
      ],
      sourceField: 'data',
      createdAt: t,
      updatedAt: t,
    },
  ];
  await writeTable('dataSources', dataSources);

  // ===== 模块变量（注册中心，挂 mod_shanxi，code 即 varKey 供 {{ vars.code }} 引用）=====
  const variables: ModuleVariable[] = [
    {
      id: 'var_site_name',
      code: 'site_name',
      name: '站点名称',
      moduleId: 'mod_shanxi',
      valueType: 'string',
      value: '山西新能源',
      description: '全站统一站点名称',
      status: 'enabled',
      createdAt: t,
      updatedAt: t,
    },
    {
      id: 'var_page_size',
      code: 'page_size',
      name: '列表分页大小',
      moduleId: 'mod_shanxi',
      valueType: 'number',
      value: 20,
      description: '列表默认每页条数',
      status: 'enabled',
      createdAt: t,
      updatedAt: t,
    },
    {
      id: 'var_show_online',
      code: 'show_online',
      name: '是否显示在线状态',
      moduleId: 'mod_shanxi',
      valueType: 'boolean',
      value: true,
      description: '控制设备列表是否展示在线列',
      status: 'enabled',
      createdAt: t,
      updatedAt: t,
    },
  ];
  await writeTable('variables', variables);

  // ===== 组合组件（挂 mod_shanxi，published；content = Card → Title + Text）=====
  const compCardId = 'Card_device_seed';
  const compTitleId = 'Title_device_seed';
  const compTextId = 'Text_device_seed';
  const mkConfig = (props: Record<string, any>) => ({
    props,
    style: {},
    scopeStyle: {},
    scopeCss: '',
    events: [],
    api: { apiId: null, sourceField: '' },
    source: '',
  });
  const compChildren = [
    {
      id: compTitleId,
      type: 'Title',
      name: '运行中',
      parentId: compCardId,
      config: mkConfig({ text: '2 台运行中', level: 4 }),
      methods: [],
      api: {},
      elements: [],
    },
    {
      id: compTextId,
      type: 'Text',
      name: '风机总数',
      parentId: compCardId,
      config: mkConfig({ text: '风机总数 12 台，在线率 96%' }),
      methods: [],
      api: {},
      elements: [],
    },
  ];
  const components: ComponentAsset[] = [
    {
      id: 'comp_device_status',
      code: 'device_status_card',
      name: '设备状态卡',
      moduleId: 'mod_shanxi',
      description: '设备状态概览卡片（Card → 标题 + 文本）',
      status: 'published',
      visibility: 'module',
      version: 1,
      author: 'admin',
      createdAt: t,
      updatedAt: t,
      content: {
        elements: [
          {
            id: compCardId,
            type: 'Card',
            name: '设备状态卡',
            parentId: undefined,
            elements: [
              { id: compTitleId, type: 'Title', name: '运行中', parentId: compCardId, elements: [] },
              { id: compTextId, type: 'Text', name: '风机总数', parentId: compCardId, elements: [] },
            ],
          },
        ],
        elementsMap: {
          [compCardId]: {
            id: compCardId,
            type: 'Card',
            name: '设备状态卡',
            parentId: undefined,
            config: mkConfig({ title: '设备状态卡', bordered: true }),
            methods: [],
            api: {},
            elements: compChildren,
          },
          [compTitleId]: compChildren[0],
          [compTextId]: compChildren[1],
        },
      },
    },
  ];
  await writeTable('components', components);

  // ===== 字典（1 全局 + 1 模块级）=====
  const dicts: DictItem[] = [
    {
      id: 'dict_device_status',
      dictType: 'device_status',
      dictTypeName: '设备状态',
      moduleId: null,
      items: [
        { code: 'running', label: '运行中', sort: 1 },
        { code: 'stopped', label: '已停机', sort: 2 },
        { code: 'fault', label: '故障', sort: 3 },
      ],
      remark: '全局字典：设备运行状态',
      createdAt: t,
      updatedAt: t,
    },
    {
      id: 'dict_energy_type',
      dictType: 'energy_type',
      dictTypeName: '能源类型',
      moduleId: 'mod_shanxi',
      items: [
        { code: 'wind', label: '风电', sort: 1 },
        { code: 'solar', label: '光伏', sort: 2 },
        { code: 'storage', label: '储能', sort: 3 },
      ],
      remark: '山西新能源模块级字典',
      createdAt: t,
      updatedAt: t,
    },
  ];
  await writeTable('dicts', dicts);

  // ===== 访问统计（近 30 天）=====
  const visits: { date: string; visits: number }[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000);
    const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    visits.push({ date, visits: 40 + Math.floor(Math.random() * 160) });
  }
  await writeTable('visits', visits);

  // ===== 系统设置 =====
  const settings: SystemSettings = {
    siteName: '智能组件库平台',
    logo: '',
    footer: '© 2026 Free Code. All rights reserved.',
    enableRegister: false,
    enableReview: false,
    theme: 'light',
    language: 'zh-CN',
    icp: '',
  };
  await writeObject('settings', settings);

  // ===== 组件配置（运行时规则）=====
  const t5 = now();
  const componentConfigs: ComponentConfigItem[] = [
    // 场景组件
    { id: genId('cc'), type: 'SearchForm', source: 'system', name: '搜索表单', groupName: 'Scene', sort: 0, disabled: false, childTypes: { default: ['Input', 'Select', 'InputNumber', 'DatePicker', 'DatePickerRange', 'Checkbox', 'Switch'] }, createdAt: t5, updatedAt: t5 },
    { id: genId('cc'), type: 'TablePro', source: 'system', name: '业务表格', groupName: 'Scene', sort: 1, disabled: false, childTypes: null, createdAt: t5, updatedAt: t5 },
    { id: genId('cc'), type: 'ChartPro', source: 'system', name: '业务图表', groupName: 'Scene', sort: 2, disabled: false, childTypes: null, createdAt: t5, updatedAt: t5 },
    // 容器组件
    { id: genId('cc'), type: 'PageContainer', source: 'system', name: 'Page容器', groupName: 'Layouts', sort: 0, disabled: false, childTypes: null, createdAt: t5, updatedAt: t5 },
    { id: genId('cc'), type: 'TabPanelPage', source: 'system', name: 'TabPanel容器', groupName: 'Layouts', sort: 1, disabled: false, childTypes: null, createdAt: t5, updatedAt: t5 },
    { id: genId('cc'), type: 'Card', source: 'system', name: 'Card容器', groupName: 'Layouts', sort: 2, disabled: false, childTypes: null, createdAt: t5, updatedAt: t5 },
    { id: genId('cc'), type: 'Form', source: 'system', name: 'Form容器', groupName: 'Layouts', sort: 3, disabled: false, childTypes: { default: ['Input', 'Select', 'InputNumber', 'DatePicker', 'DatePickerRange', 'Checkbox', 'Switch', 'Radio', 'TextArea', 'TimePicker', 'TimePickerRange', 'Segmented', 'Cascader', 'Slider', 'TreeSelect', 'Upload'] }, createdAt: t5, updatedAt: t5 },
    { id: genId('cc'), type: 'Flex', source: 'system', name: 'Flex容器', groupName: 'Layouts', sort: 4, disabled: false, childTypes: null, createdAt: t5, updatedAt: t5 },
    { id: genId('cc'), type: 'Grid', source: 'system', name: 'Grid容器', groupName: 'Layouts', sort: 5, disabled: false, childTypes: null, createdAt: t5, updatedAt: t5 },
    { id: genId('cc'), type: 'Div', source: 'system', name: 'Div容器', groupName: 'Layouts', sort: 6, disabled: false, childTypes: null, createdAt: t5, updatedAt: t5 },
    // 表单组件
    { id: genId('cc'), type: 'Input', source: 'system', name: '文本框', groupName: 'Form', sort: 0, disabled: false, childTypes: null, createdAt: t5, updatedAt: t5 },
    { id: genId('cc'), type: 'InputNumber', source: 'system', name: '数字框', groupName: 'Form', sort: 1, disabled: false, childTypes: null, createdAt: t5, updatedAt: t5 },
    { id: genId('cc'), type: 'Select', source: 'system', name: '下拉框', groupName: 'Form', sort: 2, disabled: false, childTypes: null, createdAt: t5, updatedAt: t5 },
    { id: genId('cc'), type: 'DatePicker', source: 'system', name: '日期', groupName: 'Form', sort: 3, disabled: false, childTypes: null, createdAt: t5, updatedAt: t5 },
    { id: genId('cc'), type: 'DatePickerRange', source: 'system', name: '日期范围', groupName: 'Form', sort: 4, disabled: false, childTypes: null, createdAt: t5, updatedAt: t5 },
    { id: genId('cc'), type: 'Radio', source: 'system', name: '单选框', groupName: 'Form', sort: 5, disabled: false, childTypes: null, createdAt: t5, updatedAt: t5 },
    { id: genId('cc'), type: 'CheckBox', source: 'system', name: '多选框', groupName: 'Form', sort: 6, disabled: false, childTypes: null, createdAt: t5, updatedAt: t5 },
    { id: genId('cc'), type: 'Switch', source: 'system', name: '开关', groupName: 'Form', sort: 7, disabled: false, childTypes: null, createdAt: t5, updatedAt: t5 },
    { id: genId('cc'), type: 'TextArea', source: 'system', name: '多行文本框', groupName: 'Form', sort: 8, disabled: false, childTypes: null, createdAt: t5, updatedAt: t5 },
    // 布局组件
    { id: genId('cc'), type: 'Space', source: 'system', name: '间距', groupName: 'LayoutComp', sort: 0, disabled: false, childTypes: null, createdAt: t5, updatedAt: t5 },
    { id: genId('cc'), type: 'Divider', source: 'system', name: '分割线', groupName: 'LayoutComp', sort: 1, disabled: false, childTypes: null, createdAt: t5, updatedAt: t5 },
    { id: genId('cc'), type: 'Row', source: 'system', name: '行组件', groupName: 'LayoutComp', sort: 2, disabled: false, childTypes: null, createdAt: t5, updatedAt: t5 },
    { id: genId('cc'), type: 'Col', source: 'system', name: '列组件', groupName: 'LayoutComp', sort: 3, disabled: false, childTypes: null, createdAt: t5, updatedAt: t5 },
    // 图表组件
    { id: genId('cc'), type: 'PieChart', source: 'system', name: '饼图', groupName: 'Charts', sort: 0, disabled: false, childTypes: null, createdAt: t5, updatedAt: t5 },
    { id: genId('cc'), type: 'LineChart', source: 'system', name: '折线图', groupName: 'Charts', sort: 1, disabled: false, childTypes: null, createdAt: t5, updatedAt: t5 },
    { id: genId('cc'), type: 'ColumnChart', source: 'system', name: '柱状图', groupName: 'Charts', sort: 2, disabled: false, childTypes: null, createdAt: t5, updatedAt: t5 },
    { id: genId('cc'), type: 'BarChart', source: 'system', name: '条形图', groupName: 'Charts', sort: 3, disabled: false, childTypes: null, createdAt: t5, updatedAt: t5 },
    { id: genId('cc'), type: 'TinyLine', source: 'system', name: '迷你折线图', groupName: 'Charts', sort: 4, disabled: false, childTypes: null, createdAt: t5, updatedAt: t5 },
    { id: genId('cc'), type: 'TinyColumn', source: 'system', name: '迷你柱形图', groupName: 'Charts', sort: 5, disabled: false, childTypes: null, createdAt: t5, updatedAt: t5 },
    { id: genId('cc'), type: 'Progress', source: 'system', name: '进度条', groupName: 'Charts', sort: 6, disabled: false, childTypes: null, createdAt: t5, updatedAt: t5 },
    { id: genId('cc'), type: 'RingProgress', source: 'system', name: '进度环图', groupName: 'Charts', sort: 7, disabled: false, childTypes: null, createdAt: t5, updatedAt: t5 },
    // 功能组件
    { id: genId('cc'), type: 'Tabs', source: 'system', name: '标签页', groupName: 'Functional', sort: 0, disabled: false, childTypes: null, createdAt: t5, updatedAt: t5 },
    { id: genId('cc'), type: 'Button', source: 'system', name: '按钮', groupName: 'Functional', sort: 1, disabled: false, childTypes: null, createdAt: t5, updatedAt: t5 },
    // 基础组件
    { id: genId('cc'), type: 'Image', source: 'system', name: '图片', groupName: 'BasicComp', sort: 0, disabled: false, childTypes: null, createdAt: t5, updatedAt: t5 },
    { id: genId('cc'), type: 'Title', source: 'system', name: '标题', groupName: 'BasicComp', sort: 1, disabled: false, childTypes: null, createdAt: t5, updatedAt: t5 },
    { id: genId('cc'), type: 'Text', source: 'system', name: '文本', groupName: 'BasicComp', sort: 2, disabled: false, childTypes: null, createdAt: t5, updatedAt: t5 },
    { id: genId('cc'), type: 'Link', source: 'system', name: '超链接', groupName: 'BasicComp', sort: 3, disabled: false, childTypes: null, createdAt: t5, updatedAt: t5 },
  ];
  await writeTable('componentConfigs', componentConfigs);

  // ===== 审计日志（留空）=====
  const logs: LogItem[] = [];
  await writeTable('logs', logs);
}
