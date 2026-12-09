# free-code 平台前后端整体技术文档

> **本文性质**：前后端整合版技术档案，供架构评审、资料准备、交接使用。
>
> **事实来源**
>
> - 后端数字（表数、接口数、代码行数、数据量）来自 `docs/free-code-backend项目技术文档.md`（2026-11-25 连库 + 代码扫描实测）。
> - 前端结论来自本仓库代码实地阅读（`apps/` + `packages/`，2026-11-25）。
> - 代码与本文冲突时以代码为准。
>
> **怎么读**
>
> - 只有 10 分钟：读 §0、§2.2、§6.1。
> - 要讲清楚"这个系统是什么"：§0 + §1 + §6。
> - 要改代码：§2（数据模型）+ §4（前端结构）+ §5（运行时）+ §10（坑）。

**目录**

| 章  | 内容                                                                    | 给谁看      |
| --- | ----------------------------------------------------------------------- | ----------- |
| §0  | 一页速览：规模、栈、五条不变量、十个可讲设计                            | 所有人      |
| §1  | 系统全景：拓扑、网关路由、应用与包、请求路径、环境                      | 所有人      |
| §2  | 页面数据模型：Schema、双表示、归一化、保存快照、存储映射、版本指针      | 前端 + 后端 |
| §3  | 后端架构：职责边界、认证权限、接口面、四个关键设计、运维                | 后端        |
| §4  | 前端架构：monorepo、编辑器、管理端、渲染器、共享包、工程化              | 前端        |
| §5  | 运行时引擎：渲染链路、resolveConfig、请求管线、表达式、事件、主题、体检 | 前端        |
| §6  | 核心链路：生成 SSE、Agent、知识入库、质量闭环、发布部署                 | 所有人      |
| §7  | 接口总览：前端调用点 ↔ 后端端点（按域）                                 | 联调        |
| §8  | 认证、权限与安全（前端实现视角）                                        | 前端 + 安全 |
| §9  | 质量门禁与测试                                                          | 开发        |
| §10 | 坑、限制与待办（含"文档与代码不一致"清单）                              | 所有人      |
| §11 | 附录：术语、文件索引、本地环境、文档地图、常见追问                      | 资料准备    |

---

## 0. 一页速览

### 0.1 系统定位

一句话：**低代码页面搭建平台 + AI 自然语言生成页面 + 知识库驱动生成 + 生成质量自成长**。

四层能力构成一个闭环，缺一层就不成立：

| 层     | 做什么                                             | 关键落点                                      |
| ------ | -------------------------------------------------- | --------------------------------------------- |
| 设计时 | 拖拽搭页面，配接口 / 变量 / 字典 / 事件 / 样式     | `apps/editor` + `packages/components`         |
| 运行时 | 把 Schema 解释成真实页面：取数、表达式、事件、动效 | `packages/renderer` + `apps/renderer(-micro)` |
| 生成时 | 自然语言 → PageSchema；多步 Agent 改页面           | `free-ai`（SSE）+ `free-agent`（LangGraph）   |
| 自成长 | 生成指标 → 评测 → 归因 → 变体 A/B → 注入           | `free-ai` 评测体系 + `apps/admin/ai-quality`  |

### 0.2 规模与栈（前后端对照）

| 维度     | 后端                                                                                                           | 前端                                                                                                                                                              |
| -------- | -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 形态     | Spring Cloud Alibaba 微服务：5 个 Java 服务 + 1 个 Python 服务                                                 | pnpm + turborepo monorepo：5 个应用 + 13 个共享包 + `internal/vite-config`                                                                                        |
| 技术栈   | Java 17 / Spring Boot 3.2.6 / Spring Cloud 2023 / Nacos / MyBatis-Plus / Spring Data MongoDB / Redis / MySQL 8 | Vue 3.5（Composition API + TSX）/ TypeScript 5.9 / Vite 8 / Pinia 4 / Vue Router 5 / Element Plus 2.14 + 自研 `@free-code/ui` / Tailwind v4 + SCSS + Emotion      |
| 代码规模 | 主代码 690 类 / 47,925 行；测试 98 类 / 11,069 行                                                              | 1,348 个 ts/tsx/vue 文件 / 132,169 行（admin 45.5k、editor 26.7k、共享包 58.2k）+ 测试 90 文件 / 10,751 行                                                        |
| 测试     | 758 个（Java 652 + Python 106）全通过                                                                          | 90 个 vitest 测试文件（`tests/`，按 app/包分目录）                                                                                                                |
| 存储     | MySQL 3 库 35 表；MongoDB 3 库 27 集合；Redis（额度/锁/权限快照）；Qdrant（可选向量）                          | 无本地数据库：页面真值在 Pinia（page / editor / data / variable / dict / component / user 七个业务 store），持久化只走 `/api`；浏览器只存 token 与主题 token 覆盖 |
| 接口     | 232 个 REST 端点，统一经网关 `/api/**`                                                                         | 约 256 个 api 函数（admin 194 / editor 57 / renderer 5），分域放在各 app `src/api/modules`                                                                        |
| 组件资产 | 56 个（54 system + 2 composite）                                                                               | 组件清单 54 个类型 / 8 个分组（`packages/components/src/catalog.ts`），与后端 54 个 system 组件对应                                                               |
| 权限     | 16 个按钮权限码 + 40 行 `sys_menu`（3 目录 + 21 菜单 + 16 按钮）                                               | 路由守卫 + `actionPermissions` 按钮级判断                                                                                                                         |
| 端口     | 8080 网关 / 8081 system / 8082 page / 8083 ai / 8084 knowledge / 8085 agent                                    | 9538 editor / 9539 admin / 9540 renderer / 9541 handbook / 9542 renderer-micro                                                                                    |

### 0.3 六个服务、五个应用

| 服务             | 端口 | 职责                                                                       | 数据                                            |
| ---------------- | ---- | -------------------------------------------------------------------------- | ----------------------------------------------- |
| `free-gateway`   | 8080 | 路由、JWT 校验、身份注入（`X-User-Id`）、CORS                              | Redis（令牌黑名单）                             |
| `free-system`    | 8081 | 用户 / 角色 / 菜单权限 / 系统设置 / 审计 / 工作台                          | MySQL `free_system`                             |
| `free-page`      | 8082 | 页面 / 版本 / 环境部署 / 组件 / 数据源 / 字典 / 变量 / 样式集 / 模板 / ACL | MySQL `free_page` + Mongo `free_page`           |
| `free-ai`        | 8083 | SSE 生成、场景编排、校验修复、会话、图片、生成质量与评测                   | Mongo `free_ai` + Redis                         |
| `free-knowledge` | 8084 | 文档 / 解析 / 切块 / 嵌入 / 指标 / 页面索引 / 任务队列 / 组件能力          | MySQL `free_knowledge` + Mongo `free_knowledge` |
| `free-agent`     | 8085 | 多步 Agent（LangGraph），独立 Python 仓                                    | 无（HTTP 调其他服务）                           |

| 前端应用              | 端口 | 形态           | 说明                                              |
| --------------------- | ---- | -------------- | ------------------------------------------------- |
| `apps/editor`         | 9538 | SPA            | 设计时核心：三栏编辑器 + AI 助手 + 页面体检       |
| `apps/admin`          | 9539 | SPA            | PC 管理端：页面 / 资产 / 系统 / 知识库 / 生成质量 |
| `apps/renderer`       | 9540 | SPA            | 运行时站点，按 `pageId` + `env` 取发布快照渲染    |
| `apps/renderer-micro` | 9542 | qiankun 子应用 | 页面作为子应用挂到宿主，路由 `/<pageId>/`         |
| `apps/handbook`       | 9541 | SPA            | 组件说明手册（静态渲染，不取业务数据）            |

### 0.4 五条不变量（读代码前先记住）

1. **`elements` 是结构唯一来源，`elementsMap` 只存组件自身数据**。要结构走树，要数据按 id 查表；两者永不互相内嵌。
2. **MySQL 存"指针 + 摘要"，Mongo 存"全文"**。`pg_page_version.schema_ref` → `page_schema_versions._id`。
3. **发布 ≠ 部署**。`publish` 产生新版本但线上不变；`deploy` 只改 `pg_page_env` 指针，该环境立即生效，不复制 Schema。
4. **业务成败看响应体 `code`（0 成功），不看 HTTP 状态**。SSE 的每一帧 `data:` 也是同一套信封。
5. **改动只走一条写路径**：编辑器生成 → 「应用到画布」→ 顶栏保存 / 发布。前端不调后端的 `approve` / `publish`（Agent 的），否则一次修改会有两条写入路径。

### 0.5 十个值得讲的设计（评审/面试可展开）

| #   | 设计                            | 为什么值得讲                                                            |
| --- | ------------------------------- | ----------------------------------------------------------------------- |
| 1   | 结构树 + 扁平表双表示           | 渲染按树遍历、编辑按 id 定位，O(1) 取数据且避免深拷贝整棵树             |
| 2   | 环境部署 = 指针                 | 同一份快照三环境共享，切环境零拷贝、无"三份各改各的"问题                |
| 3   | 异步任务队列 `rq_task`          | 幂等键 + 乐观领取 + 租约 + 取消标记，四件套齐全                         |
| 4   | SSE 生成 + 校验修复循环         | 归一化顺序固定、修复有时间预算，把"模型差一点"变成可用产物              |
| 5   | 生成指标 27 字段 + 6 互斥归因桶 | 能把"质量下降"定位到资源/契约/结构/需求/超时/随机                       |
| 6   | 变体 A/B 默认不改行为           | 只有 `adopted` 注入，A/B 后无条件恢复 `testing`，避免未验证要求污染生产 |
| 7   | 评测流量隔离                    | `source=eval` 与线上指标分离，跑评测不污染看板                          |
| 8   | 前端组件懒加载注册表            | Scene(vxe)/Charts(echarts)/MicroApp(qiankun) 不进桶入口，首屏不背 12MB  |
| 9   | Agent 面板按会话持有独立状态机  | 切会话不断流、多会话并发受 3 个全局额度约束                             |
| 10  | 页面体检双通道                  | 静态分析（不发请求）+ 运行自检（真实跑 autoLoad 链路）                  |

---

## 1. 系统全景

### 1.1 部署拓扑

```
浏览器（editor 9538 / admin 9539 / renderer 9540 / micro 9542）
        │  /api  （dev: vite proxy → 8080；prod: nginx → 8080）
        ↓
┌──────────────────────────────────────────────┐
│ free-gateway :8080                           │
│ JWT 校验 → 解析 userId → 注入 X-User-Id 头   │
│ 路由（lb:// Nacos 服务发现，agent 直连）      │
└───────┬──────────┬───────────┬───────────┬───┘
        ↓          ↓           ↓           ↓
   free-system  free-page  free-knowledge  free-ai      free-agent
      :8081       :8082        :8084        :8083         :8085
        │          │            │            │             │
     MySQL      MySQL+Mongo   MySQL+Mongo   Mongo         （HTTP）
   free_system  free_page    free_knowledge  free_ai
        └──────────┴────────────┴────────────┘
                        ↓
                  Redis（额度 / 流锁 / 权限快照）
                        ↓
                  Qdrant（可选，向量检索）
```

**两条硬边界**：

- **8080 是唯一对外入口**，5 个业务服务不发布宿主机端口（compose 用 `expose`）。
- 业务服务**无条件信任 `X-User-Id`**，所以绝不能直连——直连即等于开放身份伪造。

### 1.2 网关路由表

路径顺序即优先级（精确路径在前）。新增路由时 `/api/logs` 与 `/api/logs/**` 要同时写。

| 路径前缀                                                                                                                                                                     | 目标服务                                                   |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| `/api/auth/**`、`/api/users/**`、`/api/roles/**`、`/api/menus/**`、`/api/logs`、`/api/logs/**`、`/api/system`、`/api/system/**`、`/api/dashboard/**`                         | `lb://free-system`                                         |
| `/api/pages/**`、`/api/templates/**`、`/api/modules/**`、`/api/dataSources/**`、`/api/variables/**`、`/api/components/**`、`/api/dicts/**`、`/api/styleSets/**`、`/api/demo` | `lb://free-page`                                           |
| `/api/knowledge/**`                                                                                                                                                          | `lb://free-knowledge`                                      |
| `/api/ai/**`                                                                                                                                                                 | `lb://free-ai`                                             |
| `/api/agent/**`                                                                                                                                                              | `${agent.uri}`（默认 `http://127.0.0.1:8085`，不走 Nacos） |

**内部接口不走网关**：`/internal/**`（如 `/internal/knowledge/retrieve`、`/internal/users/names`）由服务间直连，用共享密钥保护，不经过 JWT。

### 1.3 前端应用与共享包

```
apps/
├── editor             设计时（核心）：三栏编辑器 + AI 助手 + 页面体检
├── admin              管理端：页面/回收站、组件、模块、模板、资产四类、系统五项、知识库三页、生成质量
├── renderer           运行时站点：pageId + env → 发布快照 → 渲染
├── renderer-micro     同一套运行时，以 qiankun 子应用形态挂到宿主
└── handbook           组件手册：所有组件说明 + 实时示例（静态渲染）

packages/
├── components         组件库 + 递归渲染引擎 FreeRender + 事件分发 + Effects + 注册表
├── renderer           RendererRoot（桶入口）+ runtime 子入口（发布快照/页面/模块/样式集取数）
├── store              Pinia：page / editor / data / variable / dict / component / user / counter
├── types              全部 TS 类型（页面 Schema、ApiDefinition、样式集、环境、效果…）
├── ui                 通用 UI（Tabs/Panel/Dialog/Form/Card/Themes/CodeEditor/ContractEditor…）
├── utils              请求客户端 / 信封解包 / 表达式 / 结构脚本 / 颜色 / createId / 鉴权票据
├── request            请求内核：axios 封装 + 预设拦截器（业务失败判定点）
├── plugins            echarts / vxe-grid 封装
├── icons              iconify + lucide 图标封装
├── ai                 AI 能力：stream(SSE) / chat / assistant / drafts / agent 传输层
├── flow               事件流 / 数据流可视化编排（vue-flow）
├── contract           接口契约：样本推断 / 消费点扫描 / 契约合并 / OpenAPI 3 导出
└── page-inspector     页面体检：静态分析 + 运行时自检 + 弹框 UI
```

**依赖方向**（单向，不允许反向）：

```
apps/*  →  packages/{components,renderer,store,ui,ai,flow,page-inspector,contract,plugins,icons}
                     ↓
              types / utils / request
```

`packages/types` 不 import 任何 vue 运行时；`packages/request` 只依赖 axios；`store` 通过 `configureUserAuthApi` / `configurePlatformBaseURL` 反向注入，不直接依赖某个 app 的 api 模块。

### 1.4 一次请求的完整路径

```
① 浏览器 fetch/axios  →  /api/pages/detail?id=1
② dev：Vite proxy     →  http://192.168.9.147:8080（.env 的 VITE_PROXY_TARGET）
   prod：nginx        →  网关 8080
③ 网关：校验 JWT → 解析 userId → 注入 X-User-Id / X-Username
④ 网关：按前缀路由到 lb://free-page
⑤ free-page：UserContext（ThreadLocal）读身份 → 业务 → 返回 {code, data, message}
⑥ 前端：preset-interceptors 解包 → code!==0 抛 ApiError → 页面拿到 data
```

### 1.5 环境与配置

**三种"环境"枚举，别混**（前端 `packages/types` 已分开定义）：

| 枚举                   | 取值                                               | 用在哪                       | 说明                                               |
| ---------------------- | -------------------------------------------------- | ---------------------------- | -------------------------------------------------- |
| 模块环境 `EnvKey`      | `dev` / `test` / `pre` / `prd`（模块 `envs` 对象） | 接口装配时选 baseUrl、拦截器 | 模块级，存在 `pg_module.envs`；生产键是 **`prd`**  |
| 页面部署环境 `PageEnv` | `test` / `pre` / `prod`                            | `publish/deploy/rollback`    | 生产键是 `prod`，后端只收小写原值；无 `dev`        |
| 预览环境 `PreviewEnv`  | `dev` + 上面三个                                   | `/pages/published?env=`      | `dev` = 当前工作副本（未发布也能预览），其余读快照 |

- 后端配置在 Nacos（Data ID `free-ai.yml` 等），**只在 bootstrap 阶段读取，远端会覆盖本地 `application.yml`**——两处都要改。
- 前端配置在各 app `.env`（`VITE_PROXY_TARGET`、`VITE_RENDERER_URL`、`VITE_EDITOR_URL`、`VITE_MICRO_ORIGIN`），`.env.local` 覆盖，不入库。
- 本地默认后端：`http://192.168.9.147:8080`（Spring Cloud 网关，准生产环境）。

---

## 2. 页面数据模型（前后端共同的真源）

### 2.1 PageSchema 总结构

定义在 `packages/types/src/index.ts`（`PageSchema`），后端 Mongo `page_schemas` 按**不透明 JSON** 原样存取——后端不重复建模，形状由前端决定。

