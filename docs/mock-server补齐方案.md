# mock-server 补齐方案

> 状态：**方案，未动手。** 本次只产出这份文档，`apps/mock-server/` 下一行代码都没改
> （含 `.data/*.json` 与 `seed-data.ts`）。是否执行由你决定。
>
> 背景：本轮把前端 api 层对齐到了真实后端的接口文档，过程中确认 **mock 已经整体失效**。
> mock 是「没人记得它已经坏了」的那类东西 —— 现状就是证据，所以下面的数字全部带出处。
>
> 数字来源命令都写在文末「附录：数字怎么来的」，可以原样复跑复核。

---

## 0. 先说一处更正

我在排查早期说过「mock 缺文件 / 路由没写」，**这是错的**。实测结论是：

- mock 的路由文件**一个不缺**，前端的每个调用**都能匹配到某个 handler**；
- 但匹配到的是**错的 handler** —— 前端契约是「扁平 action 路径 + 全 POST」，
  mock 还是「RESTful 资源路径 + GET/PUT/DELETE」。两者在路径段数上高度重合，
  所以不会 404 到「未找到路由」，而是**安静地走进 `[id].ts` 并把 `list` 当成 id**。

这个区别很重要：如果是缺文件，报错会指向文件；而现在是**每种调用都返回一个看起来正常的业务失败**，所以坏了很久没人发现。

---

## 1. C1 现状（实测）

### 1.1 路由形状：只有 4 组对得上

按 `apps/mock-server/api/` 的实际文件推导路由表，与前端契约对照：

| 组                  | mock 现有形状                                 | 前端调用                                          | 结果                                                                       |
| ------------------- | --------------------------------------------- | ------------------------------------------------- | -------------------------------------------------------------------------- |
| `auth`              | 扁平（`login.post.ts` 等）                    | `POST /auth/login`                                | ✅ 对得上                                                                  |
| `menus`             | 扁平（`list/detail/update/delete.post.ts`）   | `POST /menus/list`                                | ✅                                                                         |
| `roles`             | 扁平                                          | `POST /roles/list`                                | ✅                                                                         |
| `users`             | 扁平                                          | `POST /users/list`                                | ✅                                                                         |
| `dicts`             | **仅 RESTful**（`index.ts` + `[id].ts`）      | `POST /dicts/list`、`/dicts/update`…              | ❌ 落进 `[id].ts`                                                          |
| `modules`           | 仅 RESTful                                    | `POST /modules/list`、`GET /modules/detail`       | ❌                                                                         |
| `styleSets`         | 仅 RESTful                                    | `POST /styleSets/list`、`/styleSets/detail`       | ❌                                                                         |
| `variables`         | 仅 RESTful                                    | `POST /variables/list`…                           | ❌                                                                         |
| `dataSources`       | 仅 RESTful                                    | `POST /dataSources/list`…                         | ❌                                                                         |
| `components`        | 仅 RESTful                                    | `POST /components/list`…                          | ❌                                                                         |
| `component-configs` | 仅 RESTful                                    | `POST /component-configs/list`                    | ❌                                                                         |
| `templates`         | 仅 RESTful                                    | `POST /templates/list`…                           | ❌                                                                         |
| `logs` / `system`   | 仅 RESTful                                    | `POST /logs/list`、`GET /system` + `POST /system` | ❌（`GET /system` 例外：`system/index.ts` 正好是集合路径，GET 分支能命中） |
| `pages`             | **半扁平**：动作挂在 `pages/[id]/xxx.post.ts` | `POST /pages/publish`（body 带 id）               | ❌ 落进 `pages/[id].ts`（id=`"publish"`）                                  |
| `dashboard`         | 扁平（`stats.get.ts` / `trend.get.ts`）       | `GET /dashboard/stats`                            | ✅                                                                         |

所以失效范围不是「某几个接口」，是**除 auth / menus / roles / users / dashboard 之外的全部**
（`GET /system` 与 dashboard 的三条是仅有的例外）。

### 1.2 已逐行确认的一条完整链路

`POST /api/dicts/list`：

1. 路由表里没有 `dicts/list` 这个静态段（`api/dicts/` 只有 `index.ts` 与 `[id].ts`）；
2. `/api/dicts/list` 是 3 段，命中 `api/dicts/[id].ts`，`id = "list"`；
3. `api/dicts/[id].ts:10` → `dicts.findIndex((dict) => dict.id === 'list')` → `-1`；
4. `api/dicts/[id].ts:11` → `return fail('字典不存在', 404)`。

