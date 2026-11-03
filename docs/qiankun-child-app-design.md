# 页面作为乾坤子应用：实现说明

## Context

`packages/components/src/MicroApp/QiankunApp` 是**宿主侧**能力：在当前页面里用 `loadMicroApp` 把别人的子应用挂进画布容器，解决「本平台页面嵌别人」。

本文档描述反方向：**把本平台配置出来的一页，作为乾坤子应用交给外部父应用加载**。

落地方式是拆成两个应用，共用渲染器运行时包：

- 独立站点 `apps/renderer`：`main.ts` → router → `views/demo` → `RendererRoot`，保持原行为；
- 子应用 `apps/renderer-micro`：`main.ts` 用 `vite-plugin-qiankun` 的 `renderWithQiankun` 暴露乾坤生命周期 → router → `views/micro` → 同一个 `RendererRoot`；
- 子应用只有**一份入口**（部署根 `index.html`，构建时被插件改写成 classic 脚本里的 `import()`），页面由路由决定：父应用访问 `<activeRule>/<pageId>/`，子应用用自己的 router 匹配 `/:pageId` 取 id；
- 两者共用 `packages/renderer/src/runtime` 的页面 / 模块 / 样式集取数与请求客户端，不各自维护一套；
- 页面是否允许被集成，写在页面 schema 的 `config.microApp`，由编辑器「页面设置 → 子应用服务」维护。

两个应用各自有 `package.json / tsconfig / vite.config`，依赖清单互不牵连：改子应用不会影响站点构建，站点也不产生子应用特有的入口与产物。

`apps/renderer-micro/src` 与站点同构：

```text
src/
├── App.tsx              # ElConfigProvider + RouterView
├── main.ts              # 乾坤生命周期（renderWithQiankun）+ 建实例、装 router / pinia、挂到容器
├── config/runtime.ts    # props 兜底（routerBase / apiBaseURL / 令牌）+ 请求基础设施注入
├── router/
│   ├── index.ts         # createMicroRouter(base)
│   └── modules/index.ts # /:pageId + catch-all
├── views/micro/index.tsx # 路由参数 → 页面数据 → RendererRoot
├── composables/useMicroProps.ts
├── types/index.ts       # MicroProps
└── env.d.ts
```

---

## 一、能力边界

**已实现**

1. 父应用通过 `registerMicroApps` / `loadMicroApp` 加载任一已开启子应用服务的页面；
2. `bootstrap / mount / unmount` 可反复调用，`unmount` 后重新 `mount` 是全新 Pinia / router 实例；
3. 页面、模块上下文、样式集、主题模式、请求地址、登录凭证都可从父应用注入；
4. 子应用不改写父应用 `<html>`、history、全局变量；
5. 一份入口 HTML 服务所有页面：`<activeRule>/<pageId>/` 由子应用 router 解析，页面 id 走路由参数；
6. 不经过乾坤直接打开 `/<pageId>/` 时入口 HTML 自己挂载（同一套逻辑）。

**非目标**

- 子应用内部多页面路由 / 菜单；
- 子应用独立登录流程；
- 编辑器里「一键发布为子应用」的产物管理；
- 后端侧的页面-父应用授权表（`enabled` 只是运行时开关，不替代接口权限）。

---

## 二、页面级配置 `PageConfig.microApp`

类型定义在 `packages/types/src/microApp.ts`，随页面 schema 落库：

```ts
export interface PageMicroAppConfig {
  /** 是否允许作为子应用被挂载；缺省 false */
  enabled: boolean;
  /** inherit 跟随父应用 props.mode，否则固定亮 / 暗 */
  themeMode?: 'inherit' | 'light' | 'dark';
}
```

只保留运行时真正消费的两项。入口地址、应用名、允许来源都属于部署层，不写进页面 schema——编辑器里改了也不会生效的配置项一律不放。

配套纯函数（编辑器与入口共用，单测见 `tests/types/microAppConfig.test.ts`）：