| 字段          | 类型                             | 含义                         | 备注                                                                  |
| ------------- | -------------------------------- | ---------------------------- | --------------------------------------------------------------------- |
| `pageId`      | string                           | 页面 ID                      | 与 `pg_page.id` 对应                                                  |
| `pageName`    | string                           | 页面名                       |                                                                       |
| `moduleId`    | string \| null                   | 归属模块                     | 决定环境、L1 拦截器、样式集                                           |
| `preview_img` | string                           | 预览图                       |                                                                       |
| `config`      | `PageConfig`                     | 页面级配置                   | 必须六字段齐全：`props/style/scopeCss/scopeStyle/events/microApp/api` |
| `events`      | `{name, value}[]`                | 页面级事件                   |                                                                       |
| `apis`        | `Record<apiId, ApiDefinition>`   | 页面接口定义（对象而非数组） | 运行时按 id 取状态                                                    |
| `variables`   | `PageVariable[]`                 | 页面变量                     | 表达式 `{{ variables.x }}`                                            |
| `dicts`       | `PageDictRef[]`                  | 页面字典引用                 | 引用模式无 `items`，运行时按来源模块拉                                |
| `styleSetIds` | `string[] \| null \| undefined`  | 页面级样式集**三态**         | `undefined` 跟随模块 / `[]` 不使用 / 数组覆盖；**保存发 `null`**      |
| `elements`    | `ComItemType[]`                  | 组件树（结构真源）           | 主页面；弹框层各自独立                                                |
| `elementsMap` | `Record<id, ComponentEntryType>` | 组件数据扁平表               | 与树 id 一一对应，不内嵌子树                                          |
| `overlays`    | `PageOverlay[]`                  | 弹框 / 抽屉层                | 与主页面平级的独立树                                                  |

**为什么 `config` 必须补齐**：后端把 schema 当不透明 JSON，缺字段不会报错，但前端读 `config.props.*` 会直接白屏。所有出口（`/pages/detail`、`/pages/bootstrap`、`/demo`、发布快照）统一过 `resolvePageConfig(raw)` 补默认值并剥掉历史字段（旧 `microApp.appName` 等）。

### 2.2 `elements` + `elementsMap`：全仓最核心的不变量

一份页面对应**两份表示**：

```ts
// 结构（树）：只放结构信息
interface ComItemType {
  id: string;
  type: string; // 组件类型，对应注册表 key
  name: string | number; // 显示名
  parentId?: string; // 由归一化从树回填，不手写
  elements: ComItemType[];
  slots?: { name: string; elements: ComItemType[] }[]; // 具名插槽，不含 default
  remoteUrl?: string;
  remoteConfigUrl?: string;
  remoteCssUrl?: string; // 远程组件
}

// 数据（表）：只放组件自身数据
type ComponentEntryType = Omit<ComponentType, 'elements' | 'slots'> & {
  elements?: never; // 写入子树 → 编译错误
  slots?: never; // 递归读取子树 → 编译错误
};
```

`ComponentType` 的完整字段：`id / type / name / parentId / config / events（展示用）/ methods / api（deprecated 兼容 mock）/ elements / slots / remote*`。

`config`（`ConfigType`）是组件配置的唯一容器：

| 字段         | 含义                        | 运行时是否消费            |
| ------------ | --------------------------- | ------------------------- |
| `props`      | 组件属性（面板表单写这里）  | ✅ `resolveConfig` 的输入 |
| `style`      | **渲染真值**：内联 CSS 对象 | ✅ 由组件内联应用         |
| `scopeStyle` | 样式面板的**表单副本**      | ❌ 仅编辑态               |
| `scopeCss`   | 自定义 CSS 字符串           | ❌ 只做编辑与存储         |
| `events`     | 事件动作数组                | ✅ `buildEventHandlers`   |
| `api`        | 接口引用（`ApiRef`）        | ✅ 注入 `data` prop       |
| `source`     | 运行时注入的接口解析结果    | 运行时写，不落库          |
| `styleSetId` | 元素级样式集                | ✅ 主题作用域             |
| `effects`    | 动效配置，顺序即叠加顺序    | ✅ `vEffect`              |

**`style` 与 `scopeStyle` 必须同步**：新建组件（`addElement` / `addChildElements`）与 `applyPageSchema` 都会 `scopeStyle = { ...scopeStyle, ...style }`；面板取值走 `resolvePanelStyle()`（两者合并）。只读 `scopeStyle` 会导致 AI 生成 / 接口导入的条目在面板里内外边距为空，且面板第一次写回会把 `style` 整份覆盖。

**读写规则**：

| 需求                       | 做法                                                              |
| -------------------------- | ----------------------------------------------------------------- |
| 渲染 / 遍历结构            | 走 `elements` 树                                                  |
| 按 id 取组件数据           | 查 `elementsMap[id]`                                              |
| 复制 / 插入 / 抽取组合组件 | `cloneElementTree`（走树拿结构 + 按 id 查表拿数据 + ID 重映射）   |
| 新增 / 删除 / 移动         | `editorStore` 的树操作（`treeUtils.ts`），改完同步更新 `parentId` |

**收益**：组件属性写回不需要深拷贝整棵树；同一份数据只有一处（不会出现"树里的 props 和表里的 props 不一致"）；后端存储与 AI 生成都只需要扁平结构。

### 2.3 ApiDefinition（页面接口）

页面级接口存在 `PageSchema.apis`，不是全局数据源（全局数据源在 `pg_data_source`，可导入为页面接口）。

| 字段组   | 字段                                             | 说明                                                                   |
| -------- | ------------------------------------------------ | ---------------------------------------------------------------------- |
| 身份     | `id / name / description`                        | `id` 是运行态 state 的 key                                             |
| 来源     | `sourceType`                                     | `api` / `static` / `expression` / `database`                           |
| 加载策略 | `autoLoad`                                       | 进自动加载队列                                                         |
|          | `autoLoadElementId`                              | **挂载型**：等该组件挂载才加载（每会话一次）；组件删除后 id 悬空即跳过 |
| 请求     | `requestArgs`                                    | 接口级默认参数（`query` / `body`），事件 `args` 只覆盖本次             |
|          | `url / method / headers / contentType / timeout` |                                                                        |
|          | `baseApi / testApi / preApi / prdApi`            | **四环境地址**，装配时按当前 env 选                                    |
|          | `params / body / isCors`                         |                                                                        |
| 响应     | `result`                                         | 包络映射 `{code, codeValue, data, msg}`，`parseResult` 按它取字段      |
|          | `replaceData`                                    | `merge` / `cover` / `reserve`                                          |
| 变量回写 | `variableWrites`                                 | 字段级写变量（按序执行），优先于旧 `writeToVariable`                   |
| 模拟     | `mockData / useMock`                             | 失败**不**回退 mock                                                    |
| 契约     | `contract`                                       | 出入参样例 + 字段类型 + 消费点（AI 生成的关键输入）                    |
| 拦截器   | `interceptors / interceptorAfter`                | 前置 / 后置规则；`reference` 接口随模块快照覆盖，本地追加后置不上传    |

### 2.4 变量、字典、事件、弹层

| 概念 | 类型                                      | 关键点                                                                                                 |
| ---- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| 变量 | `PageVariable { name, type, value, ... }` | 页面级；`variableStore` 存运行值；事件 `setVariable/resetVariable` 改值；弹层可见性也用变量            |
| 字典 | `PageDictRef`                             | 两种形态：**本地**（带 `items`，随页面 JSON 保存）/ **引用**（无 `items`，运行时按来源模块拉）         |
| 事件 | `EventType { name, actions: Action[] }`   | 声明在组件 Schema 的 `events`（能力），数据挂在元素 `config.events`                                    |
| 动作 | `ActionType`                              | 只 5 种：`callApi / refresh / message / resetVariable / setVariable`；`continueOnError` 控制链是否中断 |
| 弹层 | `PageOverlay`                             | `kind: modal                                                                                           | drawer`；独立 `elements/elementsMap`；`visibleVar`自动创建的变量（true 开 false 关）；固定 4 个生命周期事件`onOpen/onClose/onConfirm/onCancel` |

### 2.5 归一化：只发生在入口

存量页面（旧 `children` 树、字符串子节点引用、旧 `sourceType: 'dataSource'`、对象形态的 `events/variables/dicts/apis`）在**加载边界**统一收敛，入口只有五处：`setPageData`、发布快照 `publishedPageSnapshot`、`dict.seed`、`variable.syncVariables`、`setApis`。

`normalizePageData(raw)` 做的事（`packages/store/src/modules/pageNormalize.ts`）：

1. `elements` / `children` 同时存在时按 id 去重后合并；
2. 递归建树：缺 `id` / 缺 `type` / 深度 > 200 / 重复挂载或成环 → 跳过并 `console.warn`（**不抛错**，一个坏节点不该毁整页）；
3. 把条目里内嵌的整棵子树剥离，统一写进 `elementsMap`；
4. `parentId` 由树回填，`name` 只在表里缺失时回填（树只存结构，名称属于数据，Tool 读的是表）；
5. 具名插槽递归同样处理，空插槽不保留；
6. 每个 `overlay` 走**同一套**树归一，补默认 `kind/title/zIndex/config`；
7. `apis` 过 `normalizeApiDefinitions`（集合转对象、旧 dataSource 转 api）。

**不要放在热路径**：`setElements` 这类每次拖拽都调用的 action 不做归一（性能 + 不允许静默改结构）。

### 2.6 保存快照：发什么、为什么发 null

编辑器顶栏保存 = `JSON.parse(JSON.stringify(toRaw(pageStore.buildPageSnapshot())))` → `POST /pages/update {id, schema}`。

`buildPageSnapshot()` 的规则：

| 处理                                                          | 原因                                                                                                                    |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| 先 `syncActiveLayer()`                                        | 当前编辑的是弹层时，把弹层树写回 `overlays[activeLayerId]`，否则保存的是切层前的旧数据                                  |
| 用 `mainElements/mainElementsMap` 覆盖 `elements/elementsMap` | `elements` 在切层时只是当前层镜像，主页面真值在 `main*`                                                                 |
| 剔除 `mainElements / mainElementsMap / activeLayerId`         | 纯编辑器内部字段，不落库                                                                                                |
| 始终带 `overlays`（无层时 `[]`）                              | 不发 = 后端保留旧值，删掉的层会"复活"                                                                                   |
| `styleSetIds: this.styleSetIds ?? null`                       | **后端对 schema 字段按「缺省 = 保留旧值」处理**，`JSON.stringify` 会丢 `undefined` 键；只有 `null` 能表达"切回跟随模块" |
| 保存前 `delete schema.moduleName`                             | `moduleName` 来自 `/modules/detail` 只读展示，落库只会留下模块改名后的旧名字                                            |

保存成功后的副作用顺序也有讲究：**先埋采用率，再刷新脏基线**（`markPageClean`），否则基线被刷新后判不出"这一轮有没有改过"。

### 2.7 前后端存储映射

| 前端概念                                | 后端落点                                                          | 说明                                                       |
| --------------------------------------- | ----------------------------------------------------------------- | ---------------------------------------------------------- |
| 当前工作副本（编辑器保存的整份 Schema） | Mongo `page_schemas`（按 `pageId`）                               | 一页一条，整体读写                                         |
| 发布产生的版本                          | MySQL `pg_page_version` + Mongo `page_schema_versions`            | MySQL 存指针 `schema_ref`，Mongo 存全文快照                |
| 环境指针                                | MySQL `pg_page_env (page_id, env)`                                | 一个页面一个环境一条，`uk_page_env` 保证                   |
| 页面元信息                              | MySQL `pg_page`                                                   | `status`（draft/published/offline）、`version` 是当前指针  |
| 页面接口定义                            | 存在 Schema 的 `apis` 里                                          | 不单独建表                                                 |
| 页面变量                                | 存在 Schema 的 `variables` 里                                     | 模块级变量另有 `pg_variable` + `pg_module_variable`        |
| 页面字典                                | 存在 Schema 的 `dicts` 里                                         | 全局字典在 `pg_dict`                                       |
| 样式集                                  | `pg_style_set.tokens`                                             | 模块绑定 `pg_module.style_set_ids`，页面覆盖 `styleSetIds` |
| 组件描述符                              | `pg_component` + Mongo `component_schemas` / `component_contents` | system 有 schema_ref，composite 有 content_ref             |
| 模板                                    | `pg_template` + Mongo `templates`                                 | 从模板建页 = 复制 schema                                   |

### 2.8 数据表/集合清单（提炼）

**MySQL 3 库 35 表**

| 库                     | 表                                                                                                                                                                                                                                                                                    | 作用                                                                                       |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `free_system`（8）     | `sys_user` / `sys_role` / `sys_menu` / `sys_role_menu` / `sys_user_role` / `sys_settings` / `sys_log` / `stat_visit`                                                                                                                                                                  | 用户角色菜单（菜单与按钮权限共用一张表，靠 `type` 区分）、单行系统设置、审计、按天访问统计 |
| `free_page`（14）      | `pg_page` / `pg_page_version` / `pg_page_env` / `pg_component` / `pg_data_source` / `pg_dict` / `pg_variable` / `pg_module` / `pg_module_data_source` / `pg_module_dict` / `pg_module_variable` / `pg_style_set` / `pg_template` / `pg_page_acl`                                      | 页面与版本、环境指针、组件、四类资产、模块与三张授权关联表、样式集、模板、页面 ACL         |
| `free_knowledge`（13） | 入库链 `rq_document` / `rq_document_version` / `rq_chunk`；指标图谱 `rq_metric` / `rq_metric_datasource` / `rq_metric_suggestion` / `rq_doc_metric_link` / `rq_doc_page_link`；生成辅助 `rq_component_capability` / `rq_page_index`；队列 `rq_task` / `rq_job`；ACL `rq_document_acl` | 文档→版本→切块、指标与关联、组件能力物化、页面摘要索引、任务队列                           |

**MongoDB 3 库 27 集合**

| 库                                 | 集合                                                                                                                                                                                                                                                                                                                                        | 作用                                                                                                    |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `free_page`（5）                   | `page_schemas` / `page_schema_versions` / `component_schemas` / `component_contents` / `templates`                                                                                                                                                                                                                                          | 当前 Schema、版本快照、组件描述符、组合组件实现、模板                                                   |
| `free_knowledge`（6，含 2 GridFS） | `rq_doc_contents` / `rq_gen_exemplar` / `rq_page_logic` / `rq_component_observation` + `rq_doc_originals.files/.chunks`                                                                                                                                                                                                                     | 文档正文、范例池、页面逻辑摘要、组件契约偏差观测、原件                                                  |
| `free_ai`（16，含 1 组 GridFS）    | 会话 `ai_conversations` / `ai_messages` / `ai_page_drafts`；图片 `ai_images(+files/chunks)`；质量 `ai_gen_metrics` / `ai_quality_suggestions`；评测 `ai_eval_runs` / `ai_eval_run_tasks` / `ai_eval_baselines` / `ai_eval_baseline_approvals` / `ai_eval_case_sets` / `ai_eval_policy` / `ai_eval_capability_rules`；变体 `ai_gen_variants` | 会话与消息（**不存 Schema 本体**，只存 `schemaHash` + 字节数）、生成指标（27 字段）、评测全套、变体自治 |

### 2.9 版本与环境：指针模型

```
编辑（draft）
  pg_page.status = draft
  Mongo page_schemas（工作副本，反复覆盖）
        │ POST /pages/publish {id, env}
        ↓
发布
  ① Mongo page_schema_versions 写入快照
  ② pg_page_version 插入 (page_id, version, schema_ref → 快照 _id)
  ③ pg_page.version = version；status = published
  ④ pg_page_env 指针 (page_id, env) → version        ← 同时完成"部署到该环境"
        │ POST /pages/deploy {id, version, env} / /pages/rollback
        ↓
部署 / 回滚
  pg_page_env 更新指针（不复制 Schema、不产生新版本）
        ↓
渲染端 GET /pages/published?pageId=&env=
  按 env 取指针 → pg_page_version.schema_ref → Mongo 快照
  env=dev → 直接读当前工作副本（未发布也能预览）
```

| 操作       | 语义                              | 对线上的影响                   |
| ---------- | --------------------------------- | ------------------------------ |
| `publish`  | 生成新版本 + 把目标环境指针指过去 | 该环境立即生效（其它环境不动） |
| `deploy`   | 把**已存在**的版本指向某环境      | 该环境立即生效                 |
| `rollback` | 指针指回旧版本                    | 该环境立即生效，不产生新版本   |
| `offline`  | `status=offline`                  | 页面下线                       |
| `restore`  | 从回收站恢复（`deleted=0`）       | 不影响指针                     |

**为什么 deploy 只改指针**：同一份快照可被 test/pre/prod 同时指向。复制 Schema 会出现"三个环境各一份，改了一个另两个不知道"。

> ⚠️ **一处需要以网关 `/v3/api-docs` 复核的语义**：后端文档把"产版本（publish）"与"挪环境指针（deploy）"描述为两步；但当前前端编辑器**只调** `POST /pages/publish {id, env}`，发布后靠 `versions[].envs` 解锁该环境的预览（说明 env 指针确实被移动了），管理端另有独立的 `POST /pages/deploy` 用于"把某个历史版本部署到环境"。仓库里的 `page-docs.json` 是较早的快照（`PageActionDTO` 还没有 `env`、也没有 `/pages/published|bootstrap|deploy`），不能作为依据。**结论：publish 至少支持带 env 一并部署；deploy 用于部署既有版本。以网关规格为准。**