即：**字典列表接口返回「字典不存在」**。`pages` 那组同理 —— `POST /api/pages/publish` 命中的是
`pages/[id].ts`（`id = "publish"`），而不是 `pages/[id]/publish.post.ts`（4 段才匹配）。

> 侥幸能用的只有：`GET /system`（`system/index.ts` 正好是集合路径）、dashboard 的 `GET /dashboard/stats` 与
> `GET /dashboard/trend`、`POST /dashboard/visit`。注意 `POST /system`（保存设置）**不行** ——
> 该 handler 只分派了 `GET` 与 `PUT`，POST 会落到文件末尾的
> `{ code: 1, message: '不支持的请求方法' }`（顺带一提，这个码也是码表外的 `1`）。

### 1.3 错误码分布（`fail()` 调用点实测）

`fail(message, code = 1)` 的默认码是 **1**，而 **`1` 不在文档的业务码表里**。

| 码                                                  | 次数   | 说明                                                  |
| --------------------------------------------------- | ------ | ----------------------------------------------------- |
| （走默认码 1）                                      | **85** | 占 84.2%，码表外的码                                  |
| `404`                                               | 9      | 文档把 404 当「HTTP 基础设施状态」，业务码应为 `1100` |
| `1002`                                              | 6      | 全在 `auth/*`，语义正确，保留                         |
| `1001`                                              | 1      | 正确                                                  |
| `1003` / `1100` / `1101` / `1102` / `1200` / `5000` | **0**  | 完全没有                                              |

`404` 的 9 处集中在 7 个 `[id].ts`：`components` / `dataSources` / `dicts` / `menus` / `modules` / `variables` 各 1 处，`styleSets` 3 处。

**后果**：客户端按文档写的 `1100`（不存在）/ `1101`（已存在）/ `1102`（被引用，不能删）/ `1003`（无权限）
分支，**在 mock 上永远触发不到**；反过来，mock 返回的 `code: 1` 在文档里没有任何含义，
客户端只能落进「未知错误」兜底。

---

## 2. C2 路由整改：逐组新建扁平路由 + **删掉旧文件**

### 2.1 目标形状

每个组把 RESTful 的 `index.ts` + `[id].ts` 拆成前端契约要的扁平 action 路由：

```
apps/mock-server/api/dicts/
  index.post.ts      POST /dicts        创建
  list.post.ts       POST /dicts/list   列表（读 body，不再读 query）
  detail.get.ts      GET  /dicts/detail?id=
  update.post.ts     POST /dicts/update
  delete.post.ts     POST /dicts/delete
```

`pages` 那组额外要做的是**把动作从 `[id]/` 子目录提到顶层**：

```
apps/mock-server/api/pages/
  index.post.ts         POST /pages         创建
  list.post.ts          POST /pages/list
  detail.get.ts         GET  /pages/detail
  update.post.ts        POST /pages/update
  publish.post.ts       POST /pages/publish      ← 从 pages/[id]/publish.post.ts 提上来
  offline.post.ts       POST /pages/offline
  copy.post.ts          POST /pages/copy
  restore.post.ts       POST /pages/restore
  rollback.post.ts      POST /pages/rollback
  module.post.ts        POST /pages/module
  versions.post.ts      POST /pages/versions     ← 原本是 versions.get.ts（RESTful 的 GET /pages/:id/versions）
  template.post.ts      POST /pages/template
  delete.post.ts        POST /pages/delete
```

### 2.2 复用现有数据层，只换入口

`utils/db.ts` 的 `readTable` / `writeTable` / `genId` / `now`、`utils/log.ts` 的 `writeLog`、
`utils/response.ts` 的 `ok` / `fail` **逻辑一律照搬**。每个 handler 的改动本质只有一处：

```diff
- const { id } = getRouterParams(event);          // RESTful：从路径段取
- const index = dicts.findIndex((dict) => dict.id === id);
+ const body = await readBody(event);             // 扁平：从 body 取
+ const index = dicts.findIndex((dict) => dict.id === String(body.id));
```

### 2.3 必须删掉旧文件（不要新旧并存）

每组扁平路由落地时，**同步删掉**旧的 `index.ts` / `[id].ts` / `[id]/xxx.post.ts`，逻辑搬进新文件。