| 函数                                           | 作用                                                                      |
| ---------------------------------------------- | ------------------------------------------------------------------------- |
| `resolveMicroAppConfig(source)`                | 补默认值：`enabled: false` / `themeMode: 'inherit'`，并剥掉旧版遗留字段   |
| `isMicroAppEnabled(source)`                    | 只有显式 `enabled === true` 才放行                                        |
| `resolveMicroAppPageName(pageId)`              | 按页单独部署时的应用名约定：`free-code-page-{pageId}`                     |
| `resolveMicroAppThemeMode(source, parentMode)` | 显式 light/dark 优先；`inherit` 时父应用 `props.mode === 'dark'` 才是暗色 |

持久化链路：

- `PageConfig` 增加 `microApp?: PageMicroAppConfig`，`createDefaultPageConfig()` 给出关闭态默认值；
- `apps/editor/src/api/modules/page.ts` 的 `toPageConfig` 用 `resolveMicroAppConfig` 归一，旧页面里的 `appName / delivery / allowedOrigins` 在加载时被剥离；
- `usePageStore.setMicroAppConfig(partial)` 是唯一写入入口；
- 保存走 `pageStore.$state` 序列化，无需额外字段。

编辑器 UI 在 `PageSetting` 的「子应用服务」区块，只保留两个可编辑项：

- 开关（`enabled`）、主题（`themeMode`）；
- 只读展示入口地址 / 应用名 / 页面地址；
- 「复制接入代码」生成 `loadMicroApp` 片段；
- 入口基址优先 `VITE_MICRO_URL`，否则 `VITE_RENDERER_URL || 'http://localhost:9542'`。

页面数据交付方式不是页面配置：入口始终「`props.page` 优先，`pageId` 兜底」，两种交付方式都能跑；允许来源必须在部署层 CORS / 页面权限里落实。

---

## 三、MicroProps 契约

`apps/renderer-micro/src/types/index.ts`：

```ts
export interface MicroProps {
  /** 整页 schema；与 pageId 同时传时 page 优先 */
  page?: PageSchema | null;
  pageId?: string;
  /** 模块上下文（L1 拦截器 / envs / 样式集关联）；不传时按 page.moduleId 自取 */
  module?: ModuleItem | null;
  styleSets?: StyleSet[];
  /** 覆盖页面级样式集 id */
  styleSetIds?: string[];
  /** 父应用主题；页面配置 themeMode=inherit 时生效 */
  mode?: 'light' | 'dark';
  baseTokens?: Record<string, string>;
  /** 页面接口与平台接口的 baseURL；相对路径接口依赖它 */
  apiBaseURL?: string;
  /** 只用于请求头，不写 localStorage */
  accessToken?: string;
  /** 动态令牌（父应用换牌后无需重新 mount）；优先于 accessToken */
  accessTokenProvider?: () => string;
  /** 路由 base：config/runtime.ts 按 URL 去掉尾部 pageId 自动填（父应用 activeRule 前缀） */
  routerBase?: string;
  effectsEnabled?: boolean;
  /** 预留：父子契约版本 */
  apiVersion?: number;
  /** 乾坤注入的容器 */
  container?: HTMLElement;
  setGlobalState?: (state: Record<string, any>) => void;
  onGlobalStateChange?: (callback: (state: Record<string, any>, previous: Record<string, any>) => void) => void;
}
```

约定：

- 页面 schema 里配的绝对地址不受 `apiBaseURL` 影响；
- `accessToken` / `accessTokenProvider` 只进请求头；子应用不发起 1002 换牌；
- 页面 id 来源优先级：路由参数 `/:pageId` → `props.pageId`；整页 `props.page` 始终优先于两者；
- 挂载后若页面 `config.microApp.enabled !== true`，渲染「该页面未开启子应用服务」，不渲染组件树；
- 页面取不到时渲染「页面数据未提供或加载失败」；路由里没有 pageId 且没传 `props.page` 时提示 `缺少页面 ID：请通过 /<pageId>/ 访问`。

---

## 四、生命周期

生命周期在 `apps/renderer-micro/src/main.ts` 里用 `renderWithQiankun(...)` 注册；插件注入的 classic 脚本负责把它挂到 `window['free-code-renderer']`（内部是 promise 等待入口模块注册完成）：

