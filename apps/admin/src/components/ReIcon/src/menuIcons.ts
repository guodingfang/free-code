import type { Component } from 'vue';

/**
 * 菜单图标表。
 *
 * 管理端菜单图标来自路由 `meta.icon`（静态路由 + 后端菜单的 icon 字段），历史数据里是 `ep/monitor`
 * 这类 Element Plus 图标名，描边粗细和整体风格与编辑器端（lucide）不一致。这里集中维护一套 lucide
 * 图标，菜单里统一写 `lucide:<名字>`（裸名字也认），由 `resolveMenuIcon` 解析成真正渲染的组件。
 *
 * 新增图标：在下面 import 后补进 `menuIcons`。没登记的名字会返回 undefined，`useRenderIcon`
 * 会退回原来的 iconify 解析逻辑，不会报错。
 */
import LayoutDashboard from '~icons/lucide/layout-dashboard';
import Gauge from '~icons/lucide/gauge';
import ChartLine from '~icons/lucide/chart-line';
import ChartColumn from '~icons/lucide/chart-column';
import ChartPie from '~icons/lucide/chart-pie';
import FileText from '~icons/lucide/file-text';
import FileClock from '~icons/lucide/file-clock';
import SquarePen from '~icons/lucide/square-pen';
import Trash2 from '~icons/lucide/trash-2';
import Blocks from '~icons/lucide/blocks';
import ComponentIcon from '~icons/lucide/component';
import Package from '~icons/lucide/package';
import Boxes from '~icons/lucide/boxes';
import Puzzle from '~icons/lucide/puzzle';
import Layers from '~icons/lucide/layers';
import LayoutTemplate from '~icons/lucide/layout-template';
import FolderOpen from '~icons/lucide/folder-open';
import FolderTree from '~icons/lucide/folder-tree';
import BookOpen from '~icons/lucide/book-open';
import Palette from '~icons/lucide/palette';
import Database from '~icons/lucide/database';
import HardDrive from '~icons/lucide/hard-drive';
import Server from '~icons/lucide/server';
import Plug from '~icons/lucide/plug';
import Link from '~icons/lucide/link';
import Webhook from '~icons/lucide/webhook';
import Variable from '~icons/lucide/variable';
import Settings from '~icons/lucide/settings';
import Settings2 from '~icons/lucide/settings-2';
import SlidersHorizontal from '~icons/lucide/sliders-horizontal';
import Users from '~icons/lucide/users';
import User from '~icons/lucide/user';
import ShieldCheck from '~icons/lucide/shield-check';
import KeyRound from '~icons/lucide/key-round';
import Lock from '~icons/lucide/lock';
import MenuIcon from '~icons/lucide/menu';
import ListTree from '~icons/lucide/list-tree';
import List from '~icons/lucide/list';
import ScrollText from '~icons/lucide/scroll-text';
import History from '~icons/lucide/history';
import Workflow from '~icons/lucide/workflow';
import Calendar from '~icons/lucide/calendar';
import Timer from '~icons/lucide/timer';
import Globe from '~icons/lucide/globe';
import Bell from '~icons/lucide/bell';
import Search from '~icons/lucide/search';
import LogOut from '~icons/lucide/log-out';
import ChevronDown from '~icons/lucide/chevron-down';
import ChevronUp from '~icons/lucide/chevron-up';
import ChevronLeft from '~icons/lucide/chevron-left';
import ChevronRight from '~icons/lucide/chevron-right';
import PanelLeft from '~icons/lucide/panel-left';
import Plus from '~icons/lucide/plus';
import Pencil from '~icons/lucide/pencil';
import Copy from '~icons/lucide/copy';
import Download from '~icons/lucide/download';
import Upload from '~icons/lucide/upload';
import RefreshCw from '~icons/lucide/refresh-cw';
import Play from '~icons/lucide/play';
import CircleCheck from '~icons/lucide/circle-check';
import TriangleAlert from '~icons/lucide/triangle-alert';
import Info from '~icons/lucide/info';
import Maximize from '~icons/lucide/maximize';
import Minimize from '~icons/lucide/minimize';