原因不是洁癖，是**实打实的路由冲突**：

- `GET /dicts/detail?id=x` 与 `[id].ts` 提供的 `GET /dicts/detail`（`id="detail"`）
  **段数相同、方法相同**，是两个都能命中的路由；
- 删掉之前，谁赢取决于 h3 / radix router 的「静态段优先于动态段」行为。

按通行实现静态段会赢，但**不能靠"应该没问题"运行** —— 这正是第 1 节里那种
「安静地走进错的 handler」的同一个坑。删掉旧文件后竞争彻底消失。

> ⚠️ 这一条依赖一个**尚未实测**的前提，见第 5 节待验证清单第 1 条。

---

## 3. C3 错误码对齐到文档码表

### 3.1 唯一码表

码表的唯一来源是 `packages/utils/src/apiEnvelope.ts` 的 `API_ERROR_MESSAGES`
（本轮为此新建，同时供前端解信封用）。mock-server 已经在依赖 `@free-code/types`，
同样可以 import 本包，**不要再在 mock 里抄一份码表**。

| 码     | 含义         | mock 侧该怎么用                                  |
| ------ | ------------ | ------------------------------------------------ |
| `0`    | 成功         | `ok()`                                           |
| `1001` | 请求参数错误 | body 缺必填字段、类型不对                        |
| `1002` | 未认证       | 已有 6 处（`auth/*`），保留                      |
| `1003` | 无权限       | **待补**：mock 目前完全不区分角色                |
| `1100` | 资源不存在   | 替代全部 9 处 `404`                              |
| `1101` | 资源已存在   | **待补**：code 唯一性校验                        |
| `1102` | 存在关联引用 | **待补**：如「角色仍被用户引用」当前返回默认码 1 |
| `1200` | 业务处理失败 | 作为 `fail()` 的**新默认码**                     |
| `5000` | 服务端错误   | **待补**：handler 内部的 try/catch               |

### 3.2 改法（三步，按此顺序）

1. `utils/response.ts` 的 `fail(message, code = 1)` 默认值 `1` → **`1200`**。
   一行改动直接覆盖 85 处里的绝大多数，语义从「码表外的 1」变成「业务处理失败」。
2. 9 处显式 `404` → **`1100`**（在 7 个 `[id].ts` 里）。
3. 按语义把 85 处默认码逐条细分成 `1100` / `1101` / `1102` / `1001` / `1003`，
   并补上 `1003` / `1101` / `1102` / `5000` 的真实场景 —— 否则客户端按文档写的分支**永远无法用 mock 验证**。

> 第 3 步是可以分批做的：先做第 1、2 步就能让「业务失败」有正确语义，剩下的细化按需推进。

### 3.3 实测：真实后端这些码长什么样（2026-09-24 走网关只读探测）

上面那张表原本只是「文档这么说」。现已逐条在真实后端上验到，mock 侧可以放心照抄：

| 场景                                   | 真实后端返回                                                         |
| -------------------------------------- | -------------------------------------------------------------------- |
| 无凭据打受保护接口                     | HTTP 200 + `code:1002`，message `缺少认证信息`                       |
| 伪造 token 打受保护接口                | HTTP 200 + `code:1002`，message `token 无效或已过期`                 |
| `pages/detail` 用**数字**但不存在的 id | HTTP 200 + `code:1100`，message `页面不存在`                         |
| `pages/detail` 用非数字 id             | HTTP 200 + `code:1001`，message `参数 'id' 类型错误，需要 Long 类型` |
| `dashboard/stats`（空数据集）          | HTTP 200 + `code:5000`，message `服务端未知异常`，`data:{}`          |

三点对 mock 直接有用：

1. **`1002` / `1001` / `1100` / `5000` 都是真会出现的**，不是文档摆设 —— 而 mock 里这四个分别只有 6 / 1 / 0 / 0 次（见 1.3）。`1100` 与 `5000` 一次都没有，所以客户端按文档写的分支**在 mock 上永远验不到**，这正是第 4 节那条耦合的由来。
2. **`id` 在后端是 `Long`，且被配置成序列化成字符串。** 合法 id 必须是数字串 —— 非数字会在参数绑定阶段就被 `1001` 拦下，**走不到「查不到」那一步**（拿 `1100` 得用数字）。但返回的 `id` 字段在 JSON 里是 `string`（实测 `/users/list` 首条 `id` 为 `string`）。mock 侧照此：`String(body.id)` 比较，别用 `===` 直接比数字。
3. **失败一律 HTTP 200**，且 `data` 可能是 `null`（认证失败）或 `{}`（`5000`）。客户端按 `code` 判成败是唯一正确姿势。

