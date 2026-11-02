# 页面作为乾坤子应用：实现说明

## Context

`packages/components/src/MicroApp/QiankunApp` 是**宿主侧**能力：在当前页面里用 `loadMicroApp` 把别人的子应用挂进画布容器，解决「本平台页面嵌别人」。

本文档描述反方向：**把本平台配置出来的一页，作为乾坤子应用交给外部父应用加载**。

落地方式是拆成两个应用，共用渲染器运行时包：

- 独立站点 `apps/renderer`：`main.ts` → router → `views/demo` → `RendererRoot`，保持原行为；
- 子应用 `apps/renderer-micro`：`src/entry.tsx` → 乾坤生命周期 → 同一个 `RendererRoot`，不挂 router、不写 `<html>`；
- 两者共用 `packages/renderer/src/runtime` 的页面 / 模块 / 样式集取数与请求客户端，不各自维护一套；
- 页面是否允许被集成，写在页面 schema 的 `config.microApp`，由编辑器「页面设置 → 子应用服务」维护。

两个应用各自有 `package.json / tsconfig / vite.config`，依赖清单互不牵连：改子应用不会影响站点构建，站点也不产生子应用特有的 loader 与产物。

---

## 一、能力边界

**已实现**

1. 父应用通过 `registerMicroApps` / `loadMicroApp` 加载任一已开启子应用服务的页面；
2. `bootstrap / mount / unmount` 可反复调用，`unmount` 后重新 `mount` 是全新 Pinia 实例；
3. 页面、模块上下文、样式集、主题模式、请求地址、登录凭证都可从父应用注入；
4. 子应用不改写父应用 `<html>`、history、全局变量；
5. 共享入口（一个 URL 服务所有页面）与每页入口（部署层按页输出入口 HTML）两种接入形态。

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
| `resolveMicroAppPageName(pageId)`              | 每页入口的应用名约定：`free-code-page-{pageId}`                           |
| `resolveMicroAppThemeMode(source, parentMode)` | 显式 light/dark 优先；`inherit` 时父应用 `props.mode === 'dark'` 才是暗色 |

持久化链路：

- `PageConfig` 增加 `microApp?: PageMicroAppConfig`，`createDefaultPageConfig()` 给出关闭态默认值；
- `apps/editor/src/api/modules/page.ts` 的 `toPageConfig` 用 `resolveMicroAppConfig` 归一，旧页面里的 `appName / delivery / allowedOrigins` 在加载时被剥离；
- `usePageStore.setMicroAppConfig(partial)` 是唯一写入入口；
- 保存走 `pageStore.$state` 序列化，无需额外字段。

编辑器 UI 在 `PageSetting` 的「子应用服务」区块，只保留两个可编辑项：

- 开关（`enabled`）、主题（`themeMode`）；
- 只读展示共享入口 / 共享应用名 / 每页入口 / 每页应用名；
- 「复制接入代码」生成 `loadMicroApp` 片段；
- 入口基址优先 `VITE_MICRO_URL`，否则 `${VITE_RENDERER_URL || 'http://localhost:9540'}/micro/`。

页面数据交付方式不是页面配置：入口始终「`props.page` 优先，`pageId` 兜底」，两种交付方式都能跑；允许来源必须在部署层 CORS / 页面权限里落实。

---

## 三、MicroProps 契约

`apps/renderer-micro/src/types.ts`：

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
- `accessToken` 只进请求头；子应用不读父应用 origin 的 `localStorage`，也不发起 1002 换牌；
- 挂载后若页面 `config.microApp.enabled !== true`，渲染「该页面未开启子应用服务」，不渲染组件树；
- `page` 与 `pageId` 都拿不到页面时渲染「页面数据未提供或加载失败」。

---

## 四、生命周期

`apps/renderer-micro/src/entry.tsx` 的关键行为：

1. `mount` 先 `generation += 1` 并拆掉旧实例，晚到的异步加载结果用代号比对丢弃；
2. `configureRuntime(props)` 在加载页面前写入请求基础设施；
3. `loadPageRuntime` 统一加载页面 → 模块 → 样式集（`fallbackToDemo: false`）；
4. 挂载点优先 `props.container.querySelector('#app')`，退回容器本身；无容器时才用 `document.querySelector('#app')`；
5. `resolveMicroAppThemeMode` + `pickStyleSetIdForMode` 只算出一个模式对应的样式集；
6. `RendererRoot` 固定 `applyThemeToRoot={false}`，token 只落在组件根节点；
7. 每个实例 `createApp(root).use(createPinia())`，实例间不共享 store；
8. `unmount` 只 `app.unmount()`，不清理父应用全局状态。