### 2.10 全局数据约定（改表前必读）

| 约定          | 说明                                                                                                                                                                                                  |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 主键          | `BIGINT` 雪花 ID，应用侧生成，非自增                                                                                                                                                                  |
| 逻辑删除      | `deleted TINYINT`（0/1），**所有查询必须带 `deleted=0`**；回收站就是 `deleted=1`                                                                                                                      |
| 唯一约束      | `uk_xxx_active` 是**函数索引**，只对 `deleted=0` 生效 → 删掉后可用同一个 code 重建                                                                                                                    |
| 逻辑引用      | `author_id` / `data_source_id` 等跨库引用**不建外键**（跨库 + 避免锁），存 ID + 冗余 code，靠漂移检测发现失效                                                                                         |
| 冗余快照      | `owner_name` / `data_source_code` 写时快照，允许与源不一致（列表展示用）                                                                                                                              |
| MySQL ↔ Mongo | **单向引用**：MySQL 指 Mongo；Mongo 不反向引用。删除一律逻辑删除，Mongo 文档体保留便于恢复                                                                                                            |
| 事务          | 单库事务。跨库不做分布式事务：**先写 MySQL 元数据、再写 Mongo 内容**，失败标 `ingest_status=failed` + `error_message`，由重试任务补齐                                                                 |
| 数据量现状    | `pg_page` 活跃 5 / 总 199（194 在回收站，评测反复建页留下）；`rq_chunk` 5,576；`rq_document` 365；`rq_metric_suggestion` 4,637 待处理；`ai_conversations` 397 / `ai_messages` 793；`page_schemas` 200 |

---

## 3. 后端架构（提炼）

### 3.1 职责边界

| 服务      | 管什么                                                         | 不管什么                                           |
| --------- | -------------------------------------------------------------- | -------------------------------------------------- |
| gateway   | 鉴权、身份注入、路由、CORS                                     | 不做业务、不做限流（限流未实现）                   |
| system    | 用户 / 角色 / 菜单权限码 / 设置 / 审计 / 工作台                | 不碰页面数据                                       |
| page      | 页面 / 版本 / 环境指针 / 组件 / 四类资产 / 模块 / 模板 / ACL   | 不生成 Schema、不做检索                            |
| knowledge | 文档入库 / 切块 / 检索 / 指标 / 页面索引 / 组件能力 / 任务队列 | 不写页面、不调模型                                 |
| ai        | SSE 生成 / 校验修复 / 会话 / 图片 / 指标 / 评测 / 变体         | 不直接改页面（只产出 Schema，由前端应用）          |
| agent     | 多步编排：查页面 → 查知识 → 规划 → 生成 → 改页面               | 不存业务数据（通过 HTTP 调 page / ai / knowledge） |

**一句话分工**：`agent` 是编排者，`ai` 是生成器，`page` 是唯一的数据所有者，`knowledge` 是唯一的检索入口。

### 3.2 认证与权限

**登录链路**（与前端 `packages/store/modules/user.ts` 对齐）：

```
POST /api/auth/login {username,password}
  → BCrypt 校验 sys_user
  → JWT（userId/username/exp，默认 15 分钟）
  → Redis 权限快照 sys:perm:{userId} = 权限码集合
前端持 token，后续 Authorization: Bearer <jwt>
  → 网关验签 → 注入 X-User-Id / X-Username
  → 业务服务从 UserContext(ThreadLocal) 读身份
```

| 端点                  | 用途                                           | 前端落点                                                      |
| --------------------- | ---------------------------------------------- | ------------------------------------------------------------- |
| `POST /auth/login`    | 登录，返回 token + refreshToken                | admin 登录页；`responseReturn:'body'`（要拿 message）         |
| `POST /auth/refresh`  | 续期                                           | `authRefresh.ts` 的换牌拦截器（1002 / 401 触发，单飞 + 重放） |
| `POST /auth/logout`   | 登出（令牌进黑名单）                           | 三端 logout                                                   |
| `POST /auth/ticket`   | 签发一次性票据 `{target: editor｜renderer}`    | 编辑器预览 / 管理端打开编辑器                                 |
| `POST /auth/exchange` | 票据换 JWT                                     | `bootstrapFromTicket`（mount 前 await，5s 超时）              |
| `GET /auth/user`      | 当前用户 + `permissions` + `actionPermissions` | 登录后 / 刷新页面                                             |

**票据模式是"免二次登录"的关键**：管理端打开编辑器、编辑器预览渲染器，都是先 `requestTicket(target)` 再 `window.open(url?ticket=...)`；被打开方首行 `bootTicket` 把 `#ticket=` 撕掉（避免留在地址栏，一次性票据会被重放），再 `/auth/exchange` 换正式 token。票据失败降级为无票据打开，不阻塞主流程。

**权限模型三级**：用户 → 角色（`sys_user_role`）→ 菜单 / 按钮（`sys_role_menu` → `sys_menu`，`type` 区分 `catalog/menu/button`）。

| 判定                  | 返回码 | 说明                |
| --------------------- | ------ | ------------------- |
| 无 token / token 无效 | `1002` | 网关层拦截          |
| 权限快照缓存未命中    | `1003` | **不查库直接拒**    |
| 快照有效但无该权限码  | `1004` | `RequirePermAspect` |
| 拥有 `*`              | —      | admin 全量放行      |

⚠️ **1003 的后果**：新建用户 / 被改权限的用户必须**先从 system 登录一次**写入 Redis 快照，否则所有带 `@RequirePerm` 的接口都返回 1003。前端对此有专门处理：admin 收到 1003 弹「重新登录」确认框（并发只弹一次），编辑器收到 1003 引导跳管理端登录。

⚠️ **权限覆盖不全**：`@RequirePerm` 只标了约 30 个接口（页面/文档/任务/指标/评测），其余大量接口只靠「网关鉴权 + 登录态」保护。这是已知取舍，不是遗漏。

**资源级 ACL**：`pg_page_acl`（view/edit/publish/delete）与 `rq_document_acl`（view/edit），授权主体是 `subject_type(user|role) + subject_id`。页面 ACL 表当前 0 行（功能已实现未启用），前端页面详情的 `canEdit` 已是「`actionPermissions` **且** 页面 ACL」双判。

**审计**：`@AuditLog` + SpEL 落 `sys_log`，**只覆盖 system 的写操作**；free-page 写操作无审计（失败的调用也不记）。

### 3.3 接口面

232 个端点，全部走网关 `/api/**`，统一信封 `{code, message, data}`，`code=0` 成功。

| 域             | 数量 | 代表接口                                                                                                                         | 前端调用点                                            |
| -------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| free-system    | 31   | `/auth/*`、`/users/*`、`/roles/*`、`/menus/*`、`/logs/list`、`/system`、`/dashboard/*`                                           | 三端 auth + admin 系统五页                            |
| free-page      | 59   | `/pages/*`、`/templates/*`、`/modules/*`、`/components/*`、`/dicts/*`、`/styleSets/*`、`/variables/*`、`/dataSources/*`、`/demo` | editor 14 个 api 模块 + admin 9 个 + renderer runtime |
| free-knowledge | 72   | `/knowledge/documents/*`、`/metrics/*`、`/links/*`、`/page-index/*`、`/components/*`、`/tasks/*`、`/search`、`/embedding/*`      | admin knowledge（1,143 行）+ tasks                    |
| free-ai        | 68   | `/ai/chat/stream`、`/ai/images/*`、`/ai/quality/*`、`/ai/eval/*`、`/ai/page/plan*`                                               | editor ai/agent + admin ai-quality/aiEval             |
| free-agent     | —    | `/agent/stream`、`/agent/runs/*`、`/agent/conversations/*`、`/agent/conversation-groups/*`                                       | editor `ai/agent`（深导入）                           |

**约定**：

- 列表类多为 **POST + 查询体**（`{page, pageSize, ...filters}`），不是 GET query；
- 分页字段是 `page` / `pageSize`（前端默认 `pageSize=10`，选项 `[10,20,50]`），响应 `{list, total}`；`total` 是 int64，可能以**字符串**下发（前端 `withTotal` 收成 number）；
- id 是**雪花 ID（string）**，禁止 `Number(id)`（超 2^53 会静默改值），前端统一 `toStringId`；
- 部分列表不分页（`/modules/list` 全量裸数组、`/styleSets/list` 裸数组、`/pages/versions` 裸数组），前端必须做空值守卫；
- 上传 / 外部导入 / 同步用 `responseReturn:'body'` 自己判 code（要区分 1201 不可用、部分成功）；上传超时 300s，Confluence/语雀同步 900s。

### 3.4 四个关键后端设计

**① `rq_task` 异步任务队列（全平台最值得学的表）**

| 机制     | 字段/索引                                                     | 解决什么                                                 |
| -------- | ------------------------------------------------------------- | -------------------------------------------------------- |
| 幂等键   | `idempotency_key` 唯一（`task_type + biz_id + payload 摘要`） | 重复入队返回已有任务（`deduplicated=true`）              |
| 乐观领取 | `idx_rq_task_claim(status, next_run_at, priority)`            | "取一条待跑任务"是一次索引扫描                           |
| 租约     | `lease_owner` + `lease_until`                                 | runner 崩溃后过期可被接管，任务不永久卡死                |
| 取消标记 | `cancel_requested`                                            | 不做强制中断，handler 在检查点自行退出（强杀会留半成品） |

`progress` / `stage` 是**逐条上报**，不是心跳（心跳另在 `ai_eval_run_tasks.heartbeatAt`）。

**② 生成指标 `ai_gen_metrics`（27 字段，质量体系的原始数据源）**

- `outcome`：`success / timeout / empty / error / cancelled`；
- `source`：`user` / `eval`（**评测流量隔离**，聚合默认排除）；
- `issuePaths`：`PROP_TYPE /elementsMap/x/config/props/configField` —— 只存错误码说不出"哪个组件哪个属性"；
- `repairRounds / parseRepaired`：自修轮数与是否重试过解析；
- `citationCount / exemplarHitCount`：知识库有没有用的唯一证据；
- `fingerprint / model / promptVersion`：把指标变化归因到具体变量；
- 三层定位：`conversationId` → `assistantMessageId` → `traceId`（Agent 的 runId 作为 `X-Trace-Id` 透传）。

**③ 质量判据三层**

| 层          | 存哪                                 | 是什么                                            | 能否配置                             |
| ----------- | ------------------------------------ | ------------------------------------------------- | ------------------------------------ |
| L1 平台契约 | 代码（`PageSchemaValidator`）        | Schema 合法性底线                                 | ❌ 不能被配置改掉（SRE 底线）        |
| L2 质量判据 | `ai_eval_policy`（版本化）           | 哪些检查算"可用"/"结构合法"、可用率门槛、漂移阈值 | ✅ 改判定不用发版                    |
| L3 能力规则 | `ai_eval_capability_rules`（版本化） | `{capability, assertions[{verb,...}]}`            | ✅ 规则在库，**动词在代码**（12 个） |

L3 的安全设计：**遇到未知动词必须判失败，绝不能静默通过**——否则一次拼写错误会让所有能力断言形同虚设。

**④ 变体自治闭环**

```
propose → draft
A/B：基线臂置 testing（不注入）→ 跑 → 候选臂置 adopted（注入）→ 跑
     → **无条件恢复 testing**（catch + finally）→ 按 errorCount/warningCount 自动裁决
adopted → GenVariantInjector 注入**每一次**生成
```

- 判据刻意保守：任一指标变差 → `rejected`；任一改善 ≥ 阈值（默认 1）且无变差 → `adopted`；提升未达阈值 → `rejected`；内容不可读 → `rejected`（哪怕指标达标）。
- **只有 `adopted` 会注入**，`testing/draft/rejected/retired` 对生成行为完全等价。
- A/B 至少 5 条用例（2 条时两臂各有输赢，那是随机性），门槛在服务端强制。
- 唯一的不可逆风险点是"变体停在 adopted"，所以恢复 `testing` 必须无条件执行且不能把 `process.exit()` 写在恢复之前。

### 3.5 运维要点

| 事项     | 结论                                                                                                                             |
| -------- | -------------------------------------------------------------------------------------------------------------------------------- |
| 健康检查 | 只有 `/health`（`info,health`），刻意不暴露 `env/heapdump/configprops`                                                           |
| 打包顺序 | 先停服务 → `mvn package` → 起服务；jar 被占用会把 jar 打回薄 jar（「没有主清单属性」）                                           |
| Nacos    | 远端配置**只在 bootstrap 阶段读**，且覆盖本地 `application.yml`——两处都要改                                                      |
| 日志     | `logs/eval-runner.*.log`（runner）、各服务 stdout、Mongo `ai_gen_metrics`（比日志更结构化）、MySQL `sys_log`（仅 system 写操作） |
| 端口     | 业务服务不发布宿主机端口，只 `expose`                                                                                            |

---

## 4. 前端架构

### 4.1 仓库结构与依赖方向

```
apps/  editor(288 文件/26.7k 行)  admin(415/45.5k)  handbook(16/1.1k)  renderer(12/0.3k)  renderer-micro(10/0.4k)
packages/  components(227/10.3k)  ui(132/12.1k)  ai(56/11.5k)  flow(52/4.8k)  page-inspector(22/4.7k)
           renderer(24/4.0k)  store(23/3.8k)  types(9/2.1k)  utils(20/1.7k)  plugins(23/1.6k)
           contract(7/0.8k)  icons(4/0.1k)  internal/vite-config
tests/     90 文件 / 10.8k 行（按 admin / ai / components / renderer / store / types / ui / utils 分目录）
```

依赖单向：`apps → 业务包 → types/utils/request`。几处刻意为之的解耦：

| 设计                                                                   | 原因                                                                |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `store` 不 import 任何 app 的 api                                      | 通过 `configureUserAuthApi` / `configurePlatformBaseURL` 由入口注入 |
| `components/core` 是轻量入口                                           | renderer / 编辑器画布从 core 取渲染引擎；桶入口会二次拉入异步组件   |
| `renderer` 桶只导 `RendererRoot`，取数在 `@free-code/renderer/runtime` | handbook 只做静态渲染，不能把请求客户端拖进去                       |
| `ai/agent` 不进桶                                                      | 聊天模式不需要它，避免无条件加载 normalize / stream                 |

### 4.2 编辑器（设计时核心）

**布局**：外层 `DndProvider(HTML5Backend)`，非全屏 `Splitpanes` 三栏（左 18% / 中自适应 / 右 20%）；全屏时三栏收成画布 + 悬浮坞（`FullscreenDock` / `FullscreenPanels`），左右坞同一时刻只开一个。

**启动三分支**（`views/editor/index.tsx`）：

| 入口            | 行为                                                                                                                                                                             |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `?pageId=`      | `bootstrapEditor` → `GET /pages/bootstrap` 一次取齐 page/module/styleSets/componentConfigs/settings；page 缺失回落 `GET /demo`（有 pageId 时提示「页面加载失败，使用演示数据」） |
| `?templateId=`  | 模板内容编辑（保存写回 `templates/update`，退出前校验未保存）                                                                                                                    |
| `?compositeId=` | 组合组件内容编辑（保存写回资产 content）                                                                                                                                         |

**左栏 8 个页签**：

| 页签      | 组件                          | 职责                                                                    |
| --------- | ----------------------------- | ----------------------------------------------------------------------- |
| 组件仓库  | `ElementStore`                | 系统组件 + 自定义组件，拖拽源；分组来自 `componentCatalog`              |
| 页面大纲  | `PageTree`                    | 树形结构，拖拽调整层级 / 插到插槽；展开态外置 `expandedKeys`            |
| 页面层    | `PageLayers`                  | 主页面 ⇄ 弹框/抽屉层切换（`switchLayer`）                               |
| 页面 JSON | `PageData`                    | 整份 schema 预览 / 编辑                                                 |
| 页面接口  | `PageInterface` + `ApiDialog` | 接口列表 + 七个面板（基础/请求/响应/Mock/转换/契约/拦截器）+ 导入数据源 |
| 页面变量  | `PageVar`                     | 变量 CRUD + 导入模块变量                                                |
| 页面字典  | `PageDicts`                   | 字典 CRUD + 导入                                                        |
| 页面设置  | `PageSetting`                 | 宽度 / 主题 / 样式集 / 微应用开关 / 运行态排序                          |

组合组件编辑时只保留前三个 + JSON；底部「刷新模块数据」会重拉模块详情并重跑引用解析。

**右栏四个配置页签**（选中组件时）：

| 页签 | 组件          | 说明                                                                                   |
| ---- | ------------- | -------------------------------------------------------------------------------------- |
| 属性 | `PropsConfig` | 由组件 `{Component}Config.attrs` 驱动渲染表单                                          |
| 样式 | `StyleConfig` | 布局/文字/外观/自定义 CSS/样式集/动效 → `editElementStyle`                             |
| 数据 | `ApiConfig`   | 绑定页面接口、字段路径、转换规则、字段映射预览                                         |
| 事件 | `EventConfig` | **仅当组件声明了能力事件**（`resolveCapabilityEvents`）时出现；动作链 + 可视化编排入口 |

