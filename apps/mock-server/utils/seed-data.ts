import type {
  LogItem,
  PageSchema,
  PageStatus,
  PageVersionRecord,
  RoleItem,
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

  // ===== 页面（从 mockPageData 派生：1 已发布 + 1 草稿）=====
  const clone = <T>(src: T): T => JSON.parse(JSON.stringify(src)) as T;
  const mainSchema = clone<PageSchema>(pageData as unknown as PageSchema);
  const draftSchema = clone<PageSchema>(pageData as unknown as PageSchema);
  draftSchema.pageId = 'pg_draft_001';
  draftSchema.pageName = '产品中心';

  const pages: {
    id: string;
    name: string;
    description?: string;
    status: PageStatus;
    version: number;
    author: string;
    preview_img: string;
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

  // ===== 访问统计（近 30 天）=====
  const visits: { date: string; visits: number }[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000);
    const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    visits.push({ date, visits: 40 + Math.floor(Math.random() * 160) });
  }
  await writeTable('visits', visits);

  // ===== 系统设置 =====
  const settings: SystemSettings = { siteName: '智能组件库平台', enableRegister: false, enableReview: false };
  await writeObject('settings', settings);

  // ===== 审计日志（留空）=====
  const logs: LogItem[] = [];
  await writeTable('logs', logs);
}
