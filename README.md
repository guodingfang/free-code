# free-code · 低代码页面搭建平台

可视化搭建页面的低代码平台：在编辑器里拖拽产出 `PageSchema`，渲染器在运行时解释执行——表达式、接口、变量、字典、事件动作、样式集都由运行时引擎求值，不是静态 JSON 直出。

pnpm + turborepo monorepo：`apps/` 下 5 个应用，`packages/` 下 13 个共享包 + `packages/internal/vite-config`。

| 应用                  | 端口 | 职责                                                             |
| --------------------- | ---- | ---------------------------------------------------------------- |
| `apps/editor`         | 9538 | 设计时主应用：三栏编辑器 + AI 助手 + 页面体检                    |
| `apps/admin`          | 9539 | 管理端：页面 / 模块 / 模板 / 资产 / 系统 / 知识库 / 生成质量评测 |
| `apps/renderer`       | 9540 | 运行时演示站：跑已发布的页面快照                                 |
| `apps/renderer-micro` | 9542 | 页面作为乾坤子应用被宿主嵌入                                     |
| `apps/handbook`       | 9541 | 组件说明手册（不请求后端）                                       |

## 快速开始

```bash
pnpm install
pnpm dev:editor      # http://localhost:9538
pnpm dev:admin       # http://localhost:9539
pnpm dev:renderer    # http://localhost:9540
```

`/api` 由各 app 的 `vite.config.ts` 代理到网关，默认目标见 `apps/*/.env`，可用 `VITE_PROXY_TARGET` 覆盖。接口成败看响应体 `code`（业务失败也是 HTTP 200），信封与错误码表在 `packages/utils/src/apiEnvelope.ts`。

## 常用命令

```bash
pnpm build                # 构建全部应用
pnpm typecheck            # 各包 / 应用 vue-tsc
pnpm typecheck:tests      # tests/ 目录
pnpm test                 # vitest run（tests/ 下 92 个文件）
pnpm lint                 # ESLint flat config，全仓 --fix
pnpm analyze:first-load editor --route editor- --budget-js 1000 --budget-css 330
pnpm clean                # 清理 dist 产物
```

## 仓库结构

```text
apps/      admin / editor / renderer / renderer-micro / handbook
packages/  components（组件库 + FreeRender）、renderer、store、types、ui、utils、
           request、plugins、icons、ai、flow、contract、page-inspector
```

依赖方向：`apps → packages`，反向依赖不存在；各 app 的 API client 在各自 `src/api/`，不进共享包。

## 三条并行的链路

1. **设计时**：编辑器把画布操作写进 `usePageStore`，保存时序列化成 `PageSchema` 落库。
2. **运行时**：`RendererRoot → Page → FreeRender` 遍历 `elements` 树、按 id 从 `elementsMap` 取数据，执行接口 / 表达式 / 事件。
3. **管理面**：页面、模块、模板、资产、系统权限、知识库、生成质量评测。

## 最容易踩的三条不变量

- `elements` 只存结构、`elementsMap` 只存数据，二者不得互相嵌套（类型里的 `never` 会拦住）。
- 运行时渲染链路只从 `@free-code/components/core` 取，不要把 `Scene`（vxe）/ `Charts`（echarts）/ `MicroApp`（qiankun）加回桶入口。
- `RendererRoot` 必须先同步模块上下文 / 变量、再同步 `apis`，否则首批请求读不到模块环境与 apiPrefix。

## 文档

- [`CLAUDE.md`](./CLAUDE.md)：开发约定与架构要点（改代码前先读）
- [`docs/README.md`](./docs/README.md)：全部文档索引、权威性标注与阅读路径
- [`docs/项目全景梳理.md`](./docs/项目全景梳理.md)：代码全景、规模、风险清单
- [`docs/learning-guide.md`](./docs/learning-guide.md)：新人导读