未选中时：页面信息 + 页面样式；在弹框层且未选中内部组件时自动把「层」当选中对象，页签换成弹框设置 + 弹框事件。

**工具栏**：撤销 / 重做 / 历史下拉 / 缩放（缩小、100%、放大、适应宽度）/ 画布宽 / 全屏 / 预览 / 数据流总览 / OpenAPI 导出 / 存为组件。

**Header**（`layout/components/Header`，不在 views 内）：品牌 + 页面体检 + 页面统计（页面/组件/接口/变量/字典）+ 层切换 + 预览（按环境，未部署禁用）/ 保存 / 发布 + AI 助手 + 主题 + 用户。`Ctrl/Cmd+S` 保存。

**保存 = 一次序列化 + 一次 POST**：

```
buildPageSnapshot()            // 主页面真值 + overlays + styleSetIds ?? null
  → JSON 深拷贝（toRaw 去掉响应式代理）
  → delete schema.moduleName   // 只读字段不落库
  → POST /pages/update {id, schema}
  → 成功：reportAdoptionOnSave()（必须在 markPageClean 之前）→ markPageClean() → toast
```

**发布 = 版本 +1 + 挪目标环境指针**：`POST /pages/publish {id, env}`；返回只保证 `data.page.version`。前端发布后重拉版本列表（可能解锁新环境的预览）。

**撤销/重做**：`editorStore` 维护 `_historyPast / _historyFuture` 快照栈，**上限 50**，快照内容不只是元素树，还含 `apis / overlays / activeLayerId` + `PageAssetsSnapshot{variables, dicts, config, events}`——否则恢复的元素树会引用到已撤销的变量。`jumpToHistory(index)` 会把"当前状态"插到 future 头部，支持任意回跳。

**`applyPageSchema` 是整页应用（Agent 落点）**：写入顺序 `config → variables → dicts → events → styleSetIds → 元素（含 scopeStyle 对齐）→ overlays → apis(replaceApis)`，最后 bump `schemaRevision` 重挂画布。

**页面体检**（`packages/page-inspector` + `apps/editor/src/runtime-check`）：4 个页签——概览 / 依赖与引用 / 检查（前三个来自静态分析 `analyzePage`，不发请求不渲染）/ 运行自检（在画布内真实跑 autoLoad 链路：`beginRuntimeSelfCheck` → 重挂画布 → 等状态稳定（含 1.5s 绑定宽限）→ 事件彩排 → 出报告 → 恢复 states / 变量 / 选中 / preview）。

### 4.3 管理端

19 个视图目录，路由为 `/admin/*`：

| 分组     | 页面                                                                                                           | 关键能力                                                                                                                                                                           |
| -------- | -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 页面     | `pages` / `pages/Trash` / `pages/detail`                                                                       | 列表（`onActivated` + `visibilitychange` 重拉）、配置跳编辑器（先缓存列表行，没有按 id 查元信息接口）、发布（选环境）、软删/恢复/彻底删；详情 8 个分区 + ACL + 部署版本 + 存为模板 |
| 资产     | `components` / `modules` / `templates` / `dicts` / `stylesets` / `datasources` / `variables`                   | 模块详情 9 个面板（基础/环境/拦截器/数据源/变量/字典/样式集/页面）分块保存；四类资产 CRUD                                                                                          |
| 系统     | `users` / `roles` / `menus` / `logs` / `settings`                                                              | 用户含角色分配；角色带菜单权限弹框；菜单是 vxe 树表（拖拽调层级/排序，`type=button` 的 code 就是权限码）；设置逐行开关                                                             |
| 知识库   | `knowledge/{documents,metrics,search,page-index,components,jobs,tasks,embedding}`（**8 个子路由**，不是 3 个） | 文档列表/详情/切块/版本/ACL、上传与 OCR 轮询、Confluence/语雀导入、检索、指标与候选、关联、页面索引、组件能力、任务中心、向量运维                                                  |
| 生成质量 | `ai-quality`                                                                                                   | 4 个页签：总览 / 质量 / 评测（漂移 + 用例集）/ 自成长（建议 / 组件知识 / 范例池 / 变体）。页签状态放共享 ref，**刻意不同步路由**                                                   |

**权限落地有两套，别混**：

| API                                     | 判定                                         | 用于                            |
| --------------------------------------- | -------------------------------------------- | ------------------------------- |
| `hasPermission` / `v-perms` / `<Perms>` | `permissions`（菜单级，支持 `*` 与点分前缀） | 菜单 / 页面级入口               |
| `hasAuth` / `v-auth` / `<Auth>`         | `actionPermissions`（按钮级，精确匹配）      | 按钮 / 操作项（新代码以此为准） |

**菜单渲染**：路由常量表 → 按权限过滤 → 用 `/menus/list` 记录覆盖名称/图标/排序/可见性（`type=button` 不进菜单；子项全隐藏时目录也隐藏）。

### 4.4 渲染器两种形态

| 形态                                 | 入口                     | 取数                                                                                                            | 鉴权                                                                             |
| ------------------------------------ | ------------------------ | --------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| 独立站点 `apps/renderer`             | `/renderer?pageId=&env=` | `GET /pages/published`；非 `/home` 时 `prefetchPageRuntime` 与路由 chunk 并行；`takePageRuntime` 复用 in-flight | `env` 缺省或 `prod` → 匿名；`dev/test/pre` → 只注入 token（`tokenOnly`，不换牌） |
| qiankun 子应用 `apps/renderer-micro` | `/<pageId>/`             | 父应用下发的 `page/module/styleSets/styleSetIds` 优先，缺 page 才自己取                                         | 令牌来自父应用 `props.accessToken` 或 localStorage；**关闭换牌**                 |

**micro 的生命周期**：`renderWithQiankun({bootstrap,mount,unmount,update})`；`update` 重新 mount（换 apiBaseURL / token / 路由基址）；`unmount` 递增 generation + `history.destroy()`（popstate 不随 unmount 摘）。`page.config.microApp.enabled === false` 时直接显示「该页面未开启子应用服务」。

**运行态排序（runtimeSort）**：页面 `config.props.runtimeSort = { enabled, scope: 'sibling'|'flexible' }`，**缺省关闭**；访客的调整只写浏览器本地（key 由 `pageId + pageEnv` 拼），不回写页面。`RendererRoot` 用 `useRuntimeSort` 产出 `layoutElements/layoutElementsMap` 再交给 `FreeRender`，所以排序是"渲染层重排"，不改 Schema。这个能力说明系统的定位已经不止"静态低代码"——同一份页面允许终端用户按自己的习惯调布局。

### 4.5 共享包职责

| 包               | 关键导出                                                                                                                                                         | 谁在用                            |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| `types`          | 全部域类型 + `createDefaultPageConfig` / `resolvePageConfig` / `resolveRuntimeSortConfig` / `resolvePreviewEnvs`                                                 | 全部                              |
| `utils`          | `createPlatformRequestClient`、`apiEnvelope`、`expression`、`structureScript`、`pageApiRequest`、`authenticatedBlob`、`authTicket`、`apiNormalize`、`parseStyle` | 全部                              |
| `request`        | `RequestClient` + preset 拦截器（业务失败判定、换牌、错误文案）                                                                                                  | utils                             |
| `store`          | 8 个 Pinia store（page/editor/data/variable/dict/component/user/counter）                                                                                        | app / renderer / inspector        |
| `components`     | 组件库 + `FreeRender` + `resolveConfig` + 事件 dispatcher + Effects + 注册表 + catalog                                                                           | editor 画布 / renderer / handbook |
| `renderer`       | `RendererRoot`（桶）+ `runtime`（页面/模块/样式集/快照取数）                                                                                                     | renderer / micro                  |
| `ui`             | Tabs/Panel/Dialog/Form/Card/Pagination/Themes/CodeEditor/ContractEditor/JsonViewer/Interceptor                                                                   | 全部                              |
| `plugins`        | ECharts 封装（token 主题 + 指纹重建）、vxe-grid 封装                                                                                                             | Scene / Charts 组件               |
| `ai`             | chat / assistant / drafts / stream / agent（SSE + 结果归一）                                                                                                     | editor / admin                    |
| `flow`           | 事件流/数据流编排（vue-flow）+ `eventToFlow/flowToEvent`                                                                                                         | 编辑器事件面板                    |
| `contract`       | 样本推断 / 消费点扫描 / 契约合并 / OpenAPI 3 导出                                                                                                                | 接口面板 / admin                  |
| `page-inspector` | `analyzePage` / runtime 自检 / 弹框 UI                                                                                                                           | 编辑器体检                        |
| `icons`          | `RenderIcon` + lucide 重导出                                                                                                                                     | 全部                              |

### 4.6 工程化

| 主题       | 规则                                                                                                                                                                                                                                              |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 构建分块   | `codeSplitting` 只给 vue 家族 / element-plus / dnd 建组，且**保持默认递归**（`includeDependenciesRecursively:false` 会形成循环 import，生产包白屏 `isFunction is not a function`）；**不给 monaco 建组**（会吞 preload-helper → monaco 首屏加载） |
| 首屏预算   | `pnpm analyze:first-load editor --route editor- --budget-js 1000 --budget-css 330`；首屏闭包禁止 `monaco / echarts / vxe / TablePro / shiki / mermaid`                                                                                            |
| 桶入口     | Scene(vxe)、Charts(echarts)、MicroApp(qiankun) 不进 `components` 桶；`ui` 桶含 ContractEditor/Interceptor（monaco），入口链路走深导入；`ai/agent`、`editor/api/agent` 一律深导入                                                                  |
| 样式分层   | editor/admin 自绘界面 → Tailwind utilities（`cn()`）；EP 内部节点覆盖 → 独立 skin CSS；共享包 / 渲染链 → 原生 style 或 Emotion，**不引 Tailwind**                                                                                                 |
| 颜色 token | 唯一来源 `ui/src/Themes/tokenCatalog.ts`，themeState 内联到 `<html>`；禁止 `!important` 改 token（内联永远赢）                                                                                                                                    |
| 渲染器分块 | renderer **不建 element 组**（懒加载用到的 EP 会进首屏，实测 875KB→458KB）；editor 反之保留（去组 970KB→1522KB）                                                                                                                                  |

---

## 5. 运行时引擎

### 5.1 渲染链路

```
RendererRoot (packages/renderer)
  ├─ ThemeProvider（样式集 / 亮暗 / token 作用域）
  ├─ FreeRender  ← 遍历 elements 树，按 id 从 elementsMap 取数据
  ├─ OverlayHost ← 弹框/抽屉层，仅 visible 时渲染
  └─ RuntimeSortDock（异步，仅页面开启 runtimeSort 时）
```

**`RendererRoot` 的同步顺序（不能调换）**：

```text
module       → pageStore.setModuleContext   // L1 拦截器 + 模块 envs + 归属模块
config.props → pageStore.setConfigProps     // → dataStore.setRequestConfig（env/apiPrefix/timeout/L2）
variables    → pageStore.setVariables       // seedDefaults + syncVariables
apis         → pageStore.setApis            // → syncApis → scheduleAutoLoad（nextTick 后才发）
dicts        → dictStore.resolveReferences  // 不 await，异步补
elements     → watchEffect（runtimeSort 产出后 setElements）
```

**为什么先 module / config / variables 再 apis**：`syncApis` 之后的首批请求在发出时会现算 `moduleEnvs / moduleInterceptors / requestConfig / vars`。顺序反了，首屏请求拿不到模块环境地址与 `apiPrefix`，`{{ variables.x }}` 也是 undefined。

**`FreeRender` 的关键机制**：

| 机制         | 事实                                                                                                                                                         |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 依赖收集     | `watchEffect`：`collectApiIds` → `ensureLoaded`；`collectDictTypes` → `dictStore.ensureLoaded`（按需拉字典）                                                 |
| 组件注册表   | `createRegistryResolver(componentRegistry, configRegistry)`；每个 type 缓存一个 `defineAsyncComponent({ delay: 200, loadingComponent, suspensible: false })` |
| 未注册类型   | 每个 type **只 warn 一次**并返回 `null`（一个未知组件不刷屏、不崩页）                                                                                        |
| 配置缓存     | 每个元素一个 `computed`（`createConfigCache`），结构变化时 prune 已删元素                                                                                    |
| 插槽         | `default` 取 `element.elements`；具名取 `element.slots.find(name)`；只渲染 `ComponentConfig.slots` 里声明且非 `virtual` 的                                   |
| 事件         | `buildEventHandlers(config.events, dataStore)`，以 `$event` 为载荷                                                                                           |
| 挂载         | `onVnodeMounted → markElementMounted(id)` / `onVnodeUnmounted → markElementUnmounted`（vnode 钩子对 Fragment / 异步组件也生效）→ 驱动**挂载型接口**          |
| 动效         | `config.effects.length && effectsEnabled !== false` → `vEffect` 指令                                                                                         |
| 元素级样式集 | `config.styleSetId` + 调用方注入的 `renderThemeScope` 包装器                                                                                                 |

**首帧细节**：异步组件 `delay: 200` + 40px `LoadingFallback`，首屏有 200ms 空窗；这是有意的（避免闪烁），但排查"页面先空一下"时要想到它。

### 5.2 `resolveConfig` 的计算顺序

```
cloneDeep(config) + buildExpressionContext(states)
1) 接口 / 字典注入
   api 引用：resolved = sourceField ? get(state.data, sourceField) : state.data
             props.data = transforms?.length ? applyTransforms(resolved, transforms, ctx) : resolved
             props.loading / props.error = state.loading / state.error
   否则 dict 引用：props.data = items.map(i => ({ label: i.label, value: i.code }))
2) 摘出 columnsScript / gridsScript（脚本里可能含 {{ }}，不能先求值）
3) resolveExpressions(props)          —— {{ apis.x.data.y }} / {{ vars.v }}
4) resolveBindingsDeep(props)         —— PropBinding：dict / var / api 三种
5) applyStructureScripts(config)      —— 结构脚本产出 props.columns / props.grids
```

**四个必须知道的修正**（与旧文档/注释不一致，以代码为准）：

1. **`applyTransforms` 只在"接口注入"这一步内执行**，结构脚本之后**没有** transforms。字段映射发生在数据入口，不发生在最终 props 上。
2. **表达式上下文只有 `apis / vars / sessionStorage / localStorage`**（规则上下文额外补 `env`）；**没有 `dicts`、没有表单值**。要读字典请走 PropBinding 的 `dict` 类型，表单值请先用事件写进变量。
3. 表达式求值失败**吞错并保留原值**（混合文本保留 `{{}}` 原文），同一表达式只 warn 一次（缓存 200 条后清空）。画布不能因为一个坏表达式整片崩。
4. 结构脚本用 `new Function` + `with`，**非沙箱**；返回值必须是数组，否则保留 base 并 warn。

### 5.3 请求管线（三层洋葱）

```
assembleRequest        组装 URL / 参数 / body / 环境 / 超时 / 头
      ↓
selectInterceptors     before: L1 模块 → L2 页面 → L3 接口
      ↓                after : L3 接口 → interceptorAfter → L2 页面 → L1 模块
pageApiClient.request  axios 实例（不注入 token）
      ↓
parseResult            按 definition.result 取 data 字段
      ↓
after 拦截器加工 → variableWrites 写变量 → 写入 ApiState
```

**装配细节**：

| 项       | 规则                                                                                                                                                                |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 模块归属 | `source.mode === 'reference' && source.moduleId` 优先，否则页面 `pageModuleId`                                                                                      |
| 环境解析 | `resolveModuleEnv(moduleEnvs[id], requestConfig.env)`，**不回退跨环境**（找不到就按当前值走，不偷偷用 prod）                                                        |
| URL      | 环境选 `testApi / preApi / prdApi`（兼容旧 `stgApi`），未命中回落 `url`；再做模块 `apiPrefix` 前缀映射（按 `/` 边界命中才替换）与 `/api` 去重                       |
| 参数     | `params` 起步 + 事件参数按 `argModes`（缺省 GET→query、其余→body）；`spreadArgs` 展开对象；显式 args 优先                                                           |
| 超时     | **`moduleEnv.timeout \|\| requestConfig.timeout`**；`ApiDefinition.timeout` 在管线里**不生效**（表单里有，别指望它）                                                |
| 头       | `{...moduleEnv.headers, ...definition.headers}`                                                                                                                     |
| 结果校验 | `parseResult` 自己**不校验成功码**；`pageApiClient` 按 `apiResult` 校验（缺 code 字段或 `code !== codeValue` → `ElMessage.error` + 抛错）；`silentError` 只抛不提示 |

**并发语义：只认最后一次**。`load` 每次新建 state 对象整体替换 `states[apiId]`，旧请求写的是已被换下的 reactive 对象；变量写入与探针记录另用 `isLatest()` 守卫。这是"快速切筛选不会出现旧数据覆盖新数据"的原因。

**自动加载队列**（`data/autoLoadQueue.ts`）：