`packages/renderer/src/runtime/pageRuntime.ts` 是唯一加载入口，独立站点与子应用都调用它，顺序固定为：

```text
页面（props.page / pageId / 演示页回落）
  → 模块详情（必须先于渲染，autoLoad 首屏要读 envs / L1）
  → 样式集 id（页面三态优先，退回模块）
  → 样式集内容（仅模块存在时按需拉取）
```

---

## 五、构建与部署

### 5.1 形态：ESM lib + classic loader

乾坤的 `import-html-entry` 只执行 classic script，不认 `<script type="module">`；classic script 里可以 `import()` ESM。因此产物分两层：

- `micro/index.html`：手写 classic loader，注册 `window[appName]`，用 `import(new URL('entry.js', base))` 拉 ESM；
- `entry.js`：Vite lib 模式构建的 ESM 入口，echarts / vxe / qiankun 保持动态 chunk。

不用 UMD：renderer 的重依赖都是动态 import，UMD 单文件会被强制内联成数 MB。不用 `vite-plugin-qiankun`：其兼容范围停在 Vite 2，本仓库是 Vite 8 + rolldown。

### 5.2 `apps/renderer-micro/vite.config.ts`

```ts
const shared = createViteConfig({ dirname: __dirname, port: 9542, server: { proxy } });

export default defineConfig(({ command }) => ({
  ...shared,
  // 生产由父应用按相对路径加载；dev harness 仍走根路径
  base: command === 'build' ? './' : '/',
  build: {
    ...shared.build,
    outDir: 'dist',
    emptyOutDir: true,
    cssCodeSplit: false,
    lib: {
      entry: path.resolve(__dirname, 'src/entry.tsx'),
      formats: ['es'],
      fileName: () => 'entry.js',
      cssFileName: 'entry',
    },
    rollupOptions: {
      ...shared.build?.rollupOptions,
      output: {
        ...shared.build?.rollupOptions?.output,
        entryFileNames: 'entry.js',
        chunkFileNames: 'chunks/[name]-[hash].js',
        assetFileNames: (assetInfo) =>
          assetInfo.name?.endsWith('.css') ? 'entry.css' : 'static/[name]-[hash][extname]',
      },
    },
  },
}));
```

注意：rolldown 下 `lib.cssFileName` 不生效，共享配置的 `assetsDir` 会把 CSS 输出成 `static/css/entry-[hash].css`。入口 HTML 里写死 `./entry.css`，所以必须用 `assetFileNames` 把 CSS 固定到根目录。

`cssCodeSplit: false`：异步 chunk 的样式全部并进 `entry.css`，入口 HTML 只引一次，不依赖 preload helper 在乾坤下的行为。

构建脚本（应用内）：

```json
"build": "vue-tsc --noEmit && vite build && node scripts/copy-entry.mjs"
```

`copy-entry.mjs` 只把 `micro/index.html` 复制为 `dist/index.html`。根目录用 `pnpm build:renderer-micro`，它会参与 `pnpm build`（turbo 全量构建）。

实际产物（2026-11-02 构建）：

```text
apps/renderer-micro/dist/
├── index.html          # classic loader
├── entry.js            # ~120 kB（gzip 28 kB）
├── entry.css           # 全量样式
├── chunks/*.js         # vue / element-plus / utils 为入口静态依赖；
│                       # echarts / vxe / qiankun 仍是动态 chunk
└── static/             # 其余静态资源
```

### 5.3 入口 HTML 与共享 / 每页入口

`micro/index.html` 读取两个部署层可覆盖的全局变量：

```js
var appName = window.__FREE_CODE_MICRO_APP_NAME__ || 'free-code-renderer';
var defaultPageId = window.__FREE_CODE_MICRO_PAGE_ID__ || '';
var base = window.__INJECTED_PUBLIC_PATH_BY_QIANKUN__ || new URL('./', window.location.href).href;
```

- **共享入口**：部署一份 `apps/renderer-micro/dist`，`name` 固定 `free-code-renderer`，所有页面都通过 `props.pageId` 选择；多个页面不需要多份产物。
- **每页入口**：部署层为每个页面生成/改写一份入口 HTML，在 loader 之前设置 `__FREE_CODE_MICRO_APP_NAME__`（如 `free-code-page-42`）与 `__FREE_CODE_MICRO_PAGE_ID__`。应用名与页面一一对应，父应用可按路由注册多个微应用。