1. `mount` 先拆掉旧实例并 `generation += 1`；`router.isReady()` 期间被 unmount 的新实例会自己 dispose；
2. `resolveMicroProps(props)`（`config/runtime.ts`）补齐路由 base（URL 去掉尾部 pageId 的前缀）、`apiBaseURL`（子应用 origin + `/api`）、令牌兜底（同源 `localStorage.token`）；
3. `configureRuntime(props)`（同在 `config/runtime.ts`）在加载页面前写入请求基础设施（baseURL / token provider / 关闭换牌）；
4. 用 `createMicroRouter(props.routerBase || '/')` 建 router，`provide` 乾坤 props 给视图；
5. `views/micro` 监听 `route.params.pageId`，变化即重载页面；晚到的上一次加载结果按代号丢弃；
6. `loadPageRuntime` 统一加载页面：只走 `GET /pages/published`（模块 / 样式集 / 字典由聚合带回）；不带 env 即生产匿名读取，`env=dev`（编辑器预览，带票据）返回工作副本；`fallbackToDemo: false`；
7. 挂载点优先 `props.container.querySelector('#app')`，退回容器本身；无容器时才用 `document.querySelector('#app')`；
8. `resolveMicroAppThemeMode` + `pickStyleSetIdForMode` 只算出一个模式对应的样式集；
9. `RendererRoot` 固定 `applyThemeToRoot={false}`，token 只落在组件根节点；
10. 每个实例 `createApp(App).use(createPinia()).use(router)`，实例间不共享 store / router；
11. `unmount` 只 `app.unmount()`（router 的 popstate 监听随 `install` 注册的 unmount 钩子一起摘掉），不清理父应用全局状态；
12. 不在乾坤里（`qiankunWindow.__POWERED_BY_QIANKUN__` 为假）时，模块加载完自己挂载到 `#app`，直接访问 `/<pageId>/` 也能看；
13. `update` 是空实现：运行时配置只在 mount 注入，父应用改 props 需要 `unmount` + `mount`。

首次导航由 vue-router 在 install 时以 `replace` 完成（`finalizeNavigation` 对首跳固定用 replace），不会在父应用历史里多压一条记录。

`packages/renderer/src/runtime/pageRuntime.ts` 是唯一加载入口，独立站点与子应用都调用它，顺序固定为：

```text
页面（props.page / 发布快照 pageId / 工作副本或演示页回落）
  → 模块（发布快照已聚合带回；缺失或换主题模块时才查 modules/detail）
  → 样式集 id（页面三态优先，退回模块）
  → 样式集内容（发布快照已带回；缺失时才按目录拉取）
```

发布快照走 `publicRendererRequestClient`（`anonymous: true`：不注入 authorization、不装 1002 换牌，业务失败不弹提示），因此匿名访问不依赖登录态；快照不可用（未发布 / 已下线统一 1100）时，只有持有登录态才回落 `GET /pages/detail` 工作副本。

---

## 五、构建与部署

### 5.1 形态：Vite 应用构建 + vite-plugin-qiankun

乾坤的 `import-html-entry` 只执行 classic script，不认 `<script type="module">`；classic script 里可以 `import()` ESM。`vite-plugin-qiankun` 正好做这两件事：

- `transformIndexHtml` 把入口 `<script type="module" src="/src/main.ts">` 改写成 classic 脚本里的 `import('<部署源>/static/js/index-<hash>.js')`；
- 在页面末尾追加 helper，注册 `window['free-code-renderer']` 的 `bootstrap / mount / unmount / update`（内部用 promise 等入口模块调用 `renderWithQiankun`）。

不用 UMD / lib 单文件：renderer 的重依赖都是动态 import，UMD 单文件会被强制内联成数 MB；应用构建保留动态 chunk，echarts / vxe / qiankun 仍按需加载。

代价：生产 `base` 必须是绝对源（见 5.2）；插件实现停在 2023 年，升级 Vite 后必须重跑 5.5 的探针。

### 5.2 `apps/renderer-micro/vite.config.ts`