| 机制     | 行为                                                                           |
| -------- | ------------------------------------------------------------------------------ |
| 调度     | 同 tick 只排一次，`nextTick` 后 drain（首屏不阻塞渲染）                        |
| 串行     | 按 `definitions` 顺序 await；running 期间只置 dirty，收尾补跑                  |
| 过滤     | 必须 `autoLoad`；非 force 时已有 state 跳过；有 `autoLoadElementId` 必须已挂载 |
| Gate     | 每个接口发前 `await waitAutoLoadGate()`（≤10s，失败/超时降级），前后各复查一次 |
| 挂载计数 | `Map<elementId,count>`，不进 store / 不进页面 JSON                             |
| Force    | `forceReplay()` 忽略"已加载/未挂载"，仍走 gate + 串行                          |

**请求客户端的错误形状**：`RequestClient.request` 失败时 `throw error.response.data`（**响应体 `{code,message,data}`，不是 AxiosError**）；只有 `pageApiClient` 用裸 `.instance` 才保留 AxiosError。写 catch 时别按 AxiosError 取 `response.status`。

### 5.4 表达式

| 能力       | 说明                                                                                                           |
| ---------- | -------------------------------------------------------------------------------------------------------------- |
| 语法白名单 | 字符串/数字/标识符/`=== !== == != <= >= && \|\| + - * / % < > !`/三元/括号/`[]`/`{}`/成员/调用；其它字符直接抛 |
| 原型链防护 | 禁止 `constructor / prototype / __proto__`（`obj['con'+'structor']` 同样命中）                                 |
| 短路       | 未选中分支"走语法但不执行"，不会因为 `a.b.c` 报"调用非函数"                                                    |
| 求值       | 整串匹配 → 保留原类型；混合文本 → `String(value)` 插值（null/undefined → 空串）；对象/数组深遍历               |
| 失败       | 吞错 + 保留原值 + warn once                                                                                    |

### 5.5 事件与动作

| 动作            | 参数                                      | 行为                                                           |
| --------------- | ----------------------------------------- | -------------------------------------------------------------- |
| `callApi`       | `apiId`、`args`、`argModes`、`spreadArgs` | 合并展开参数后 `dataStore.load`                                |
| `refresh`       | `apiId`                                   | `load` 的简写                                                  |
| `message`       | `type`（默认 success）、`content`         | `ElMessage[type]`；`silent` 上下文跳过                         |
| `resetVariable` | `paths[]` / `path`                        | 回默认值（先 defaults，缺失回落定义）                          |
| `setVariable`   | `path`、`value`                           | `parseVariableValue`（true/false/null/数字/JSON）后 `setValue` |

- 动作参数**先求值再执行**（`{{ }}` 可用）；未实现的动作类型 → warn + `skipped` + 继续；
- 抛错 → `failed` + message；`action.continueOnError !== true` → **中断后续动作**（默认中断）；
- 结果可通过 `onActionResult` 回传给监听方（`ok / failed / skipped`）。

**弹框 / 抽屉层**：

| 项           | 事实                                                                                                                                                             |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 可见性       | `Boolean(get(variableStore.values, overlay.visibleVar))`，无 `visibleVar` 恒不可见                                                                               |
| 打开方式     | 外层事件 `setVariable` 把可见变量置 true（弹层没有自己的打开 API）                                                                                               |
| 渲染         | **仅 visible 时渲染** `FreeRender` → 关着的弹层不触发内部 autoLoad、不参与首屏                                                                                   |
| 事件         | `onOpen {overlayId,kind}`；`onClose` 额外带 `reason(close｜cancel｜confirm)`；`onConfirm` await 后按 `closeOnConfirm !== false` 关闭；`onCancel` 关闭并标 cancel |
| 事件绑定时机 | setup 时构建一次（后续改配置不会热更新，需要重挂）                                                                                                               |
| 默认值       | `closeOnClickModal=false`、`closeOnPressEscape=true`、`destroyOnClose=false`、`showFooter=true`、确认/取消文案「确定」「取消」                                   |

### 5.6 变量与字典

**variableStore**：`definitions / values / defaults` 三份。`seedDefaults` 深拷贝定义侧默认值；`syncVariables` 只在 `values[name] === undefined` 时补默认值（**不覆盖用户已改的值**）；`setValue` 支持数组路径（lodash `set`）；`resetPaths` 去重并丢掉被祖先覆盖的后代路径；`snapshotValues / restoreValues` 供运行自检。

**dictStore**：

| 方法                | 行为                                                                                   |
| ------------------- | -------------------------------------------------------------------------------------- |
| `setItems`          | 本地 / 快照字典直接写                                                                  |
| `markLoading`       | **必须先占位**，否则 `ensureLoaded` 会拿列表第一条覆盖                                 |
| `seed`              | 本地/快照写条目；`items === undefined` 或 `source.mode === 'reference'` → 先占 loading |
| `resolveReferences` | 先 seed 再解析：按 `source.moduleId` 分组，无模块进 orphan 兜底                        |
| `ensureLoaded`      | 已有状态即返回；否则占位 + 单查                                                        |

⚠️ **`/dicts/list` 没有 `dictType` 过滤**：按 type 单查会拿到全局第一条错误字典。正确做法是按模块取一页（`pageSize:200`）再本地精确匹配；前端就是这么做的。

### 5.7 主题、样式集、动效

| 项                      | 事实                                                                                                                                                 |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| token 唯一来源          | `ui/src/Themes/tokenCatalog.ts`（brand/text/background/border/feedback/typography/spacing/radius/shadow/motion/effect/control，浅深成对）            |
| `ThemeProvider`         | `mode` / `styleSets` 可继承；**`styleSetIds` 父子拼接**；`baseTokens` 继承父级 **base**（不是合并结果，否则元素级样式集会漏用页面颜色）              |
| 样式集合并语义          | `base + composeStyleSetTokens`，后者是**替换**：只保留最后一条可用样式集的同名 token（不是叠加多份）                                                 |
| 作用域                  | `div[data-theme-scope][data-theme-mode][data-theme-version]`，`display:contents`，内联全部变量；根 `<html>` 同步一份供 teleport 弹层用               |
| 页面样式集三态          | `resolvePageStyleSetIds(page.styleSetIds, module.styleSetIds)`：`undefined` 跟随模块 / `[]` 不用 / 数组覆盖；再按亮暗 `pickStyleSetIdForMode` 选一条 |
| ECharts                 | 主题从 `getComputedStyle` 现算（主色排色板第一）；主题指纹变化 → dispose + 重新 init；`MutationObserver` 观察 `data-theme-mode/version/class/style`  |
| 动效                    | `config.effects` 顺序即叠加顺序；`effectsEnabled=false` 全局关（micro 由页面 `effectsEnabled` 控制）                                                 |
| `scopeCss / scopeStyle` | **运行时不消费**；唯一消费者是编辑器样式面板（`parseStyle(scopeCss)` 回填）。写了不会生效，别误会                                                    |

### 5.8 页面体检

| 页签                     | 数据来源                                  | 说明                                                                                                                                                                                                                 |
| ------------------------ | ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 概览 / 依赖与引用 / 检查 | `analyzePage(page, {styleSets})` 静态分析 | 只读 `elements / elementsMap / apis / variables / dicts`，不发请求不渲染；产出 scan / 引用 / 依赖 / 问题 / 指标                                                                                                      |
| 运行自检                 | `runtime/` + 编辑器编排层                 | 真实跑一遍 autoLoad 链路：`beginRuntimeSelfCheck(replayApiIds)` → `runtimeSelfCheckRevision++` 重挂画布 → 等稳定（含 1.5s 绑定宽限）→ 事件彩排 → `buildRuntimeSelfCheckReport` → 恢复 states / 变量 / 选中 / preview |

- 只覆盖 autoLoad 接口与挂载型接口；点击类 / 写值类请求不会触发。
- 结果是一次性快照，页面改动后需重跑。
- AI 诊断（`ai/diagnose`）复用同一份问题列表：`target: 'issues' | 'runtime'`，只读生成建议，无应用按钮。

---

## 6. 核心链路（端到端）

### 6.1 页面生成：`POST /api/ai/chat/stream`

系统最核心的链路，入口 `AiChatServiceImpl.stream()`（约 1,230 行），协议 **SSE**。

```
前端 POST /api/ai/chat/stream
   → 网关（JWT → X-User-Id）
   → free-ai
      ① 前置检查：配额 + 单用户流锁（Redis SET NX PX）
         锁 ai:lock:stream:{userId} —— 同一用户同时只允许一路流
         场景解析（SceneRegistry）→ prompt 模板与校验策略
         历史组装（HistoryBuilder）→ 多轮上下文
      ② 语义注入（按顺序叠加，每层都可能改变结果）
         ① 组件目录：54 个组件的 props/events/slots 摘要
         ② 参考页面：rq_page_index 检索相似页面当 few-shot
            ⚠️ exemplarHitCount 必须此刻记下（收尾时 context 已改）
         ③ 已采纳变体：只读 status=adopted，追加到 message 末尾
         ④ 字典/数据源/指标补全：从 plan 提取引用，**从库查实际定义**
         ⑤ 参考图：把最后一条 user 消息换成 image + text（imageIds 为空跳过）
         ⑥ 捕获跨线程状态：评测标记 / traceId（ThreadLocal 在收尾线程是空的）
      ③ 调上游模型（WebClient，流式读 + 边转 SSE 边累计，心跳保活）
      ④ 解析与修复（最多 N 轮）
         JSON 不合法 → 把错误回给模型重出（parseRepaired，受时间预算约束）
         归一化（顺序固定）：SchemaTree → Binding → PageStyle → ComponentStyle
         校验 + 结构修复循环：
           while (!truncated && rounds < maxRounds && needsRepair) {
             预算检查（超时即停）
             repair(...)      ← 只修「值得修」的问题
             safeValidate(...)
           }
           可修警告码 = { PROP_TYPE, UNKNOWN_PROP }
      ⑤ 收尾 finalize
         落 ai_messages（**不存 Schema 本体**，只存 schemaHash + 字节数）
         记 ai_gen_metrics（27 字段）
         范例回写（质量达标的进 rq_gen_exemplar）
         释放 Redis 流锁
         SSE done（含 result / validation / usage）
```

**为什么校验要循环而不是一次**：模型输出经常"差一点"（`propType` 拼错、用了未声明属性）。直接报错是最差体验，所以「校验 → 把错误回给模型 → 重出 → 再校验」，但**必须有时间预算**（`repair-budget-ratio`），否则一次修复吃掉整个请求超时。

**为什么归一化顺序固定**：`SchemaTreeNormalizer` 会重建 `elementsMap`，`BindingNormalizer` 依赖树结构找绑定，样式归一化依赖前两者稳定。换顺序会产生"绑定找不到组件"这类隐蔽 bug。

**五个场景**：

| 场景                      | 用途                            | 入口                      |
| ------------------------- | ------------------------------- | ------------------------- |
| `page_generate`           | 自然语言直接生成页面            | `/ai/chat/stream`         |
| `page_generate_from_plan` | 基于已确认的 plan 生成          | 同上                      |
| `page_modify`             | 修改已有页面（需 `basePageId`） | 同上                      |
| `page_plan`               | 只出计划不生成                  | `/ai/page/plan`           |
| `page_repair`             | 修复不合法 Schema               | `/ai/page/repair`（内部） |

**前端侧（`packages/ai/src/stream/chatStream.ts`）**：

| 项       | 事实                                                                                                                                                      |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 事件顺序 | `meta`（必须带 `conversationId`，否则解析阶段抛错）→ `reasoning \| delta`* → `ping`* → `done`（必须带 result）或 `error`；未知事件忽略，`[DONE]` 只作兜底 |
| 传输     | `fetch` + `ReadableStream`（POST + Bearer，EventSource 不支持）；**不能设 `Accept: text/event-stream`**（流开始前的错误要按 JSON 信封返回）               |
| 超时     | **只有空闲超时**（默认 60s，每次 `read()` 成功重置），没有总超时                                                                                          |
| 失败判定 | `!response.ok` → `preflight`；`code !== 0` → 同 stage；`retryable` 认 1200/5000；aborted / timeout 各自 stage                                             |
| 意外中断 | 未收到终止态 → 抛「AI 流意外中断，请重试」/「AI 仅返回结束标记…」                                                                                         |
| 并发     | 全局 **AI 并发上限 3**（`AI_MAX_CONCURRENT`），闸门挂在所有 AI 入口最外层；超限不发请求直接抛 429                                                         |

**输出上限（产品级硬限制）**：上游 `completionTokens` 封顶 12288；`finishReason: "length"` 时 `result.type` 降级为 `raw` + `truncated: true`，**禁止一键应用**。改整页时预算容易被 reasoning 吃掉 → 截断是模型侧限制，不是网络中断。

**关键错误码**：

| 码     | 含义                                     | 来源                |
| ------ | ---------------------------------------- | ------------------- |
| `1100` | 图片过期 / 不存在                        | free-ai             |
| `1002` | token 无效或过期                         | 网关                |
| `1003` | 权限快照缓存未命中                       | `RequirePermAspect` |
| `1004` | 无该权限码                               | `RequirePermAspect` |
| `1200` | 业务校验失败（如状态不允许）             | 各服务              |
| `1001` | 参数错误                                 | 各服务              |
| `5000` | 服务端未知异常（**兜底，不是正常返回**） | 全局                |

### 6.2 Agent：`POST /api/agent/stream`

Agent（`free-agent`，Python + LangGraph）是编辑器的页面生成 / 修改引擎，**"目标 → 规划 → 工具调用 → 生成 PageSchema → 应用到画布"**，落库与发布复用编辑器已有的保存 / 发布。

**前端传输（`packages/ai/src/agent/stream.ts`）**：

| 项       | 事实                                                                                                                                              |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| 事件     | `run.started → step.completed* → ping* → run.completed \| run.failed`；`ping` 每 15s 一帧用于续期空闲超时（显式吞掉，不当业务事件）               |
| 超时     | **只设空闲 240s，不设总超时**（实测整页生成 205–261s；网关已放宽到 600s）；再加"整轮 240s"会把成功的长任务掐成"连接中断"                          |
| 信封     | SSE 的 `data:` 行是平台信封 `{code,message,data}`；`resolveRunPayload` 最多剥三层、也兼容 Run 挂在 `run` 下                                       |
| 失败原因 | **内层带非零 code 用内层 message（真实原因），否则用外层**；搞反会把平台信封的"成功"当失败原因                                                    |
| runId    | 依次取 `data.runId / data.run_id / 外层 runId / run.id`（后端已显式带，`run.id` 只是兜底）                                                        |
| 请求体   | `{goal, pageId?, conversationId?, mode, pageSchema?, imageIds?}`，与 `/runs` 同构                                                                 |
| `mode`   | **严格枚举** `auto / create / modify`，传空串 → HTTP 422 + 1001；有页面上下文 `modify`，无上下文 `auto`（不是 `create`，否则纯查询会白跑 200 秒） |

**结果契约（`agent/result.ts`）**：

- 新版契约在 `result.agent = { kind, summary, artifacts }`；旧字段 `schema/plan/citations` 作为兼容并列保留并自动合并进 artifacts。
- `kind` 是稳定枚举：`page / search / components / metrics / plan / page_draft / page_modify / noop`；`summary` 字段按 kind 变（`pageName / blockCount / blockNames / topLevelElementCount / validated / errorCount / warningCount / diffCount / total / returned / fallback / confidence / sectionCount / citationCount …`）。
- **`topLevelElementCount` 是"顶层 elements 数量"**（生成的页面只有一个 `PageContainer`，实测 = 1），**绝不能当组件数**；组件总数用 `countSchemaElements`（递归含 slots）。原名 `elementCount` 已全量迁移，不做回退。
- 页面结构有三种形状：标准 `elements` 数组 / `{ root: { elements, elementsMap } }` / **单个根节点**。单根必须先摊平成 `[root]`，否则归一化会当空页面。
- **校验是三元态**：`validated === true/false` 才是通过/未通过；**校验关闭时 `validated / errorCount / warningCount / artifacts.validation` 整体缺省**——缺省 ≠ 未通过，也不能补 0。
- `warnings` 位置分 kind：`plan` 在 `summary.warnings`；`page_draft/page_modify` 在 `artifacts.validation.warnings`（summary 只有 `warningCount`），两处不会同时有。

**前端状态机（`apps/editor/src/ai/agent/useAgentRun.ts`）**：