两个全局变量必须在 loader script **之前**写入；`appName` 必须与父应用 `registerMicroApps` / `loadMicroApp` 的 `name` 完全一致。

### 5.4 部署要求

- 入口 HTML、`entry.js`、`chunks/*`、`entry.css` 同源同路径；
- 子应用静态资源允许父应用域名跨域（CORS）；
- 父应用 CSP 若限制 `script-src` / `connect-src`，需放行子应用域名与接口域名；
- 子应用升级保持 `MicroProps` 向后兼容：新增字段可选，不改已有字段语义。

### 5.5 本地开发

```bash
pnpm dev:renderer-micro            # 或：pnpm --filter renderer-micro dev
```

Vite dev server 在 `:9542`，自动打开 `/micro/dev.html`。

`micro/dev.html` 是开发 harness：直接 `import('/src/entry.tsx')` 调用 `mount / unmount`，可以在页面上切 pageId、mode、apiBaseURL、accessToken，也支持 `?pageId=xxx&mode=dark` 自动挂载。控制台暴露了 `window.__microDev`，用于传自定义 props（如整页 `page`）调试。

为什么不直接让父应用加载 Vite dev server：生产入口 `micro/index.html` 依赖构建出的 `entry.js`，而乾坤的 `import-html-entry` 不执行 Vite dev 的 `<script type="module">`。所以：

