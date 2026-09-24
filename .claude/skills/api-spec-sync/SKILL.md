---
name: api-spec-sync
description: 审计前端调用点与 OpenAPI 规格的一致性——谁在调已经不存在的接口、哪个规格接口没人用、响应形状对不对得上；并能查单个接口的完整契约（入参/请求体/响应 data 展开 + 前端调用方清单）。当用户说「后端接口改了，前端哪里要跟着改」「这个接口文档里怎么定义的」「有没有接口对不上」「核对一下 api 层和接口文档」「某个接口谁在调」「按接口文档改一下 api」时使用。只审计、只报告，不改任何业务代码；不动 mock-server（那是另一件事，见 docs/mock-server补齐方案.md）。
---

# 接口契约审计（api-spec-sync）

把「前端实际调用的接口」和「后端 OpenAPI 规格」做双向比对，回答三个问题：

1. 前端有没有在调**规格里不存在**的接口？（真故障）
2. 规格里的接口有没有**没人用**？（要么是缺口，要么该进白名单）
3. 某个接口**到底怎么定义的**，谁在调它？

规格**每次运行都实时从后端拉**：两个服务（free-system `8081` / free-page `8082`）的 `/v3/api-docs` 就地合并成一份。本仓**不保存规格快照** —— 后端是唯一事实来源，落盘的副本只会陈旧，然后被当成事实引用。所以拉不到规格就是硬失败（退出 2），绝不拿旧副本给出"没问题"的结论。

## 核心命令

```bash
node .claude/skills/api-spec-sync/scripts/sync-api-spec.mjs [选项]
```

| 选项              | 作用                                                        |
| ----------------- | ----------------------------------------------------------- |
| （无）            | 审计，人读格式                                              |
| `--check`         | 审计，CI 精简格式（每行一条发现）                           |
| `--json`          | 审计，JSON 输出（给程序消费）                               |
| `--path <关键词>` | 看某个接口的完整契约 + 调用方清单（如 `--path users/list`） |
| `--markdown`      | 规格转 Markdown 到 stdout；配合 `--path` 可只导出匹配的接口 |
| `--help`          | 用法                                                        |

**退出码**：`0` = 无未白名单化的发现；`1` = 有发现；`2` = 硬错误（规格拉不到 / allowlist 不合法 / 代码解析失败）。

后端换机器时不用改脚本：

```bash
API_SPEC_SERVICES=http://10.0.0.5:8081/v3/api-docs,http://10.0.0.5:8082/v3/api-docs \
  node .claude/skills/api-spec-sync/scripts/sync-api-spec.mjs
```

## 工作流

### 1. 先跑一次拿基线

```bash
node .claude/skills/api-spec-sync/scripts/sync-api-spec.mjs
```

输出四段，**每段的含义和处理方式不同**，不要一律当 bug 看：

| 段                           | 含义                                                | 怎么办                                                |
| ---------------------------- | --------------------------------------------------- | ----------------------------------------------------- |
| ✗ 前端在调规格里不存在的接口 | **真故障**，运行时会 404 或落到错误的 handler       | 必须改：删函数、或改路径、或确认后端漏导出            |
| ○ 规格里有、前端没用的接口   | 可能是缺口，也可能是「后端给了但前端不需要」        | 二选一：**要么补调用，要么写进 allowlist 并写明理由** |
| ⚠ 动态拼接的调用点           | 路径不是字面量，抽不出来，**已排除出比对**          | 人工看一眼是不是打本项目后端                          |
| ⚠ 扫描根之外的调用点         | 工具可能已失真（有人在扫描根外直接用了 HttpClient） | 把该目录加进 `SCAN_ROOTS`                             |

### 2. 改前先确认真实契约

**不要凭规格猜，也不要凭前端类型猜** —— 用详情视图看后端到底怎么定义的：

```bash
node .claude/skills/api-spec-sync/scripts/sync-api-spec.mjs --path modules/list
```

它会打印：method/path、tag、operationId、说明、入参表、**请求体展开成字段表**、
**响应 data 展开成字段表**（已自动剥掉 `{ code, data, message }` 信封）、以及**前端调用方清单**。

`--path` 的匹配是路径子串，`--path users` 会列出全部含 `users` 的接口。

### ⚠️ 规格里的类型 ≠ 线上 JSON 的类型

**ID 类字段在规格里写 `integer`，线上返回的却是字符串。** 后端已把 `Long` 配置为序列化成字符串
（避免 JS 大整数精度丢失），而 SpringDoc 是按 Java 类型推导 schema 的 —— 所以规格说 `integer`，
信封里其实是 `"3"`。**拿规格当"线上就是这个类型"的证据会得出相反结论。** 同理别对 ID 用 `parseInt`。

后果不只是类型不匹配：`modules.find((item) => item.id === moduleId)` 这种比较**两侧不同型，
永远匹配不上且不报错**（`packages/store/src/modules/page.ts` 的数据源引用模式就踩过，
表现为"数据源定义永不跟随模块更新"而毫无征兆）。所以在 api 边界统一 `String(id)` 不是洁癖，是修 bug。
反向（前端送 `"3"`、后端收 `Long`）Jackson 默认允许。落地写法见 `apps/{admin,editor}/src/api/normalize.ts`。

### 3. 改代码

工具只报告，**不改代码**（没有 `--fix`，也不会加）。改法以本仓既有家法为准：

- **形状对不上**（如规格给裸数组、前端读 `.list`）→ 在 **api 边界适配**，不动调用方。
  照 `apps/admin/src/api/menu.ts` 的 `normalizeMenu` 写。