| 阶段   | 行为                                                                                                                                                         |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 开始   | `streaming=true`、`phase='running'`；`mode = 有 pageId ? 'modify' : 'auto'`；`pageSchema` **只在会话首轮**带（后续轮次后端用上一轮结果，传旧快照会覆盖改动） |
| 事件   | `started` 记 runId；`step` 按 `index` 去重排序；`completed` 若 run 里有 steps/result 直接用，只有旧版片段才 `hydrateRun`；`failed` 是**正常终止**，不抛错    |
| 终态   | `succeeded / failed / cancelled`；生成器正常结束但 phase 仍 running → 判失败 +「Agent 未返回最终状态」                                                       |
| 断流   | 有 runId 先 `GET /agent/runs/{id}` 对账，命中终态以对账结果为准                                                                                              |
| 轮询   | 5s 一次，**上限 5 分钟**（流被中断时 Run 可能长期 running）；超时 / 404 停轮询给「刷新状态」，文案区分「本地执行 / 后台同步 / 已停止同步」                   |
| 取消   | `POST /runs/{id}/cancel` + abort；**409 = 任务已结束** → 静默 `refreshRun` 对账，绝不把成功显示成"已取消"                                                    |
| 并发   | 前端 3 个 AI 名额 + 后端 3 个（与 free-ai 共享）。后端 429 / code 1200 → 专用文案「当前有 3 个 AI 任务在跑…」，**不能落成"规划或生成失败"**                  |
| 多会话 | 每个 `conversationId` 一个实例（一个 `effectScope`），切会话**不 abort**；同会话内仍一次一轮，不同会话可并发                                                 |

**应用到画布（唯一写路径）**：

```
extractAgentSchema(result)
  → normalizePageData({elements, elementsMap, apis, variables, dicts, overlays, events})
  → 空结构 → 提示「草稿没有可渲染的组件，未应用」
  → ElMessageBox 二次确认（整页覆盖 + 写入哪些资产 + 应用≠落库）
  → editorStore.applyPageSchema({..., replaceApis: true})
  → markAgentApplied(runId)（埋点，有 pageId 才记）
```

- **只有 `status === 'succeeded'` 才给应用**；失败/取消即使残留 schema 也不覆盖画布。
- 应用按钮按 `run.steps` 区分：只做过 `get_page` / 检索的运行标「没有生成页面草稿」，按钮降级为「载入到画布」。
- **不能应用时不许静默隐藏**：识别不到结构要给具体原因（不是空一块）。
- **前端不调后端 Agent 的 `approve` / `publish`**：生成 → 应用到画布 → 顶栏保存 / 发布。两个接口仍在契约里，但同一次修改会有两条写入路径，页面名与版本指针会被两边各写一次。
- `run.approvalRequired / savedPageId / published` 只随 Run 记录，不驱动任何操作。
- 应用前若画布有未保存修改（`isPageDirty`，基线在 bootstrap / 保存后刷新），"基于当前页"任务开始时会先提示一次。

**会话（多轮）**：

| 项           | 事实                                                                                                                                       |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| 创建         | `POST /agent/conversations {title?, pageId?}`；标题取 goal 前 40 字；建不出来降级成单轮运行（key 为空串）                                  |
| 列表 / 详情  | `/conversations/list`（分页 + 分组 + 归档）；`GET /conversations/{id}` 返回 `{conversation, messages, last_run_status}`，**不带 Run 结果** |
| 拿最新结果   | 用 `conversation.lastRunId` 再 `GET /runs/{id}`                                                                                            |
| 历史轮次摘要 | `messages[]` 有 `run_id / kind / summary / run_status`，可先渲染一句结论；升级前的消息没有这些字段，回退只显示 content                     |
| 自动补结果   | 打开会话时从新到旧挑最近 8 轮（跳过正在实时渲染的那轮）**串行** `GET /runs/{id}` 填 `turnRuns`；失败/过期的留「查看这一轮结果」按钮        |
| 分页         | `PAGE_SIZE=20`；归档视图最多 5 页（每页 100）凑齐归档项                                                                                    |
| 分组         | `/agent/conversation-groups/*`（前缀不是 `/conversations/groups`）；删分组不级联，前端按 `movedConversationIds` 清本地 groupId             |

**图片（AI 看图）**：最多 4 张、单张 4MB、PNG/JPEG；上传后 `imageIds` 随 stream 发送，**7 天过期**，不进 PageSchema。预览必须走 `fetchAuthenticatedBlob`（`<img src>` 带不上 Authorization，未认证时返回 HTTP 200 + `{code:1002}`，表现为破图），按 `blob.type` 判是不是图片，用完 `revokeBlobUrl`。

### 6.3 知识入库

```
来源：manual 粘贴 / upload 文件（含 OCR）/ confluence 页面 / yuque 语雀
  ↓ ① 定位：按 (source_type, source_ref) 查已有文档，存在→新版本，不存在→新文档
  ↓ ② 解析（Parser SPI 按格式选）：md/html→commonmark、pdf→文本层（无则 OCR）、docx→POI、图片→OCR(pp-ocrv4)
  ↓ ③ 版本化：content_hash = sha256(rawText + parserVersion + chunkerVersion)
       内容没变 → 不产生新版本（幂等）；原件存 GridFS 供原页预览与 OCR 缓存
  ↓ ④ 切块：按标题层级切，标 chunk_type（requirement/metric_def/acceptance/table/narrative）
       保留 heading_path 与 page_start/page_end（OCR 文档有页码）
  ↓ ⑤ 嵌入（可选）：none → pending → embedded / failed；Qdrant 未启用时保持 none，检索走 MySQL 全文索引
  ↓ ⑥ 派生（异步任务）：指标识别 → rq_metric_suggestion；页面索引 → rq_page_index + rq_page_logic；组件能力物化
```

**四个关键设计**：`content_hash` 含解析器/切块器版本（换策略必须产生新版本，否则旧切块被误认为有效）；原件存 GridFS（原页预览 + 重新解析）；空正文返回 200 记 `skipped` 而非 `failed`（语雀纯画板文档就是这个形状，判 failed 会让 `archiveMissing` 永久阻断）；切块保留 `heading_path`（命中后能说"在第几节"）。

**前端侧**：

| 能力               | 事实                                                                                                                                                                                                       |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| OCR 入库（链路 A） | 图片/扫描件 → 文字进知识库。上传弹框的 `ocr`（auto/force/off）与 `async` 是两个 multipart part；`ocrPending=true` 时**弹框不关闭**，按 3s 轮询 `tasks/detail`（上限 5 分钟），成功再刷新文档               |
| OCR 可用性         | `/documents/ocr/status`：`unavailable = !enabled \|\| !configured \|\| !reachable`；1203 置灰、1204 可重试；`pageMarkers=false` 时不显示页码                                                               |
| AI 看图（链路 B）  | `/ai/images/*` + Agent `imageIds`，给模型看、不进 Schema、7 天过期，最多 4 张                                                                                                                              |
| 语雀同步           | **必须自动续扫**：`truncated=true` 时用 `nextStart` 继续，**绝不能自己算 `start+limit`**（跳过的篇目不计入偏移）；`scanned` 是单批处理数，进度跨批累加（`mergeYuqueBatch`）                                |
| 语雀结果语义       | `code=0` ≠ 全部成功：`failed>0` 才挂错误态；`skipped`（数据表/电子表格/白板）是能力边界**不能染红**；`archived>0` 才提归档，且**分批续扫永远不归档**（服务端条件 `start===0 && !truncated && failed===0`） |
| Confluence         | 单页导入 / 空间同步（同步接口单次请求，limit 1–200，`start` 由 UI 再次提交续扫，**没有**语雀那种 while 循环）                                                                                              |
| 两个入口独立       | Confluence 与语雀各自探测 `/status`、各自判可用（token vs cookie 配置完全不同），合成一个开关会让一方故障连带锁死另一方                                                                                    |
| 语雀来源列         | 只展示 `语雀 · namespace`，**不做跳转**（`source_ref` 存 docId，拼原文 URL 需要 slug，后端还没落 `source_slug`）                                                                                           |

### 6.4 生成质量闭环

```
页面「跑评测」                           runner（独立 Node 进程，任意机器）
POST /api/ai/eval/runs/start              │
  {mode: struct|full|ab, caseIds?,        │ 每 1 分钟轮询
   repeat?, variantId?}                   │ POST /api/ai/eval/runs/claim
      ↓                                   │      ↓
ai_eval_run_tasks（queued）               │ 领到任务（租约 8 分钟）
  互斥检查（已有活动任务则拒；            │      ↓
  同参数 10 分钟内复用已有任务）           │ 逐条生成（带 X-Eval-Run-Id）
      ↓                                   │ 逐条上报 done + currentCase
等 runner 领取 ───────────────────────→  │ 归一化 + 校验 + 能力断言
                                          │ publish 到 /eval/drift/publish
                                          │ 上报终态
                                          ↓
                        ai_eval_runs（payloadJson 整份报告）
                        ai_eval_baselines（按 caseCount 合并的结构基线）
```

**四个必须对的数字**（错一个页面就明显不对）：

| 字段                | 正确值                     | 错了会怎样                                      |
| ------------------- | -------------------------- | ----------------------------------------------- |
| `total`             | 用例数 × repeat，A/B 再 ×2 | 进度永远走不到 100%                             |
| `done`              | **逐条**上报               | 10 分钟里进度恒为 0，像卡死                     |
| `leaseUntil`        | now + 8 分钟               | G11 单条 182 秒，2 分钟会被别的 runner 接管重跑 |
| `caseCount`（基线） | 合并后的全量条数           | 跑 2 条子集会把全量基线毁成 2 条                |

**评测流量隔离**：生成请求带 `X-Eval-Run-Id` → `EvalContext` → `AiGenMetric.source=eval`，聚合默认排除（实测跑一轮前后 `sampleCount` 都是 286）。

**质量归因（6 个互斥桶，一个用例只落一个）**：

| 桶            | 判定依据               | 优先级    |
| ------------- | ---------------------- | --------- |
| `resource`    | 数据源/字典/接口取不到 | 1（最高） |
| `contract`    | 组件契约与描述符不符   | 2         |
| `structure`   | Schema 结构非法        | 3         |
| `requirement` | 需求本身矛盾/缺失      | 4         |
| `timeout`     | 超时                   | 5         |
| `random`      | 模型随机性             | 6         |

优先级的意义：资源取不到时结构必然也不对，但**根因是资源**——报成结构问题会让所有人去改提示词。

**闭环三件套**：

1. **建议队列**：`ai_quality_suggestions` 带 `targetDimension` + `baselineValue`，实施后 7 天自动对比（差值 ≥2pt 才算有效）。没有 `baselineValue` 就没有闭环——只能提建议，无法验证建议。
2. **范例池**：高质量 Schema 回流 `rq_gen_exemplar`，下次按特征检索塞进 prompt；`quality + lastHitAt` 共同决定淘汰（只看质量会让范例池固化）。
3. **变体 A/B**：见 §3.4 ④。

**前端侧（`apps/admin/src/views/ai-quality`）**：

| 页签 / 面板   | 数据                                 | 关键约束                                                                                                                                                      |
| ------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 总览          | `GET /ai/quality/overview?days=`     | 采用率 `reported===0` → 「未采集」，**不能显示 0%**                                                                                                           |
| 质量          | `/ai/eval/growth/summary` + `/trend` | 明确「只看页面类场景（scene=page_）」；生成条件指纹一并展示                                                                                                   |
| 评测 · 漂移   | `/ai/eval/drift/*`、`/alert/config`  | 基线漂移 + 可用率回归                                                                                                                                         |
| 评测 · 用例集 | `/ai/eval/cases/*`                   | 用例集版本化，激活后 `caseSetVersion` 落进 run                                                                                                                |
| 跑评测        | `/runs/estimate` → `/runs/start`     | 先预估生成次数/分钟/tokens（±50%）再确认；`reused=true` = 已有同参数任务在跑，**不是错误**；`queued && runnerOnline=false` → 提示「评测需要常驻 runner 进程」 |
| 建议队列      | `/ai/quality/suggestions*`           | 只取 pending；采纳提示"7 天后回看"；`verdict` 五态                                                                                                            |
| 组件知识      | `/knowledge/components/knowledge/*`  | `reconcile` 会改系统行为，需二次确认                                                                                                                          |
| 范例池        | `/knowledge/exemplars/*`             |                                                                                                                                                               |
| 变体          | `/ai/eval/variant/*`                 | A/B 至少 5 条；`estimate` **不支持 `mode=ab`**（前端自算 `count × 2` 次生成）                                                                                 |

⚠️ **规则试跑**：`POST /ai/eval/capability-rules/dry-run` 已在 api 层实现（零 token、秒级、拿历史 schema 重判），但 **`apps/admin/src/views` 下没有任何引用——UI 入口未接**。这是后端 10.5「前端未接入」清单里仍然成立的一项。

### 6.5 保存 / 发布 / 部署 / 预览

```
① 编辑（草稿）
   工作副本 = Mongo page_schemas；保存只覆盖它
   POST /pages/update {id, schema}

② 发布（产生版本）
   POST /pages/publish {id, env}
   版本 +1 + 快照；目标环境指针指向新版本（其它环境不动）
   返回只保证 data.page.version

③ 部署既有版本（可选）
   POST /pages/deploy {id, version, env}   不产生新版本、不改工作副本

④ 回滚
   POST /pages/rollback {id, version}      指针改回旧版本

⑤ 预览 / 渲染
   GET /pages/published?id=&env=
   env=dev → 工作副本；test/pre/prod → 环境指针 → 快照
```

**预览鉴权**：编辑器 / 管理端打开渲染器走票据（`requestTicket('renderer')` + `window.open`）；渲染器按 `env` 选客户端——缺省或 `prod` 用匿名客户端，`dev/test/pre` 用**只注入 token 不换牌**的客户端（这类接口把无/无效令牌按匿名处理，换牌永远不会命中）。

**可预览环境**只能由版本记录反推（`versions[].envs`），`dev` 恒可选；**不能拿最新版本代替某个环境的版本**。

### 6.6 一次"从拖拽到上线"的全链路（把前面串起来）

```text
[设计时] 拖拽 / 配置
  ElementStore 拖入 → editorStore.addChildElements（写 elements 树 + elementsMap + scopeStyle 对齐）
  RightPanel 改属性/样式/数据/事件 → editElementProps / editElementStyle / editElementApi / applyElementEventActions
  每次写操作前 _captureHistory（含页面级资产）

[保存] 顶栏保存
  buildPageSnapshot（主页面 + overlays + styleSetIds=null 语义）
  → POST /pages/update
  → 成功：采用率埋点 → 刷新脏基线 → toast

[发布] 发布弹窗选环境
  POST /pages/publish {id, env} → 版本 +1 + 指针
  → 重拉 versions（解锁预览）

[运行时] 打开渲染器
  ticket → /auth/exchange → token
  GET /pages/published（按 env 选匿名/带 token）
  → publishedPageSnapshot 归一（补 config、合并字典/变量/引用接口）
  → RendererRoot：module → config → variables → apis（autoLoad 排队）→ dicts
  → FreeRender 遍历树：resolveConfig（注入 → 表达式 → 绑定 → 结构脚本）→ 异步组件渲染
  → 挂载型接口在元素挂载时加载 → 事件动作把结果写进变量 / 重新取数
```

---

## 7. 接口总览（前端调用点 ↔ 后端端点）

### 7.1 约定

- baseURL 都是 `/api`（dev 由 Vite proxy 转发到网关，prod 由 nginx 转发）；只有外部系统客户端可显式覆盖。
- 除登录外都要 `Authorization: Bearer <jwt>`；信封 `{code, message, data}`，`code=0` 成功。
- 列表类多为 POST + 查询体；id 一律 string；分页 `page/pageSize` → `{list,total}`。

### 7.2 认证与系统

| 域   | 前端函数                                                                                        | 方法              | 路径                                                |
| ---- | ----------------------------------------------------------------------------------------------- | ----------------- | --------------------------------------------------- |
| 认证 | `loginApi` / `currentUserApi` / `logoutApi`                                                     | POST / GET / POST | `/auth/login`、`/auth/user`、`/auth/logout`         |
|      | `requestTicketApi` / `exchangeTicketApi`                                                        | POST              | `/auth/ticket`、`/auth/exchange`（5s 超时）         |
| 用户 | `getUserListApi` / `createUserApi` / `updateUserApi` / `deleteUserApi` / `resetUserPasswordApi` | POST              | `/users/{list,create,update,delete,reset-password}` |
| 角色 | `getRoleListApi` / `createRoleApi` / `updateRoleApi` / `deleteRoleApi`                          | POST              | `/roles/*`                                          |
| 菜单 | `getMenuListApi` / `createMenuApi` / `updateMenuApi` / `deleteMenuApi`                          | POST              | `/menus/*`                                          |
| 日志 | `getLogListApi`                                                                                 | POST              | `/logs/list`                                        |
| 设置 | `getSettingsApi` / `saveSettingsApi`                                                            | GET / POST        | `/system`（开关 integer ↔ boolean）                 |
| 看板 | `getDashboardStatsApi` / `getVisitTrendApi` / `trackVisitApi`                                   | GET / GET / POST  | `/dashboard/{stats,trend,visit}`                    |

### 7.3 页面与版本

