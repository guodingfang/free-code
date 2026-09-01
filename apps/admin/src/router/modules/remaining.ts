const Layout = () => import("@/layout/index.vue");

/** 全屏路由（不参与菜单） */
export default [
  {
    path: "/login",
    name: "Login",
    component: () => import("@/views/login"),
    meta: {
      title: "登录",
      showLink: false
    }
  },
  // 全屏403（无权限访问）
  {
    path: "/403",
    name: "Forbidden",
    component: () => import("@/views/forbidden"),
    meta: {
      title: "403",
      showLink: false
    }
  },
  // 全屏404（页面不存在）
  {
    path: "/404",
    name: "NotFound",
    component: () => import("@/views/error/404"),
    meta: {
      title: "404",
      showLink: false
    }
  },
  // 标签页刷新中转
  {
    path: "/redirect",
    component: Layout,
    meta: {
      title: "加载中...",
      showLink: false
    },
    children: [
      {
        path: "/redirect/:path(.*)",
        name: "Redirect",
        component: () => import("@/layout/redirect.vue")
      }
    ]
  },
  // 兜底 404（页面不存在）
  {
    path: "/:pathMatch(.*)*",
    name: "PageNotFound",
    component: () => import("@/views/error/404"),
    meta: {
      title: "404",
      showLink: false
    }
  }
] satisfies Array<RouteConfigsTable>;