- **路径不存在** → 删掉那个函数；如果确实需要，先确认后端有没有等价接口。

### 4. 重新验证

```bash
node .claude/skills/api-spec-sync/scripts/sync-api-spec.mjs --check   # 期望 clientMissingInSpec 为空
pnpm typecheck --filter='!./apps/mock-server'                          # mock-server 有既有报错，必须排除
npx prettier --check <改动文件>                                        # 本仓 ESLint 已坏（v10），用 prettier
```

### 5. 规格从哪来

**不落盘。** 每次运行实时拉 `8081` / `8082` 的 `/v3/api-docs` 后就地合并（剔除 `/health`、公开接口标 `security: []`、同名 schema 定义冲突即报错）。

拉不到就是退出码 2，**没有兜底副本** —— 这是刻意的，见开头。需要一份离线文档（给别人看、或喂给别的工具）时用 `--markdown` 重定向，那是一次性产物，不是仓库要维护的事实来源：

```bash
node .claude/skills/api-spec-sync/scripts/sync-api-spec.mjs --markdown > api.md
```

## 白的名单：`allowlist.json`

规格里有、前端不用，且**确认可以接受**的差异写在这里。每条**必须**有 `reason` 和 `since`，
否则脚本报错退出 2 —— 这是刻意的：白名单是最容易被拿来把真问题永久掩埋的地方。

```json
{
  "specUnusedByClient": [
    {
      "match": "GET /api/users/detail",
      "reason": "列表接口已含详情所需字段，没有单独拉一条的场景",
      "since": "2026-09-24"
    }
  ],
  "dynamicCallSites": [
    {
      "match": "packages/store/src/modules/data.ts:210",
      "reason": "数据源引擎打的是用户自配的外部地址，不是本项目后端",
      "since": "2026-09-24"
    }
  ]
}
```

`_` 开头的键是注释，不参与校验。只放「确实可以接受」的差异 —— **要修的问题一律不放，让它一直报出来**。

## 为什么用 TypeScript 编译器而不是正则

本仓里正则已被证明会错，别"优化"回正则：

| 反例                                                    | 正则的下场                 |
| ------------------------------------------------------- | -------------------------- |
| `post<ListResult<TemplateItem>>('/templates/list')`     | `<[^>]*>` 停在里层 `>`，漏 |
| `HttpClient.post(\n  '/auth/exchange', ...)` 跨行       | 按行扫会漏                 |
| `packages/components` 里的 `get(data, path)`（lodash）  | 按名字匹配会大量假阳性     |
| `apps/renderer/src/api/styleSet.ts` 的 JSDoc 里提到路径 | 重复计数                   |

脚本走 AST，并且**只看 import 来源不看名字**：只有从 `./request` 引入的 `get`/`post` 才算信封辅助函数，
只有从 `@free-code/utils`(`/axios`) 引入的 `HttpClient` 才算 HTTP 客户端。这是区分 lodash `get` 与 API `get` 的唯一可靠依据。

## 常见问题

**报告里出现了 `apps/*/src/api/request.ts` 自己** → 不应该。那三个文件是包装函数本身，
其 `url` 是入参不是调用点，脚本已刻意跳过。

**`specUnusedByClient` 里有 `POST /api/auth/refresh`** → 正常，已白名单。它确实在用，但
`packages/utils/src/authRefresh.ts` 用裸 axios 在拦截器里重放运行时拼装的 URL，抽不到字面量。

**前端的 `get`/`post` 调用没被抽到** → 检查那个文件是否从 `./request` 引入（而不是别处），
以及路径是不是字面量（模板串会被归到「动态」）。

**`escapedCallSites` 非空** → 有人在扫描根外直接用了 HttpClient。把那个目录加进脚本的 `SCAN_ROOTS`，
否则审计会随代码增长而悄悄失真。

**拉不到规格（退出 2）** → 确认 free-system(8081) / free-page(8082) 在运行、本机能访问；换了机器或端口用 `API_SPEC_SERVICES` 覆盖。**不要**去找一份本地 JSON 顶上 —— 没有这种东西，也不该有。

若后端跑在容器里，`docker-compose.yml` 给这两个服务配的是 `expose` 而**不是** `ports`（有意为之：防止绕过网关伪造身份），此时宿主机根本访问不到 8081/8082 —— 这不是脚本的问题，别去改脚本。要么临时映射端口，要么在容器内取规格再回传：

```bash
docker exec free-system curl -s localhost:8080/v3/api-docs > system.json
docker exec free-page   curl -s localhost:8080/v3/api-docs > page.json
```

## 边界

- **只审计，不改代码。** 没有 `--fix`，也不会加。给事实和位置，改不改由人判断。
- **只管前端调用点与规格的一致性。** 不管运行时行为、不管 mock-server、不管响应约定（`code` 判断）
  的落地 —— 后者见 `packages/utils/src/apiEnvelope.ts` 与 `docs/mock-server补齐方案.md`。
- **不落盘规格。** 规格只从后端实时拉取；本仓不维护任何规格副本，`--markdown` 的输出也只是给 stdout。
- **扫描范围是硬编码的 5 个根**（`apps/{admin,editor,renderer}/src`、`packages/store/src`、`packages/utils/src`）。
  `packages/store` 必须在列 —— `store/src/modules/*.ts` 绕过各 app 的 `get`/`post` 包装直接用裸 HttpClient。
  新增目录时记得同步 `SCAN_ROOTS`，`escapedCallSites` 段会提醒你。