| 域   | 前端函数                                                                           | 方法     | 路径                                          | 端                |
| ---- | ---------------------------------------------------------------------------------- | -------- | --------------------------------------------- | ----------------- |
| 页面 | `getPageListApi`                                                                   | POST     | `/pages/list`                                 | admin             |
|      | `createPageApi`                                                                    | POST     | `/pages/create`                               | admin             |
|      | `getPageApi`                                                                       | GET      | `/pages/detail`                               | editor / admin    |
|      | `savePageSchemaApi`                                                                | POST     | `/pages/update`（`{id, schema}`）             | editor / admin    |
|      | `setPageModuleApi`                                                                 | POST     | `/pages/module`（只改归属）                   | admin             |
|      | `publishPageApi`                                                                   | POST     | `/pages/publish`（`{id, env}`）               | editor / admin    |
|      | `offlinePageApi`                                                                   | POST     | `/pages/offline`（不传 env = 全部环境）       | admin             |
|      | `deployPageVersionApi`                                                             | POST     | `/pages/deploy`（不产生新版本）               | admin             |
|      | `rollbackPageApi`                                                                  | POST     | `/pages/rollback`                             | admin             |
|      | `copyPageApi` / `softDeletePageApi` / `hardDeletePageApi` / `restorePageApi`       | POST     | `/pages/{copy,delete,delete(force),restore}`  | admin             |
|      | `getPageVersionsApi`                                                               | POST     | `/pages/versions`（裸数组）                   | editor / admin    |
|      | `saveAsTemplateApi`                                                                | POST     | `/pages/template`                             | admin             |
|      | `getPageAclMineApi` / `getPageAclListApi` / `grantPageAclApi` / `revokePageAclApi` | GET/POST | `/pages/acl/{mine,list,grant,revoke}`         | admin             |
|      | `getPageBootstrapApi`                                                              | GET      | `/pages/bootstrap`（一次取 5 类数据）         | editor            |
|      | `getPublishedPageApi`                                                              | GET      | `/pages/published`（`env` 决定匿名/带 token） | renderer / micro  |
|      | `getDemoPageApi`                                                                   | GET      | `/demo`                                       | editor / renderer |

### 7.4 资产 / 组件 / 模块 / 模板

| 域       | 方法       | 路径                                                                                          | 备注                                                                                                        |
| -------- | ---------- | --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| 模块     | POST / GET | `/modules/list`（**全量裸数组**）、`/modules/detail`、`/modules/{create,update,delete}`       | 编辑器只读 list；渲染器用 detail（envs/L1/样式集）                                                          |
| 组件     | POST / GET | `/components/{list,create,update,delete,import}`、`/components/detail`、`/components/catalog` | 启停也走 update（`code` 原样回传）                                                                          |
| 组件配置 | —          | `/component-configs/*` **已整体下线**                                                         | 编辑器面板配置只走 `/pages/bootstrap` 返回的 `componentConfigs`（`setConfigs` 归一 id/disabled/childTypes） |
| 字典     | POST / GET | `/dicts/{list,create,update,delete}`、`/dicts/detail`                                         | `pageSize:200`，无 dictType 过滤                                                                            |
| 变量     | POST / GET | `/variables/{list,create,update,delete}`、`/variables/detail`                                 | 模块变量注册中心                                                                                            |
| 数据源   | POST / GET | `/dataSources/{list,create,update,delete}`、`/dataSources/detail`                             | 编辑器按 `moduleIds` 取                                                                                     |
| 样式集   | POST       | `/styleSets/{list,create,update,delete,detail}`                                               | list 裸数组；渲染器拉全量再按 id 过滤                                                                       |
| 模板     | POST / GET | `/templates/{list,create,update,delete,create-page}`、`/templates/detail`                     | 从模板建页 = 复制 schema                                                                                    |

### 7.5 知识库

| 域         | 方法       | 路径                                                                                                                                          |
| ---------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| 文档       | POST/GET   | `/knowledge/documents/{list,upload,detail,update,delete,reindex,content,versions,chunks}`                                                     |
| 文档 ACL   | POST       | `/knowledge/documents/acl/{list,grant,revoke}`                                                                                                |
| OCR        | GET        | `/knowledge/documents/ocr/status`                                                                                                             |
| Confluence | GET / POST | `/knowledge/documents/confluence/{status,import,sync}`（sync 900s）                                                                           |
| 语雀       | GET / POST | `/knowledge/documents/yuque/{status,import,sync}`（sync 900s）                                                                                |
| 检索       | POST       | `/knowledge/search`（keyword / hybrid）                                                                                                       |
| 指标       | POST/GET   | `/knowledge/metrics/{list,create,update,delete,detail}`；`/metrics/suggestions/{list,create,ignore,rebuild,batch-create,delete,batch-delete}` |
| 关联       | POST       | `/knowledge/links/{list,delete,page,metric,data-source}`                                                                                      |
| 页面索引   | POST/GET   | `/knowledge/page-index/{list,detail,rebuild}`                                                                                                 |
| 组件能力   | POST/GET   | `/knowledge/components/{list,detail,sync}`；`/knowledge/components/knowledge/{stats,conflicts,reconcile}`；`/observations/{ingest,stats}`     |
| 范例池     | GET/POST   | `/knowledge/exemplars/{stats,search,set-enabled}`                                                                                             |
| 任务       | GET/POST   | `/knowledge/tasks/{stats,list,detail,retry,enqueue,cancel,cleanup}`；旧表 `/knowledge/jobs/{list,detail}`                                     |
| 向量       | GET/POST   | `/knowledge/embedding/{status,probe,rebuild}`                                                                                                 |

### 7.6 AI / 评测 / 质量

| 域                 | 方法     | 路径                                                                                                                                        |
| ------------------ | -------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| 生成               | POST     | `/ai/chat/stream`（SSE，核心）                                                                                                              |
| 能力探测           | GET      | `/ai/config`（enabled / 模型名）                                                                                                            |
| 计划               | POST     | `/ai/page/plan`、`/page/plan/confirm`、`/page/plan/reject`（编辑器已不用，保留）                                                            |
| 非流式             | POST     | `/ai/page/generate`                                                                                                                         |
| 图片               | POST/GET | `/ai/images/{upload,detail,raw}`                                                                                                            |
| 会话（旧 free-ai） | POST/GET | `/ai/conversations/{list,detail,rename,delete}`                                                                                             |
| 质量               | GET/POST | `/ai/quality/overview`、`/ai/quality/adoption`、`/ai/quality/suggestions{,/stats,/generate,/decide}`                                        |
| 成长               | GET      | `/ai/eval/growth/{summary,trend}`                                                                                                           |
| 评测任务           | GET/POST | `/ai/eval/runs/{estimate,start,list}`、`/runs/{id}`、`/runs/{id}/cancel`、`/runs/claim`、`/runs/{id}/report`                                |
| 评测结果           | GET/POST | `/ai/eval/drift/{publish,latest,detail,runs,trend,status}`、`/ai/eval/regression/{latest,cases}`、`/ai/eval/baseline/*`、`/ai/eval/alert/*` |
| 用例集             | GET/POST | `/ai/eval/cases/{active,list,detail,save,import,activate,delete}`                                                                           |
| 判据 L2            | GET/POST | `/ai/eval/policy/{active,list,save,activate}`                                                                                               |
| 规则 L3            | GET/POST | `/ai/eval/capability-rules/{active,list,detail,verbs,save,activate,dry-run}`                                                                |
| 变体               | GET/POST | `/ai/eval/variant/{list,detail,stats,propose,decide,ab-result}`                                                                             |

### 7.7 Agent

| 方法 | 路径                                                             | 说明                                                                 |
| ---- | ---------------------------------------------------------------- | -------------------------------------------------------------------- |
| POST | `/agent/stream`                                                  | SSE 运行 `{goal,pageId?,conversationId?,mode,pageSchema?,imageIds?}` |
| GET  | `/agent/runs/{id}`                                               | Run 详情（steps / result.artifacts），404 = 过期或越权               |
| POST | `/agent/runs/{id}/cancel`                                        | 取消，409 = 已结束                                                   |
| POST | `/agent/conversations`                                           | 新建 `{title?, pageId?}`                                             |
| POST | `/agent/conversations/list`                                      | 列表（分页 + 分组 + `includeArchived`）                              |
| GET  | `/agent/conversations/{id}`                                      | 详情 `{conversation, messages, last_run_status}`                     |
| POST | `/agent/conversations/{rename,archive,delete,move}`              | 整理                                                                 |
| POST | `/agent/conversation-groups/{list,create,update,reorder,delete}` | 分组 CRUD                                                            |

### 7.8 前端未接 / 已废弃

| 接口 / 能力                                          | 后端状态        | 前端状态                         |
| ---------------------------------------------------- | --------------- | -------------------------------- |
| `POST /ai/eval/capability-rules/dry-run`（规则试跑） | ✅ 已实现       | ❌ api 层有，**UI 无入口**       |
| `POST /ai/eval/runs/start {mode:'ab'}`               | ✅ 已实现并实测 | ✅ 已接（`VariantAbPanel`）      |
| `eval_task.currentCase` / `hint`                     | ✅ 已返回       | 部分使用（提示文案），未完整展示 |
| `variant.abRunning`                                  | ✅ 已返回       | ❌ 未使用                        |
| `/ai/eval/regression/latest`（可用率回归）           | ✅ 可用         | ❌ 未接入                        |
| `/ai/page/plan*`（先规划后生成）                     | ✅ 保留         | ❌ 编辑器已移除，改走 Agent      |
| `agents/{id}/approve`、`publish`                     | ✅ 在契约里     | ❌ 刻意不调（避免双写路径）      |

---

## 8. 认证、权限与安全（前端实现视角）

### 8.1 三端启动与登录态

| 应用     | 启动方式                                              | 关键点                                                                                                                          |
| -------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| admin    | 账号密码登录页                                        | `login` 不返回权限，随即 `GET /auth/user` 取 `permissions + actionPermissions`；取权限失败 → `logout()`（避免空权限重建空菜单） |
| editor   | `?pageId=` / `?templateId=` / `?compositeId=`，或票据 | `main.ts` 首行 `bootTicket`（早于 vue-router，撕掉 `#ticket=`）→ `bootstrapFromTicket`（mount 前 await，永不抛错）              |
| renderer | 路由 `?pageId=&env=`                                  | 同 editor；`env` 决定匿名 / 带 token                                                                                            |

**token 续期**（`authRefresh.ts`）：

| 机制       | 事实                                                                          |
| ---------- | ----------------------------------------------------------------------------- |
| 触发       | `code=1002`（业务层）与 HTTP 401 双分支都接管                                 |
| 单飞       | 并发请求只发一次 `POST /auth/refresh`（重复换牌会被判令牌复用）               |
| 重放       | 换牌成功后用**无拦截器实例**重放原请求（否则"换牌成功反而弹内部服务器错误"）  |
| 顺序       | 换牌拦截器**必须早于解包**，否则 `.code` 已丢                                 |
| 何时登出   | 只有 4xx（除 429）才算凭据作废；断网 / 5xx **不登出**                         |
| 排除名单   | `/auth/login`、`/auth/logout`、`/auth/exchange`、`/auth/refresh`              |
| 跨标签同步 | `auth:refreshed` / `auth:expired` 事件 + `BroadcastChannel('free-code:auth')` |

### 8.2 权限的两套语义

| 层     | 数据                                          | 判定                                                              | 使用                                      |
| ------ | --------------------------------------------- | ----------------------------------------------------------------- | ----------------------------------------- |
| 菜单级 | `permissions`                                 | `hasPermission`：支持 `*`、点分前缀（`pages` 覆盖 `pages.trash`） | 路由 `meta.menuCode`、菜单渲染、`v-perms` |
| 按钮级 | `actionPermissions`（`sys_menu.type=button`） | `hasActionPermission`：精确匹配                                   | 按钮 / 操作项、`v-auth`、`<Auth>`         |

**页面编辑还要叠加页面 ACL**：`canEdit = 有 page:update 权限 && ACL 允许`；ACL 的 `mine` 四字段缺失一律按 false（保守）。

**菜单渲染**：路由常量表 → 权限过滤 → `/menus/list` 记录覆盖名称/图标/排序/可见性；`type=button` 不进菜单；子项全隐藏时目录也隐藏。

### 8.3 安全边界（前后端共同遵守）

| #   | 边界                                           | 原因                                                                              |
| --- | ---------------------------------------------- | --------------------------------------------------------------------------------- |
| 1   | 业务服务不得发布宿主机端口                     | 发布即等于开放 `X-User-Id` 伪造入口                                               |
| 2   | `X-User-Id` 只能由网关注入，业务服务无条件信任 | 所以绝对不能直连业务服务                                                          |
| 3   | `.env` / `docker-compose.override.yml` 不入库  | 含 API Key / 内部 token / 端口映射                                                |
| 4   | `ai_*` 集合与 `sys_log` 可能含用户原文         | 指标表刻意只存哈希与计数，不存 prompt 原文                                        |
| 5   | 图片 7 天过期                                  | 用户上传的截图含敏感信息，不能永久保留                                            |
| 6   | 二进制接口必须带 Authorization                 | 网关只认头，`<img src>` 带不上；未认证返回 HTTP 200 + `{code:1002}`，只表现为破图 |

### 8.4 已知缺口

- `@RequirePerm` 只覆盖约 30 个接口，页面/数据源/字典/指标/检索等大量接口只靠登录态。
- 页面 ACL 表 0 行（功能已实现、未启用）。
- free-page **无** Redisson / `tryLock` / 乐观锁插件（`OptimisticLockerInnerInterceptor` 未注册）→ 页面保存的并发覆盖没有保护；渲染缓存 / 网关限流均未实现。
- 并发控制真正的结论：绝大多数"并发问题"不该用分布式锁解（该用单命令原子化 / 唯一索引 / 乐观锁），真正需要分布式锁的只有 2 项，都在 free-page。

---

## 9. 质量门禁与测试

### 9.1 前端

| 门禁       | 命令                                                                               | 现状                                                                                                      |
| ---------- | ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| 类型       | `pnpm typecheck`（各包 `vue-tsc --noEmit`）+ `pnpm typecheck:tests`                | 全绿为基线；单包 `pnpm --filter <包名> typecheck`                                                         |
| 单测       | `pnpm test`（vitest，90 个文件在 `tests/`）                                        | 覆盖 utils / store 纯函数 / renderer 归一 / components resolveConfig / admin 知识库与评测归一 / ai drafts |
| 静态       | `pnpm lint`（ESLint flat，0 error）+ `prettier --check`                            | pre-commit 走 lint-staged                                                                                 |
| 生产验证   | `npx vite build` + `npx vite preview`                                              | editor / renderer / renderer-micro 都要确认首屏无 `echarts / vxe / monaco`                                |
| 首屏预算   | `pnpm analyze:first-load editor --route editor- --budget-js 1000 --budget-css 330` | renderer 用 `--route demo- --budget-js 600 --budget-css 80`                                               |
| 接口一致性 | `.claude/skills/api-spec-sync`（以网关 `/v3/api-docs` 为唯一事实来源）             | 审计"谁在调不存在的接口 / 哪个规格没人用"                                                                 |

**测试布局**：`tests/{admin,ai,components,renderer,store,types,ui,utils}/`，纯计算模块单独成文件（如 `yuqueSyncProgress`、`ocrTask`、`aiImageLimits` 不 import `@/api`，否则会把整条 editor 依赖拖进 `typecheck:tests`）。

### 9.2 后端

| 项                | 现状                                                                                              |
| ----------------- | ------------------------------------------------------------------------------------------------- |
| 测试数            | Java 652 + Python 106 = 758 全通过                                                                |
| 命令              | `mvn -o test`（**不要用 clean**：free-ai 运行时 jar 被占用会失败）；`mvn -o -pl free-ai -am test` |
| 改 free-common 后 | 只跑 `-pl free-ai test` 会因本地仓库 jar 过期报"找不到符号"→ 加 `-am` 或先 install                |
| 风格              | `scripts/check-java-style.mjs`（行尾空格、`) {` 同行）                                            |

### 9.3 代码约定（评审会问）

- **注释只允许三类**：不变量/顺序、平台/框架陷阱、后端怪癖；每条 ≤2 行。禁止复述代码、逐字段注释、装饰横幅、历史叙述。
- 标识符写完整名字（不写 `a / s / L / p`）。
- 前端业务代码用 `.tsx`（不用 SFC）；admin 的外壳仍是 `.vue`。
- 提交用 conventional commits（`feat:` / `fix:`）。

---

## 10. 坑、限制与待办

### 10.1 前后端协作的六条契约（写错就出 bug）