```ts
const microOrigin = (env.VITE_MICRO_ORIGIN || '').trim().replace(/\/+$/, '');
const shared = createViteConfig({
  dirname: __dirname,
  port: 9542,
  plugins: [qiankun('free-code-renderer', { useDevMode: true })],
  server: { origin: microOrigin || undefined, proxy },
});

export default defineConfig(({ command, mode }) => ({
  ...shared,
  base: command === 'build' ? `${microOrigin}/` : '/',
}));
```

注意：

- **生产 `base` 必须是绝对源**：插件产出的入口是 `import('<base>static/js/index-<hash>.js')`，classic 脚本在父应用上下文里 eval，相对地址会按父应用文档解析。`VITE_MICRO_ORIGIN` 取父应用 `entry` 的地址（`.env` 默认 `http://192.168.9.123:9542`），换部署主机要改它并重新构建。
- `useDevMode: true`：dev 下也把 `/@vite/client` 改写成 `import()`，父应用能直接加载 dev server。该模式与 HMR 插件冲突（插件 README 明说），本地调页面建议直接开 `/<pageId>/`。
- 不再需要 `define process.env.NODE_ENV`：应用构建由 Vite 自动替换，lib 模式才需要手工补。
- 不需要自定义构建脚本：`dist/index.html` 由 Vite 直接产出，插件在构建期完成改写。

构建命令：`vue-tsc --noEmit && vite build`（根 `pnpm build` 会带到）。

产物（2026-11-02 构建）：

```text
apps/renderer-micro/dist/
├── index.html            # 插件改写后的 classic 入口 + helper
├── static/js/*.js        # 入口 / vue / element-plus 等按 chunk 拆分
├── static/css/*.css      # 样式（import-html-entry 会把 <link> 拉成内联样式）
└── static/...            # 其余静态资源
```

产物必须部署在 `VITE_MICRO_ORIGIN` 指向的源根：`index.html` 里的入口与资源都是绝对地址。

### 5.3 入口 HTML 与路由约定

`index.html` 是唯一入口，只有一行入口脚本：

```html
<script type="module" src="/src/main.ts"></script>
```

它同时服务两种打开方式：

- **父应用嵌入**：`entry` 指向部署根（如 `http://host:9542`），父应用路由为 `<activeRule>/<pageId>/`；
- **直接访问**：打开 `http://host:9542/<pageId>/`，`main.ts` 检测到不在乾坤里，自己挂载。

页面 id 的来源顺序：路由参数 `/:pageId` → `props.pageId`；整页 `props.page` 始终优先。路由 base 在 `config/runtime.ts` 里算：`location.pathname` 去掉尾部数字段即父应用 activeRule 前缀，独立访问为 `/`。父应用显式传 `props.routerBase` 时以它为准。

应用名固定写在 `vite.config.ts` 的 `qiankun('free-code-renderer')`，必须与父应用 `registerMicroApps` / `loadMicroApp` 的 `name` 完全一致。

### 5.4 部署要求

- `dist` 整目录部署在 `VITE_MICRO_ORIGIN` 指向的源根（`index.html` 里是绝对地址）；
- 子应用静态资源允许父应用域名跨域（CORS）；
- 父应用 CSP 若限制 `script-src` / `connect-src`，需放行子应用域名与接口域名；
- 入口模块由原生 ESM 加载，不在乾坤沙箱里：判断是否嵌入运行时必须用插件导出的 `qiankunWindow`，不要直接读写全局做隔离假设；
- 子应用升级保持 `MicroProps` 向后兼容：新增字段可选，不改已有字段语义。

### 5.5 本地开发

```bash
pnpm dev:renderer-micro            # 或：pnpm --filter renderer-micro dev
```

Vite dev server 在 `:9542`，只有一套入口：

| 路径               | 用途                    | 特点                                                                    |
| ------------------ | ----------------------- | ----------------------------------------------------------------------- |
| `/`                | 父应用 `entry` 拉的入口 | 插件把 `/@vite/client` 与 `/src/main.ts` 都改成 classic 脚本里的 import |
| `/<pageId>/`       | 不用乾坤、直接看页面    | 同一份 HTML；没有 `window.proxy`，`main.ts` 自己挂载                    |