/** 可直接在菜单里书写的图标名（`lucide:<key>` 或裸 key）。 */
export const menuIcons: Record<string, Component> = {
  'layout-dashboard': LayoutDashboard,
  gauge: Gauge,
  'chart-line': ChartLine,
  'chart-column': ChartColumn,
  'chart-pie': ChartPie,
  'file-text': FileText,
  'file-clock': FileClock,
  'square-pen': SquarePen,
  'trash-2': Trash2,
  blocks: Blocks,
  component: ComponentIcon,
  package: Package,
  boxes: Boxes,
  puzzle: Puzzle,
  layers: Layers,
  'layout-template': LayoutTemplate,
  'folder-open': FolderOpen,
  'folder-tree': FolderTree,
  'book-open': BookOpen,
  palette: Palette,
  database: Database,
  'hard-drive': HardDrive,
  server: Server,
  plug: Plug,
  link: Link,
  webhook: Webhook,
  variable: Variable,
  settings: Settings,
  'settings-2': Settings2,
  'sliders-horizontal': SlidersHorizontal,
  users: Users,
  user: User,
  'shield-check': ShieldCheck,
  'key-round': KeyRound,
  lock: Lock,
  menu: MenuIcon,
  'list-tree': ListTree,
  list: List,
  'scroll-text': ScrollText,
  history: History,
  workflow: Workflow,
  calendar: Calendar,
  timer: Timer,
  globe: Globe,
  bell: Bell,
  search: Search,
  'log-out': LogOut,
  'chevron-down': ChevronDown,
  'chevron-up': ChevronUp,
  'chevron-left': ChevronLeft,
  'chevron-right': ChevronRight,
  'panel-left': PanelLeft,
  plus: Plus,
  pencil: Pencil,
  copy: Copy,
  download: Download,
  upload: Upload,
  'refresh-cw': RefreshCw,
  play: Play,
  'circle-check': CircleCheck,
  'triangle-alert': TriangleAlert,
  info: Info,
  maximize: Maximize,
  minimize: Minimize,
};

/**
 * 历史图标名 → 新图标名。
 *
 * 覆盖静态路由里用过的 `ep/*`、pure-admin 外壳用过的 `ri/*`，以及后端菜单里可能出现的裸名字
 * 与菜单编码。老的图标字符串不用逐条改，就能直接显示成新图标。
 */
export const legacyMenuIcons: Record<string, string> = {
  // Element Plus 图标名（ep/xxx 去掉前缀）
  monitor: 'layout-dashboard',
  dashboard: 'layout-dashboard',
  document: 'file-text',
  pages: 'file-text',
  delete: 'trash-2',
  cpu: 'blocks',
  components: 'blocks',
  box: 'package',
  modules: 'package',
  files: 'layout-template',
  templates: 'layout-template',
  briefcase: 'folder-open',
  assets: 'folder-open',
  collection: 'book-open',
  dicts: 'book-open',
  brush: 'palette',
  stylesets: 'palette',
  connection: 'database',
  datasources: 'database',
  operation: 'variable',
  variables: 'variable',
  setting: 'settings-2',
  system: 'settings-2',
  'user-filled': 'shield-check',
  roles: 'shield-check',
  tools: 'sliders-horizontal',
  'user-cog': 'shield-check',
  clock: 'history',
  folder: 'folder-open',
  picture: 'chart-pie',
  // Remix 图标名（ri/xxx 去掉前缀）
  'search-line': 'search',
  'notification-3-line': 'bell',
  'settings-3-line': 'settings',
  'logout-circle-r-line': 'log-out',
  'fullscreen-fill': 'maximize',
  'fullscreen-exit-fill': 'minimize',
  'file-list-line': 'file-text',
  'arrow-down-bold': 'chevron-down',
  'arrow-down-s-line': 'chevron-down',
  'arrow-up-bold': 'chevron-up',
  'arrow-up-s-line': 'chevron-up',
  'arrow-left-bold': 'chevron-left',
  'arrow-left-s-line': 'chevron-left',
  'arrow-right-bold': 'chevron-right',
  'arrow-right-s-line': 'chevron-right',
};

/**
 * 把菜单里的图标描述解析成可直接渲染的组件。
 *
 * 支持 `lucide:layout-dashboard`、`lucide/layout-dashboard`、`layout-dashboard`，
 * 以及历史写法 `ep/monitor`、`ri/search-line`。解析不出来返回 undefined，由调用方兜底。
 */
export function resolveMenuIcon(icon?: unknown): Component | undefined {
  if (typeof icon !== 'string') return undefined;
  const raw = icon.trim();
  if (!raw) return undefined;

  const direct = raw.replace(/^lucide[:/-]/i, '');
  if (menuIcons[direct]) return menuIcons[direct];

  const legacyName = raw.replace(/^(?:ep|ri)[:/-]/i, '');
  const alias = legacyMenuIcons[legacyName] ?? legacyMenuIcons[raw];
  return alias ? menuIcons[alias] : undefined;
}
