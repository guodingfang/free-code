const Layout = () => import("@/layout/index.vue");

/**
 * 管理端静态路由（pure-admin 格式）。
 * 分组：工作台 → 页面管理 → 模块管理 → 模板管理 → 资产管理 → 系统管理
 */
export default [
  // ========== 工作台 ==========
  {
    path: "/",
    name: "Home",
    component: Layout,
    redirect: "/admin/dashboard",
    meta: {
      icon: "ep/monitor",
      title: "工作台",
      rank: 0,
    },
    children: [
      {
        path: "/admin/dashboard",
        name: "Dashboard",
        component: () => import("@/views/dashboard"),
        meta: {
          title: "数据看板",
          menuCode: "dashboard",
          icon: "ep/monitor",
          keepAlive: true,
        },
      },
    ],
  },
  // ========== 页面管理 ==========
  {
    path: "/admin/pages",
    name: "PageManage",
    component: () => import("@/views/pages"),
    meta: {
      title: "页面管理",
      menuCode: "pages",
      icon: "ep/document",
      rank: 1,
      keepAlive: true,
    },
  },
  {
    path: "/admin/pages/trash",
    name: "PageTrash",
    component: () => import("@/views/pages/Trash"),
    meta: {
      title: "回收站",
      menuCode: "pages.trash",
      icon: "ep/delete",
      rank: 2,
      showLink: false,
      keepAlive: true,
    },
  },
  // ========== 组件管理 ==========
  {
    path: "/admin/components",
    name: "ComponentManage",
    component: () => import("@/views/components"),
    meta: {
      title: "组件管理",
      menuCode: "components",
      icon: "ep/cpu",
      rank: 2,
      keepAlive: true,
    },
  },
  // ========== 模块管理 ==========
  {
    path: "/admin/modules",
    name: "ModuleManage",
    component: () => import("@/views/modules"),
    meta: {
      title: "模块管理",
      menuCode: "modules",
      icon: "ep/box",
      rank: 3,
      keepAlive: true,
    },
  },
  {
    path: "/admin/modules/:id",
    name: "ModuleDetail",
    component: () => import("@/views/modules/detail"),
    meta: {
      title: "模块详情",
      menuCode: "modules",
      showLink: false,
      keepAlive: true,
    },
  },
  // ========== 模板管理 ==========
  {
    path: "/admin/templates",
    name: "TemplateManage",
    component: () => import("@/views/templates"),
    meta: {
      title: "模板管理",
      menuCode: "templates",
      icon: "ep/files",
      rank: 4,
      keepAlive: true,
    },
  },
  // ========== 资产管理 ==========
  {
    path: "/admin/assets",
    name: "AssetManage",
    redirect: "/admin/assets/dicts",
    meta: {
      icon: "ep/briefcase",
      title: "资产管理",
      rank: 5,
    },
    children: [
      {
        path: "dicts",
        name: "DictManage",
        component: () => import("@/views/dicts"),
        meta: {
          title: "字典管理",
          menuCode: "dicts",
          icon: "ep/collection",
          keepAlive: true,
        },
      },
      {
        path: "stylesets",
        name: "StyleSetManage",
        component: () => import("@/views/stylesets"),
        meta: {
          title: "样式集管理",
          menuCode: "styleSets",
          icon: "ep/brush",
          keepAlive: true,
        },
      },
      {
        path: "datasources",
        name: "DataSourceManage",
        component: () => import("@/views/datasources"),
        meta: {
          title: "数据源管理",
          menuCode: "dataSources",
          icon: "ep/connection",
          keepAlive: true,
        },
      },
      {
        path: "variables",
        name: "VariableManage",
        component: () => import("@/views/variables"),
        meta: {
          title: "变量管理",
          menuCode: "variables",
          icon: "ep/operation",
          keepAlive: true,
        },
      },
    ],
  },
  // ========== 系统管理 ==========
  {
    path: "/admin/system",
    name: "SystemManage",
    redirect: "/admin/system/users",
    meta: {
      icon: "ep/setting",
      title: "系统管理",
      rank: 6,
    },
    children: [
      {
        path: "users",
        name: "UserManage",
        component: () => import("@/views/users"),
        meta: {
          title: "用户管理",
          menuCode: "users",
          icon: "ep/user",
          keepAlive: true,
        },
      },
      {
        path: "roles",
        name: "RoleManage",
        component: () => import("@/views/roles"),
        meta: {
          title: "角色管理",
          menuCode: "roles",
          icon: "ep/user-filled",
          keepAlive: true,
        },
      },
      {
        path: "menus",
        name: "MenuManage",
        component: () => import("@/views/menus"),
        meta: {
          title: "菜单管理",
          menuCode: "menus",
          icon: "ep/menu",
          keepAlive: true,
        },
      },
      {
        path: "logs",
        name: "LogManage",
        component: () => import("@/views/logs"),
        meta: {
          title: "操作日志",
          menuCode: "logs",
          icon: "ep/document",
          keepAlive: true,
        },
      },
      {
        path: "settings",
        name: "SystemSettings",
        component: () => import("@/views/settings"),
        meta: {
          title: "系统设置",
          menuCode: "settings",
          icon: "ep/tools",
          keepAlive: true,
        },
      },
    ],
  },
] satisfies Array<RouteConfigsTable>;