要点：

- **根路径的 HTML 交给插件处理**：`useDevMode: true` 时插件在 `configureServer` 里把 Vite 注入的 module script 改成 `import()`，父应用的 eval 不会因为 `<script type="module">` 语法报错。
- **入口模块用绝对地址**：dev 下 import 地址由 `__INJECTED_PUBLIC_PATH_BY_QIANKUN__`（= entry 所在目录，即 dev server 根）拼出，模块内的 `/src/*`、`/@fs/*`、`/node_modules/.vite/deps/*` 按子应用 origin 解析，跨域模块图成立。
- **请求兜底**：没传 `apiBaseURL` 时用子应用自己的 `http://<host>:9542/api`（dev 下走代理到网关）；没传 `accessToken` / `accessTokenProvider` 时现取同源 `localStorage.token`（父应用登录态）。
- `server.origin` 取 `VITE_MICRO_ORIGIN`（本地 `.env`），须与父应用 entry 的主机一致。
- 新增依赖（如 vue-router）后如果 dev server 报 `Failed to resolve import`，重启一次 dev server——Vite 的解析缓存不会感知 `node_modules` 里新链接的包。
- `useDevMode` 下 HMR 不可靠（插件 README 明确说与热更新插件冲突）：只调页面样式 / 组件时直接开 `/<pageId>/`。

`pnpm preview` 只用于本地检查产物，固定 `:9543`，与站点 `:9540`、dev `:9542` 错开。

---

## 六、宿主（父应用）接入

### 6.1 路由式接入

```ts
import { registerMicroApps, start } from 'qiankun';

registerMicroApps(
  [
    {
      name: 'free-code-renderer',
      // 子应用部署根；页面由父应用路由 <activeRule>/<pageId>/ 决定
      entry: 'https://renderer.example.com',
      container: '#subapp',
      activeRule: '/free-code-renderer',
      props: { apiBaseURL: '/api', mode: 'light' },
    },
  ],
  { sandbox: { experimentalStyleIsolation: true } },
);
start();
```

父应用还需要一条能渲染容器、且接受 `/free-code-renderer/:pageId` 的路由（如 `path: '/free-code-renderer/:pageId'`），子应用按这个 pathname 建自己的 router。

`props` 是静态对象；换页面靠 URL（父应用路由跳转），不需要重新注册。

### 6.2 按需接入

```ts
// 父应用先把地址切到 <activeRule>/<pageId>/，再按需挂载
const instance = loadMicroApp(
  {
    name: 'free-code-renderer',
    entry: 'https://renderer.example.com',
    container: document.getElementById('subapp'),
    props: { page: pageSchema, module, styleSets, styleSetIds, apiBaseURL, accessToken },
  },
  { sandbox: { experimentalStyleIsolation: true } },
);
await instance.mountPromise;
```

编辑器「复制接入代码」生成的就是这一形态（`pageId` 交付）。

### 6.3 开发期接入（父应用直接加载 dev server）

手动挡父应用（`USE_LOAD_MICRO_APP` / `loadMicroApp`，靠 `activeRule` 匹配 `router.afterEach`）注册示例：

```js
{
  name: 'free-code-renderer',
  // 开发期：子应用 dev server 根；生产换成 https://renderer.example.com
  entry: 'http://192.168.9.123:9542',
  container: '#subApp', // 手动挡会改写成 #subApp__free-code-renderer
  activeRule: '/free-code-renderer', // 手动挡 matchApp 需要它；也是子应用 router base
  webTitle: '动态页面',
  props: {},
}
```