| #   | 约定                               | 表现                                                                                                                   |
| --- | ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| 1   | **schema 字段「缺省 = 保留旧值」** | 不发的键后端不覆盖。`styleSetIds` 必须发 `null` 才能"切回跟随模块"；`overlays` 无层时也必须发 `[]`，否则删掉的层会复活 |
| 2   | **成败只看 `code`**                | 业务失败也是 HTTP 200；SSE 的 `data:` 也是同一信封                                                                     |
| 3   | **id 是 string**                   | 雪花 ID 超 2^53，`Number(id)` 会静默改值；ACL 规格写 integer、线上是 string，需 String 统一                            |
| 4   | **列表多数是 POST + 查询体**       | 不是 GET query；`total` 可能是字符串                                                                                   |
| 5   | **环境枚举有三套**                 | 模块 `EnvKey`（dev/test/pre/**prd**）、页面 `PageEnv`（test/pre/prod）、预览 `PreviewEnv`（+dev）；混用会打错环境      |
| 6   | **发布 ≠ 部署**                    | `publish` 带 env 时同时挪指针；`deploy` 只挪指针不产版本                                                               |

### 10.2 前端高频坑

| #   | 坑                                                    | 现象                                              | 规避                                                                                  |
| --- | ----------------------------------------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------- |
| 1   | 只读 `scopeStyle`                                     | 面板里内外边距为空；第一次写回把 `style` 整份覆盖 | 取值走 `resolvePanelStyle()`（style + scopeStyle 合并）；新建/应用时同步两份          |
| 2   | 手写 `<ElPagination currentPage>`                     | 整块渲染成 `<!---->`，列表只有第一页且无翻页条    | 统一用 `@free-code/ui` 的 `Pagination`（EP 2.14 只认 `onUpdate:currentPage`）         |
| 3   | Tailwind utilities 被未分层 CSS 压过                  | 给 EP 组件设的宽度/间距不生效                     | 用 important 后缀（`mb-2!`、`w-19.5!`）或换外壳元素；EP 内部节点放 skin 文件          |
| 4   | 同一元素挂两个互斥 `bg-*`                             | 胜负由生成顺序决定，不是"后写覆盖"                | 拆成 `cn(base, active ? a : b)` 或选中态用 `data-[active=true]:`                      |
| 5   | 桶入口取重依赖                                        | dev 首屏 12MB / 生产首屏出现 monaco、echarts      | Scene/Charts/MicroApp 走注册表；`ui` 深导入；`ai/agent` 深导入                        |
| 6   | `defineAsyncComponent` 的 `errorComponent` 拿 `retry` | 按钮点了没反应（Vue 只给 `error` 一个 prop）      | 自己管状态（`AgentPanelLoader` + `loadChunkWithRetry`）                               |
| 7   | JSX 里 `<component is={x} />`                         | 渲染成字面量 `<component>` 元素                   | 已加载组件用 `h(x)`                                                                   |
| 8   | 二进制接口用 `<img src>`                              | 破图（未认证返回 200 + JSON）                     | `fetchAuthenticatedBlob` → blob → objectURL，按 `blob.type` 判类型，用完 revoke       |
| 9   | 给 SSE 设 `Accept: text/event-stream`                 | 流开始前的错误无法按 JSON 信封返回                | 不设该头，用 `content-type` 判是否流                                                  |
| 10  | 按 `isRunning` 判断面板是否忙碌                       | 打开停在 running 的历史会话后整个面板锁死         | 守卫/按钮按 `streaming`（本地 SSE）判，`isRunning` 只看 Run 状态                      |
| 11  | 按 `summary.topLevelElementCount` 当组件数            | 界面显示"1 个组件"                                | 用 `countSchemaElements`；区块用 `blockCount`                                         |
| 12  | 把校验缺省当"未通过"                                  | 关闭校验时显示 0 错误 + 未通过                    | 三元态：缺省不渲染那两行，只写"本次未开启校验"                                        |
| 13  | 语雀分批自己算 `start + limit`                        | 篇目错位、漏扫                                    | 用后端返回的 `nextStart` 续扫                                                         |
| 14  | 详情弹框分页跟着列表滚                                | 翻页要滚到底                                      | `DetailDialog` 传 `tableBody` + 面板内滚动区 + 固定页脚，翻页后 `usePagedScroll` 复位 |
| 15  | keep-alive 下 `onMounted` 不再跑                      | 从别的页签回来列表是旧数据                        | `onActivated` + `visibilitychange` 重拉，首次跳过避免双请求                           |
| 16  | 把 `@/*` 引用带进纯计算模块                           | `typecheck:tests` 把整条 editor 依赖拖进来        | 纯校验/计算模块不 import `@/api`                                                      |

### 10.3 文档与代码不一致（以代码为准）

| #   | 常见说法                                   | 代码事实                                                                                     |
| --- | ------------------------------------------ | -------------------------------------------------------------------------------------------- |
| 1   | 表达式上下文含 `dicts` / 表单值            | 只有 `apis / vars / sessionStorage / localStorage`（规则上下文多 `env`）                     |
| 2   | `resolveConfig` 末尾执行 `applyTransforms` | 只在"接口注入"内执行，结构脚本之后没有                                                       |
| 3   | `ApiDefinition.timeout` 生效               | 管线只用 `moduleEnv.timeout \|\| requestConfig.timeout`                                      |
| 4   | 请求失败抛 `AxiosError`                    | `RequestClient` 抛的是**响应体** `{code,message,data}`；只有 `pageApiClient` 保留 AxiosError |
| 5   | RendererRoot 渲染 `Page` 组件              | 直接渲染 `FreeRender`；`Page` 仅桶导出，渲染链上无消费方                                     |
| 6   | 弹层事件随配置热更新                       | `buildEventHandlers` 在 setup 执行一次，改配置要重挂                                         |
| 7   | 结构脚本是沙箱                             | `new Function` + `with`，非沙箱（不要执行不可信脚本）                                        |
| 8   | 知识库是三个页面                           | 实际 8 个子路由（documents/metrics/search/page-index/components/jobs/tasks/embedding）       |
| 9   | 编辑器保存前有 schema 校验                 | 没有前端校验器，只有"页面体检"（只读分析 + 可选运行自检，不阻断保存）                        |
| 10  | admin 详情页的 schema 已补 `config`        | admin 的 `getPageApi` 原样返回、不补 config（编辑侧补）                                      |

### 10.4 后端已知限制

| 项         | 现状                                                                                                                                                               |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 权限覆盖   | `@RequirePerm` 约 30 个接口，其余只靠登录态                                                                                                                        |
| 并发控制   | free-page 无分布式锁 / 无乐观锁插件；页面保存并发覆盖无保护                                                                                                        |
| 未实现闭环 | 契约回滚 undo、用例飞轮、规则飞轮、效果回写自动判定（仅 1 条样本）、`applyAvailable` 恒 false、`stability` 多为 null                                               |
| 数据质量   | `rq_metric_suggestion` 4,637 条待处理（产出是人工消化的数百倍）；`rq_job` 139 条历史；2 条 retired 变体；用例种子曾含明文账号（已删但进了 git 历史，建议轮换密码） |
| 清理策略   | `ai_messages` / `ai_gen_metrics` / `sys_log` / 回收站页面**均无定期清理**；Mongo TTL 索引需显式创建，部署新环境要确认                                              |
| 回收站膨胀 | `pg_page` 199 行里 194 在回收站（评测反复建页），生产必须配物理清理                                                                                                |

### 10.5 待办清单（按优先级）

| #   | 事项                                                 | 影响                                     |
| --- | ---------------------------------------------------- | ---------------------------------------- |
| 1   | 规则试跑 UI（`dryRunCapabilityRulesApi` 已实现未接） | 质量闭环少一环，改规则只能靠跑全量评测   |
| 2   | 可用率回归页（`/eval/regression/latest`）            | 看板缺"是否退步"的直观结论               |
| 3   | 会话消息回 `images[]`                                | 刷新会话后参考图丢失（后端配合清单已有） |
| 4   | 页面 ACL 启用                                        | 资源级权限目前是空的                     |
| 5   | 回收站 / 指标候选 / 消息表清理任务                   | 数据持续膨胀                             |
| 6   | `currentCase` / `variant.abRunning` 完整展示         | 评测进度与 A/B 状态看不清                |

---

## 11. 附录

### 11.1 术语表

| 术语                | 含义                                                                                            |
| ------------------- | ----------------------------------------------------------------------------------------------- |
| Schema              | 页面结构定义（config / elements / elementsMap / apis / variables / dicts / overlays），存 Mongo |
| 元素（element）     | Schema 里的一个组件实例，有 `type` 与 `config`                                                  |
| `elementsMap`       | `id → 组件数据` 扁平表，与 `elements` 树一一对应                                                |
| 契约（contract）    | 组件的 props/events/slots 声明，或数据源的请求/响应格式                                         |
| 能力标签            | 用例期望页面具备的能力（如 `trend_chart`），由 L3 规则断言                                      |
| 判据（policy）      | 哪些检查算"可用"/"结构合法"，版本化存库（L2）                                                   |
| 归因（attribution） | 把失败分到 6 个互斥桶，定位根因                                                                 |
| 漂移（drift）       | 本次 Schema 与基线的结构差异                                                                    |
| 采用率（adoption）  | 用户保存/编辑生成结果的比例，唯一能验证"质量行不行"的指标                                       |
| 基线（baseline）    | 用于漂移比对的结构快照，按用例合并                                                              |
| 变体（variant）     | 一段会注入 prompt 的额外要求，A/B 验证后才生效                                                  |
| runner              | 独立 Node 进程，拉取并执行评测任务                                                              |
| 租约（lease）       | runner 对任务的有时限占用，过期可被接管                                                         |
| 票据（ticket）      | 一次性登录凭证，用于 iframe / 新窗口免二次登录                                                  |
| 工作副本            | 编辑器保存的当前 Schema（Mongo `page_schemas`），与发布快照不同                                 |

### 11.2 关键文件索引

**后端**

| 关注点                 | 文件                                                                                          |
| ---------------------- | --------------------------------------------------------------------------------------------- |
| 生成主流程             | `free-ai/.../service/impl/AiChatServiceImpl.java`（1,230 行）                                 |
| 语义注入               | `free-ai/.../semantic/SemanticContextEnricher.java`、`ComponentCatalogEnricher.java`          |
| Schema 校验 / 修复     | `free-ai/.../validation/PageSchemaValidator.java`、`RepairPolicy.java`                        |
| 能力断言引擎           | `free-ai/.../support/CapabilityRuleEngine.java`（12 动词）                                    |
| Schema 事实提取 / 归因 | `.../support/SchemaFacts.java`、`GenMetricAttribution.java`、`EvalCheckAttribution.java`      |
| 评测任务 / 变体        | `.../service/impl/EvalRunTaskServiceImpl.java`、`GenVariantServiceImpl.java`                  |
| 任务队列               | `free-knowledge/.../task/TaskWorker.java`、`service/impl/TaskServiceImpl.java`                |
| 文档入库               | `free-knowledge/.../service/impl/DocumentServiceImpl.java`                                    |
| 页面发布               | `free-page/.../service/impl/PageServiceImpl.java`                                             |
| 权限切面 / 网关路由    | `free-common/.../security/RequirePermAspect.java`、`free-gateway/.../config/RouteConfig.java` |

**前端**

| 关注点            | 文件                                                                                                 |
| ----------------- | ---------------------------------------------------------------------------------------------------- |
| 页面数据模型      | `packages/types/src/index.ts`（`PageSchema` / `ComItemType` / `ConfigType`）                         |
| 归一化            | `packages/store/src/modules/pageNormalize.ts`                                                        |
| 保存快照          | `packages/store/src/modules/page.ts`（`buildPageSnapshot`）                                          |
| 编辑器状态 / 历史 | `packages/store/src/modules/editor.ts`                                                               |
| 请求管线          | `packages/store/src/modules/data/{requestPipeline,autoLoadQueue,variableWrites}.ts`                  |
| 渲染引擎          | `packages/components/src/FreeRender/{FreeRender.tsx,resolveConfig.ts,registry.ts}`                   |
| 事件 / 弹层       | `packages/components/src/events/dispatcher.ts`、`packages/renderer/src/OverlayHost.tsx`              |
| 渲染根            | `packages/renderer/src/RendererRoot.tsx`、`runtime/pageRuntime.ts`                                   |
| 发布快照归一      | `packages/renderer/src/runtime/api/modules/publishedPageSnapshot.ts`                                 |
| 请求内核 / 拦截器 | `packages/request/src/request-client/{request-client,preset-interceptors}.ts`                        |
| 平台客户端 / 换牌 | `packages/utils/src/{platformRequest,authRefresh}.ts`                                                |
| 表达式 / 结构脚本 | `packages/utils/src/{expression,structureScript}.ts`                                                 |
| Agent 传输 / 结果 | `packages/ai/src/agent/{stream,result,normalize,labels}.ts`                                          |
| Agent 面板        | `apps/editor/src/ai/agent/{AgentPanel.tsx,useAgentRun.ts,useAgentRuns.ts}`                           |
| 编辑器布局        | `apps/editor/src/views/editor/index.tsx` + `components/{LeftPanel,RightPanel,Editor,FullscreenDock}` |
| 保存 / 发布       | `apps/editor/src/layout/components/Header/usePageActions.ts`                                         |
| 生成质量          | `apps/admin/src/views/ai-quality/` + `apps/admin/src/api/modules/{aiEval,aiQuality}.ts`              |
| 知识库            | `apps/admin/src/views/knowledge/` + `apps/admin/src/api/modules/knowledge.ts`                        |

### 11.3 本地环境

```bash
# 前端（本仓）
pnpm install
pnpm dev:editor        # 9538
pnpm dev:admin         # 9539
pnpm dev:renderer      # 9540
pnpm dev:renderer-micro # 9542
pnpm dev:handbook      # 9541

# 后端
docker compose up -d mysql redis mongo nacos     # 中间件
# gateway 8080 → system 8081 → page 8082 → knowledge 8084 → ai 8083
python -m free_agent.main                        # Agent 8085
```

| 项           | 值                                                                               |
| ------------ | -------------------------------------------------------------------------------- |
| 网关         | `http://192.168.9.147:8080`（准生产，只读探测、`pageSize:1`、不打印 token）      |
| 前端代理     | 各 app `.env` 的 `VITE_PROXY_TARGET`，`.env.local` 覆盖                          |
| 可达性       | 网关只在 `192.168.9.0/24` 网段可达（有线网卡）；纯 Wi-Fi 下代理会 502            |
| 接口事实来源 | 网关 `/v3/api-docs`（仓库不留快照）；page 服务的 OpenAPI 快照见 `page-docs.json` |

### 11.4 文档地图（按可信度分层）

| 层           | 文档                                                                                                                  | 用途                                     |
| ------------ | --------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| 权威现状     | **本文**                                                                                                              | 前后端整合、可直接用于评审 / 培训        |
| 后端全量档案 | `docs/free-code-backend项目技术文档.md`                                                                               | 表结构 / 集合 / 232 接口清单 / 运维      |
| 前端全景     | `docs/项目全景梳理.md`                                                                                                | 代码全景、依赖方向、风险清单             |
| 前端导读     | `docs/learning-guide.md`                                                                                              | 新人心智模型、常见弯路                   |
| Agent 契约   | `docs/Agent前端对接-完整版.md`                                                                                        | 当前权威版本（含联调自测清单、实测耗时） |
| 专项         | `docs/对接与设计参考.md`、`docs/前端对接-图片识别.md`、`docs/前端对接-知识库语雀导入.md`、`docs/生成质量-实施清单.md` | 细分领域                                 |
| 结论索引     | `docs/后端待确认清单.md` + `docs/后端确认答复-*.md`                                                                   | 16 项已全部答复                          |
| 工程规范     | `docs/quality-and-testing.md`                                                                                         | 门禁、测试布局、注释规范                 |

### 11.5 常见追问（资料准备用）

| 问题                              | 一句话回答                                                                                                     |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| 为什么页面要存两份（树 + 表）？   | 树给渲染遍历、表给 O(1) 按 id 取数据；避免深拷贝整棵树，也避免同一份数据两处不同步。                           |
| 多环境怎么做到不复制数据？        | `pg_page_env(page_id, env)` 只存版本指针，同一份快照可被三个环境同时指向。                                     |
| 生成质量怎么证明有效？            | 采集 27 字段指标（含采用率、引用数、问题路径），评测流量隔离，6 桶互斥归因，变体必须 A/B ≥5 例且无变差才注入。 |
| 为什么用 SSE 不用 WebSocket？     | 单向流式、可走 HTTP/网关、断线语义简单；代价是只能 fetch + ReadableStream（EventSource 不支持 POST/Bearer）。  |
| 大模型输出截断怎么办？            | 上游封顶 12288 token，`finishReason=length` 时降级 `raw` + `truncated`，禁止一键应用；前端只提示，不自动重试。 |
| AI 并发怎么控？                   | 前端 3 个全局闸门（Agent + 内联助手 + 诊断共用）+ 后端 429（与 free-ai 流共享名额）；超限不发请求。            |
| 页面并发编辑冲突怎么办？          | 目前**没有**保护（无乐观锁/分布式锁），是已知缺口；写路径只有一条（编辑器保存），Agent 不直接落库。            |
| 为什么 Agent 不能直接保存页面？   | 会造成两条写入路径，页面名与版本指针被两边各写一次；统一走"应用到画布 → 顶栏保存"。                            |
| 首屏怎么保证不进 monaco/echarts？ | 桶入口隔离 + 注册表异步 loader + `defineAsyncComponent` 门控 + 首屏预算脚本卡口。                              |
| 最大的技术债是什么？              | 权限覆盖不全 + 页面保存并发无保护 + 回收站/指标候选无清理策略。                                                |

---

> **维护约定**：改数据表结构、接口签名、核心链路时，同一次提交内回写本文；前端结论以代码为准，发现不一致优先改本文而不是改代码注释。

---

**版本**：2026-11-25（基于后端实测档案 + 当前 `feat-pro` 分支代码）