> 附注：`dashboard/stats` 的 `5000` 是**后端缺陷**（兄弟接口 `dashboard/trend` 同环境返回 `code:0` 正常），
> 与本轮前端对齐无关 —— 前端已按规格字段改完，但在后端修好之前，看板只能显示 0。
> 已让 admin 看板把该错误显式弹出来，避免「后端挂了」与「确实没数据」在界面上无法区分。

---

## 4. 与前端 P2（响应约定对齐）的耦合 —— 方向要说清楚

前端 P2 要落地的能力是：按文档区分 `1100` / `1101` / `1102` / `1003` / `1200` / `5000` 分支。
**mock 的错误码不改，这些分支就没有任何本地验证手段**（mock 只会返回 `code: 1`）。

但耦合的方向是**单向**的：

- **不是**「P2 等 mock」—— P2 的验收**必须走真实网关**构造错误场景
  （用过期/伪造 token 打受保护接口 → 期望 `1002`；用不存在的 id 打 `pages/detail` → 期望 `1100`）。
  这是 P2 唯一不依赖 mock 的验收路径。
- **是**「mock 等 P2 的码表」—— mock 侧的错误码要对齐 `API_ERROR_MESSAGES`。

写在这里是为了防止将来有人动 P2 时以为「mock 能兜住这块验收」。

---

## 5. 待验证清单（**尚未实测**，执行前先验）

1. **nitro 静态段是否优先于动态段。** 若确认优先，第 2.3 节「不删旧文件也能跑」的侥幸成立 ——
   **但方案仍按删旧文件执行**：这条只是为了知道「如果漏删了什么，现象会是什么」。
   验证方式：临时加一个 `dicts/list.post.ts` 留 `dicts/[id].ts`，打 `POST /dicts/list` 看落到哪个 handler。
2. **`POST` 命中 `[id].ts` 的时刻**：`dicts/[id].ts` 的方法分派里没有 `list` 分支时会怎样
   —— 是 405、还是静默返回空？这决定了第 1 节「每种调用都返回业务失败」是否对所有组都成立
   （已逐行确认 `dicts`，其余组只按路由表推导）。
3. **前端到底调了哪些扁平路径**：`node .claude/skills/api-spec-sync/scripts/sync-api-spec.mjs --json`
   列出全部调用点，逐组核对新增的扁平路由没有遗漏（本轮实测为 **102 个调用点 / 命中 102**）。
4. **`pages` 组搬迁后 `pages/[id]/` 目录是否还有其它引用**（如 seed 数据、`.data` 里的旧记录形状）。

---

## 6. 附录：数字怎么来的

在 `apps/mock-server/` 下执行：

```bash
# fail() 调用点总数（排除 utils/response.ts 里的函数定义本身）
grep -rn 'fail(' --include=*.ts api utils | grep -v 'function fail' | wc -l
# → 101

# 显式数字码的分布
grep -rho 'fail([^)]*,[[:space:]]*[0-9]\+' --include=*.ts api utils | grep -o '[0-9]\+$' | sort | uniq -c | sort -rn
# → 9 个 404 / 6 个 1002 / 1 个 1001

# 其余（走 fail 的默认码）
grep -rn 'fail(' --include=*.ts api utils | grep -v 'function fail' | grep -v ',[[:space:]]*[0-9]\+)' | wc -l
# → 85

# 路由文件清单（第 1.1 节表格的来源）
find api -type f -name '*.ts' | sort
```

前端调用点数（在仓库根目录执行）：

```bash
node .claude/skills/api-spec-sync/scripts/sync-api-spec.mjs --check
# [api-spec-sync] 规格 80 接口 / 前端 102 调用点 / 命中 102
```

> 说明：这三条 `grep` 是**文本近似统计**，与「按 AST 精确统计」可能有 ±1 的差异
> （例如 `fail(` 出现在字符串或注释里会被算进来）。上面的数字是本轮实跑结果；
> 如果与早期口头估计（103 / 85 / 9 / 7 / 1）不一致，**以本附录的命令输出为准**。