- `entry` 只写 origin，不带路径。dev server 的入口 HTML 由 `vite-plugin-qiankun`（`useDevMode: true`）改写，父应用直接加载即可；父应用访问 `/free-code-renderer/<pageId>/` 时，子应用 router 用 `base=/free-code-renderer` 匹配 `/:pageId`。
- 父应用要有能渲染 `#subApp`、且接受 `/free-code-renderer/:pageId` 的路由。
- `props` 可以是空对象：`config/runtime.ts` 会兜底 `apiBaseURL = <子应用>/api`（dev 走代理到网关）与 `accessToken`（现取同源 `localStorage.token`）。需要固定令牌/环境时再传 `props.apiBaseURL` / `props.accessTokenProvider`。
- URL 去掉尾部 pageId 的那段会被 `config/runtime.ts` 写进 router base；父应用路由不带 pageId 时（只按 `props.pageId` 渲染），base 退回 `/`。
- 子应用 dev server 的 `/api` 代理指向网关（`VITE_PROXY_TARGET`），跨域头由 Vite `cors: true` 提供；父应用自己的 `/api` 代理与它无关。

### 6.4 样式隔离

- 父应用需启用 `experimentalStyleIsolation`；
- 子应用里的 EP 弹层 teleport 到 `document.body`，不受容器选择器约束，依赖父应用已加载 EP 基础样式；
- `strictStyleIsolation`（Shadow DOM）会让 teleport 失效，不推荐。

---

## 七、运行时基础设施

| 事项         | 实现                                                                                                  |
| ------------ | ----------------------------------------------------------------------------------------------------- |
| 页面接口地址 | `configurePageApiBaseURL(url)`（`packages/utils/src/pageApiRequest.ts`）                              |
| 平台接口地址 | `configurePlatformBaseURL(url)`（`packages/utils/src/platformRequest.ts`，同时作用于已创建的 client） |
| 登录凭证     | `configureAccessTokenProvider(() => token)`（`authRefresh.ts`）；`config/runtime.ts` 兜底注入同源 `localStorage.token` |
| 换牌         | 子应用 `configureAuthRefreshEnabled(false)`：登录态由父应用管理，1002 不自行刷新                      |
| 主题         | 不调用 `useTheme()`（它会改 `html.dark`）；显式 `mode` + `baseTokens`，`applyThemeToRoot={false}`     |
| vxe 主题     | 由 `RendererRoot` / 组件内部按 mode 处理，子应用不写 `<html>` 属性                                    |
| 自动加载顺序 | `RendererRoot` 内部先 module / 请求配置 / 变量，再 `apis`                                             |

**已知限制：ESM 模块级配置是共享的。** 同一个入口模块被加载一次后，`configure*` 的值对同页面的所有子应用实例生效，最后一次 `mount` 覆盖前面的值。需要不同 token / baseURL 的实例，应由父应用保证同页实例使用同一套请求基础设施，或各自部署一份入口（不同 origin 各加载一份模块）。

---

## 八、文件清单

子应用（`apps/renderer-micro`）：

- `src/App.tsx` — `ElConfigProvider` + `RouterView`
- `src/main.ts` — `renderWithQiankun` 注册生命周期（代际控制）、建 Vue 实例、装 pinia / router、`provide` 乾坤 props、挂到容器；不在乾坤里时自己挂载
- `src/config/runtime.ts` — `resolveMicroProps`（routerBase / apiBaseURL / 令牌兜底）+ `configureRuntime`（请求基础设施注入）
- `src/router/index.ts` — `createMicroRouter(base)`
- `src/router/modules/index.ts` — `/:pageId` + catch-all
- `src/views/micro/index.tsx` — 路由参数 → 页面数据 → `RendererRoot`
- `src/composables/useMicroProps.ts` — 乾坤 props 的 inject 入口
- `src/types/index.ts` — `MicroProps`
- `index.html` — 唯一入口，一行 `<script type="module" src="/src/main.ts">`（插件在 dev / build 时改写）
- `vite.config.ts` — 开发代理 + `vite-plugin-qiankun` + `server.origin` + 生产绝对 base
- `package.json / tsconfig.json / src/env.d.ts`

渲染器 runtime 子入口（`packages/renderer/src/runtime`，导出为 `@free-code/renderer/runtime`）：

- `src/index.ts` — 包出口
- `src/request.ts` — 平台请求客户端 `rendererRequestClient` + 匿名发布快照客户端 `publicRendererRequestClient`
- `src/normalize.ts` — 接口字段收敛工具的重导出
- `src/api/` — 页面（发布快照 / 工作副本）/ 模块 / 样式集取数
- `src/pageRuntime.ts` — 页面 → 模块 → 样式集加载