- 日常改子应用逻辑 / 主题 / 请求注入 → `dev`（dev harness）；
- 验证乾坤生命周期、沙箱、样式隔离 → `build` + `preview`（或静态托管 `dist`）后由父应用加载。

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
      entry: 'https://renderer.example.com/micro/',
      container: '#subapp',
      activeRule: '/page',
      props: { apiBaseURL: '/api', accessToken: currentToken(), mode: 'light' },
    },
  ],
  { sandbox: { experimentalStyleIsolation: true } },
);
start();
```

`props` 是静态对象；页面变化要靠 `setGlobalState`（子应用未消费）或重新 `loadMicroApp`。

### 6.2 按需接入

```ts
const instance = loadMicroApp(
  {
    name: 'free-code-renderer',
    entry: 'https://renderer.example.com/micro/',
    container: document.getElementById('subapp'),
    props: { page: pageSchema, module, styleSets, styleSetIds, apiBaseURL, accessToken },
  },
  { sandbox: { experimentalStyleIsolation: true } },
);
await instance.mountPromise;
```

编辑器「复制接入代码」生成的就是这一形态（`pageId` 交付）。

### 6.3 样式隔离

- 父应用需启用 `experimentalStyleIsolation`；
- 子应用里的 EP 弹层 teleport 到 `document.body`，不受容器选择器约束，依赖父应用已加载 EP 基础样式；
- `strictStyleIsolation`（Shadow DOM）会让 teleport 失效，不推荐。

---

## 七、运行时基础设施

| 事项         | 实现                                                                                                  |
| ------------ | ----------------------------------------------------------------------------------------------------- |
| 页面接口地址 | `configurePageApiBaseURL(url)`（`packages/utils/src/pageApiRequest.ts`）                              |
| 平台接口地址 | `configurePlatformBaseURL(url)`（`packages/utils/src/platformRequest.ts`，同时作用于已创建的 client） |
| 登录凭证     | `configureAccessTokenProvider(() => token)`（`authRefresh.ts`）；未配置时回退 `localStorage.token`    |
| 换牌         | 子应用 `configureAuthRefreshEnabled(false)`：登录态由父应用管理，1002 不自行刷新                      |
| 主题         | 不调用 `useTheme()`（它会改 `html.dark`）；显式 `mode` + `baseTokens`，`applyThemeToRoot={false}`     |
| vxe 主题     | 由 `RendererRoot` / 组件内部按 mode 处理，子应用不写 `<html>` 属性                                    |
| 自动加载顺序 | `RendererRoot` 内部先 module / 请求配置 / 变量，再 `apis`                                             |

**已知限制：ESM 模块级配置是共享的。** 同一个入口模块被加载一次后，`configure*` 的值对同页面的所有子应用实例生效，最后一次 `mount` 覆盖前面的值。需要不同 token / baseURL 的实例，应使用不同的每页入口（不同 `appName` 与入口 HTML 会各加载一份模块），或由父应用保证同页实例使用同一套请求基础设施。

---

## 八、文件清单

子应用（`apps/renderer-micro`）：

- `src/types.ts` — `MicroProps`
- `src/entry.tsx` — `bootstrap / mount / unmount`
- `micro/index.html` — classic loader 入口
- `micro/dev.html` — 开发 harness（直接 mount / unmount）
- `vite.config.ts` — 开发代理 + lib 模式构建
- `scripts/copy-entry.mjs` — 复制入口 HTML 到 `dist/`
- `package.json / tsconfig.json / src/env.d.ts`

渲染器 runtime 子入口（`packages/renderer/src/runtime`，导出为 `@free-code/renderer/runtime`）：

- `src/index.ts` — 包出口
- `src/request.ts` — 平台请求客户端 `rendererRequestClient`
- `src/normalize.ts` — 接口字段收敛工具的重导出
- `src/api/` — 页面 / 模块 / 样式集取数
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

- `apps/renderer-micro/dist/index.html` 存在且引用 `./entry.css`；
- `apps/renderer-micro/dist/entry.css`、`entry.js`、`chunks/` 路径齐全；
- `echarts` / `TablePro` / `qiankun` 仍是独立动态 chunk，没有并进入口；
- `apps/renderer/dist` 仍只产出站点产物，不含 micro loader。

尚未执行（需要在真实/临时父应用中验证）：

1. 重复 `mount / unmount` 无残留 DOM、无重复 Pinia；
2. 父应用 `<html>` 的主题变量与 class 未被改写；
3. `pageId` 模式下接口地址 / token 注入正确；
4. EP 下拉、日期弹层在父应用中可用；
5. 独立站点（9540）与编辑器预览链路回归。

---

## 十、已知限制

- `microApp.enabled` 是客户端开关，不构成访问控制；`pageId` 模式仍走页面详情接口，权限由后端负责。
- 应用名、入口地址、允许来源都在部署层；编辑器只展示约定，不提供修改入口。
- 每页入口需要部署层按页输出入口 HTML；共享入口由 `props.pageId` 决定页面。
- 同页面多实例共用请求基础设施（见第七节 ESM 模块缓存限制）。
- 存量页面保存一次后才会带上 `microApp` 默认值；未保存的旧页面在入口处按「未开启」处理。
- 旧版本保存过的 `appName / delivery / allowedOrigins` 在编辑器加载时被 `resolveMicroAppConfig` 剥掉，下次保存即从 schema 消失。

---

## 十一、决策记录

| 编号 | 决策            | 结论                                                                                                                                       |
| ---- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| D1   | 页面数据怎么给  | `props.page` 优先，`pageId` 兜底；两种都支持                                                                                               |
| D2   | 构建形态        | ESM lib + classic loader（UMD 体积不可接受，`vite-plugin-qiankun` 与 Vite 8 不兼容风险高）                                                 |
| D3   | 登录态归属      | 父应用传 token；只走 props，不落库、不落 localStorage；子应用不换牌                                                                        |
| D4   | 模块 / 样式集   | 父应用可传；不传时按 `page.moduleId` 自取                                                                                                  |
| D5   | 样式隔离        | 父应用用 `experimentalStyleIsolation`；不用 Shadow DOM                                                                                     |
| D6   | 组件白名单      | 本期全量注册表；需要裁剪时再开放注册表注入协议                                                                                             |
| D7   | 代码位置        | `apps/renderer`（站点）与 `apps/renderer-micro`（子应用）两个独立应用；共用 `@free-code/renderer/runtime` 与 `RendererRoot`                |
| D8   | 页面级开关      | `PageConfig.microApp` 只存 `enabled` / `themeMode`，随 schema 落库；默认关闭，入口强制校验                                                 |
| D9   | 共享 / 每页入口 | 默认共享入口（`free-code-renderer` + `props.pageId`）；每页入口由部署层覆盖 `__FREE_CODE_MICRO_APP_NAME__` / `__FREE_CODE_MICRO_PAGE_ID__` |
| D10  | 编辑器配置范围  | 只保留运行时真正消费的字段；应用名 / 交付方式 / 允许来源降为部署约定，不再落库                                                             |

---

## 十二、备选：iframe

目标只是「嵌入一页」且不需要父子通信时，用 `apps/renderer` 的 `?pageId=xxx` + `IFrame` 组件成本最低。乾坤只在需要同页交互、共享登录态、免二次加载时才有收益。