页面配置：

- `packages/types/src/microApp.ts` — `PageMicroAppConfig` 与解析函数
- `tests/types/microAppConfig.test.ts` — 默认值 / 应用名 / 主题模式单测

修改：

- `packages/types/src/index.ts` — `PageConfig.microApp` 与默认值
- `packages/store/src/modules/page.ts` — `setMicroAppConfig`
- `apps/editor/src/api/modules/page.ts` — `toPageConfig` 保留 `microApp`
- `apps/editor/.../PageSetting/index.tsx` — 「子应用服务」面板
- `apps/renderer` — 站点保留 `auth` api，页面取数改用 `@free-code/renderer/runtime`；移除子应用入口与构建配置
- `packages/utils/src/{pageApiRequest,platformRequest,authRefresh,index}.ts` — 运行时覆盖入口
- 根 `package.json` — `dev:renderer-micro` / `build:renderer-micro`

---

## 九、验证

已通过：

```powershell
pnpm --filter @free-code/types typecheck
pnpm --filter @free-code/utils typecheck
pnpm --filter @free-code/store typecheck
pnpm --filter @free-code/renderer typecheck
pnpm --filter renderer typecheck
pnpm --filter renderer-micro typecheck
pnpm --filter editor typecheck
pnpm typecheck:tests
pnpm test                         # 30 个文件 / 259 个用例
pnpm --filter renderer build
pnpm --filter renderer-micro build
pnpm exec prettier --check <改动文件>
```

构建产物检查：

- `dist/index.html` 的入口是 `import('<VITE_MICRO_ORIGIN>/static/js/index-<hash>.js')`，页面末尾有 `window['free-code-renderer']` 的 helper（`bootstrap / mount / unmount / update`）；
- `dist/static/js/*`、`dist/static/css/*` 齐全，HTML 里的入口与资源地址都是 `VITE_MICRO_ORIGIN` 绝对地址；
- `echarts` / `TablePro` / `vxe` 不在 `modulepreload` 图里（动态 chunk 仍产出）；
- `apps/renderer/dist` 仍只产出站点产物，不含 micro 入口。

开发期 / 生产形态父应用加载（`.probe-micro-router/run.mjs`，headless Chrome 模拟 `import-html-entry`，`Fetch` 拦截 `/api/*` 回 mock 页面）：

- 跨端口 `fetch <子应用>/` 带 `Access-Control-Allow-Origin: *`，拿到的 HTML 里 module script 已被改写成 `import()`；
- 探针按 import-html-entry 的行为设置 `window.proxy` / `__POWERED_BY_QIANKUN__` 后 eval 脚本，`window['free-code-renderer']` 上有 `bootstrap / mount / unmount / update`；
- 父应用 URL 为 `/free-code-renderer/<pageId>/` 时，子应用 router 以 base `/free-code-renderer` 命中 `/:pageId`；
- 页面详情请求为 `GET <子应用>/api/pages/detail?id=<路由里的 pageId>`；
- mock 页面渲染成功，父应用 URL / history 未被改写，无未捕获异常；
- 同一 tab 直接打开 `<子应用>/<pageId>/`（不经过乾坤）也能自己挂载并渲染。

```powershell
node .probe-micro-router/run.mjs                 # dev server
$env:PROBE_DIST='1'; node .probe-micro-router/run.mjs   # dist 静态站点（生产形态）
```

dist 探针用的是本地静态服务（`:9602`），生产 base 又是构建期写死的，所以要先按探针源构建一次：

```powershell
$env:VITE_MICRO_ORIGIN='http://127.0.0.1:9602'
pnpm --filter renderer-micro exec vite build
```

尚未执行（需要在真实/临时父应用中验证）：

1. 重复 `mount / unmount` 无残留 DOM、无重复 Pinia；
2. 父应用 `<html>` 的主题变量与 class 未被改写；
3. 父应用路由在两个页面地址间切换时（同一实例不重挂）子应用跟着换页；
4. EP 下拉、日期弹层在父应用中可用；
5. 独立站点（9540）与编辑器预览链路回归。

---

## 十、已知限制

- `microApp.enabled` 是客户端开关，不构成访问控制；`pageId` 模式仍走页面详情接口，权限由后端负责。
- 应用名、入口地址、允许来源都在部署层；编辑器只展示约定，不提供修改入口。
- 只有一份入口 HTML 与一个应用名；页面由 URL（`/<pageId>/`）决定，不再按页产出入口。
- 生产 `base` 与 `VITE_MICRO_ORIGIN` 绑定：换部署主机必须改 env 重新构建，不能只换部署目录。
- `vite-plugin-qiankun` 的实现停留在 2023 年（按 Vite 2 写的，靠 `window.proxy` 传递生命周期）：升级 Vite 后必须重跑第九节探针；`useDevMode` 下 HMR 不可靠。
- 同页面多实例共用请求基础设施（见第七节 ESM 模块缓存限制）。
- 存量页面保存一次后才会带上 `microApp` 默认值；未保存的旧页面在入口处按「未开启」处理。
- 旧版本保存过的 `appName / delivery / allowedOrigins` 在编辑器加载时被 `resolveMicroAppConfig` 剥掉，下次保存即从 schema 消失。

---

## 十一、决策记录

| 编号 | 决策            | 结论                                                                                                                                           |
| ---- | --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| D1   | 页面数据怎么给  | `props.page` 优先，其次路由参数 `/:pageId`，再退 `props.pageId`                                                                              |
| D2   | 构建形态        | Vite 应用构建 + `vite-plugin-qiankun`：插件把入口改写成 classic `import()`，保留 ESM 动态 chunk（UMD / lib 单文件体积不可接受）                    |
| D3   | 登录态归属      | 父应用传 token（`accessTokenProvider` 优先）；`config/runtime.ts` 兜底注入同源 `localStorage.token`；子应用不换牌                                          |
| D4   | 模块 / 样式集   | 父应用可传；不传时按 `page.moduleId` 自取                                                                                                      |
| D5   | 样式隔离        | 父应用用 `experimentalStyleIsolation`；不用 Shadow DOM                                                                                         |
| D6   | 组件白名单      | 本期全量注册表；需要裁剪时再开放注册表注入协议                                                                                                 |
| D7   | 代码位置        | `apps/renderer`（站点）与 `apps/renderer-micro`（子应用）两个独立应用；共用 `@free-code/renderer/runtime` 与 `RendererRoot`                    |
| D8   | 页面级开关      | `PageConfig.microApp` 只存 `enabled` / `themeMode`，随 schema 落库；默认关闭，入口强制校验                                                     |
| D9   | 入口形态        | 一份入口 HTML + 一个应用名，部署在站点根；页面 id 走路由 `/:pageId`，不再按页产出入口                                                       |
| D10  | 编辑器配置范围  | 只保留运行时真正消费的字段；应用名 / 交付方式 / 允许来源降为部署约定，不再落库                                                                 |
| D11  | 开发期联调      | 父应用 `entry` 直接指向 dev server 根；`useDevMode` 把 module script 改写成 `import()`；子应用 router 以 activeRule 前缀为 base 匹配 `/:pageId`    |
| D12  | 生产 base       | 必须是 `VITE_MICRO_ORIGIN` 绝对源：插件生成的 `import()` 在父应用上下文里解析，相对地址会落到父应用域名                                          |
| D13  | 页面取数        | 只有 `GET /pages/published`：不带 env = 生产匿名快照；`env=dev` 返回工作副本，`test` / `pre` 返回对应快照（三者需登录态）                      |

---

## 十二、备选：iframe

目标只是「嵌入一页」且不需要父子通信时，用 `apps/renderer` 的 `?pageId=xxx` + `IFrame` 组件成本最低：该地址不带 env，匿名读生产快照，不要求父应用传登录态；编辑器预览会额外带 `env=dev`（需登录态）读工作副本。乾坤只在需要同页交互、共享登录态、免二次加载时才有收益。
