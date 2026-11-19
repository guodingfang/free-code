# Agent 服务 · 后端配合清单

> 来源：编辑器「AI 助手」Agent 模式的联调过程（`/api/agent/**`）。
> **2026-11-17 更新**：后端已修复大部分 P0（见「已修复」表），前端已完成适配。
> 本文件只保留**仍未闭环**的项 + 本轮新增的确认点。契约以 `docs/Agent前端对接-完整版.md` 为准。

---

## 一、已修复 · 前端已适配（无需再跟）

| 原问题                                 | 后端改动                                                                | 前端落点                                                              |
| -------------------------------------- | ----------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Run 断流后永远 `running`（僵尸 Run）   | 断流 / 取消 / 崩溃都有明确终态（`cancelled` / `failed` + 非空 `error`） | 轮询上限降级为保险；终态直接展示，不再补兜底文案                      |
| 单 step 长时间无事件被判超时           | SSE 新增 `ping`（15s）                                                  | `stream.ts` 显式吞掉 `ping`、任一帧重置空闲计时                       |
| `run.completed` 只有片段，结果卡片空   | 直接下发完整 Run（含 `steps` / `result`）                               | 有 `steps` 或 `result` 就直接用，只有旧版片段才 `GET /runs/{id}`      |
| 历史轮次只有一句话，看不到结构         | `messages[]` 新增 `run_id` / `kind` / `summary` / `run_status`          | 气泡直接用 `summary` 渲染结论，不请求 Run；`run_id` 仍用于回看 schema |
| `last_run_id` 指向 running 时无法自愈  | 详情新增 `last_run_status`                                              | `openRun(runId, expectedStatus)`：详情已终态就不起轮询                |
| `page_modify` 与 `page_draft` 判据混淆 | `kind` 枚举补齐（§18）                                                  | 已支持应用 + 显示 diff 计数                                           |
| 引用行只有标题，看起来像空占位         | 引用新增 `snippet` / `headingPath` / `documentId`                       | 引用块显示「标题 + 章节路径 + 命中的 2 行正文」                       |
| 检索降级无法感知                       | `summary.warnings` 新增三档文案                                         | 展示在结果卡片的提示列表里                                            |
| 多轮第二轮丢失上一轮改动               | 基线优先级明确（上一轮结果 > 请求快照 > 读 pageId）                     | 前端只在首轮传 `pageSchema`，之后全交给后端                           |
| 生成结果为空却报成功                   | 空 schema / 空 elements 判 `failed`                                     | 应用按钮额外要求 `status === 'succeeded'`                             |

---

## 二、2026-11-17 最新文档已确认（前端已适配，无需再跟）

| 项                                                 | 后端结论                                                             | 前端改动                                                                                      |
| -------------------------------------------------- | -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `summary.elementCount` 改名 `topLevelElementCount` | **历史数据已全量迁移**，不需要回退兼容                               | 删掉 `?? elementCount`，只读新名                                                              |
| `page_modify` 的校验                               | 一直有，之前只是没透出 `validation`；现在两种 kind 都下发            | 两种 kind 统一展示；校验关闭时三计数器整体缺省，不当 `false`/`0`                              |
| `mode` 严格枚举                                    | 传空串或其它值 → HTTP 422 + code 1001                                | 只发 `auto/create/modify`；无页面上下文由 `create` 改为 `auto`（见下）                        |
| 网关超时 240s → 600s                               | `/api/agent/**` 已放宽                                               | 前端只保留 240s **空闲**超时（ping 续期），**不设总超时**                                     |
| 并发上限 3（HTTP 429 + code 1200）                 | 闸门在进入 Agent 循环前，不创建 Run、不产生 SSE；名额与 free-ai 共享 | 本地闸门也是 3；`isAgentConcurrencyError` 给「当前有 3 个 AI 任务在跑，请等待或取消其中一个」 |

### 已确认的一处前端判断（供后端知晓，非要求）

无页面上下文时前端发 **`mode: 'auto'`** 而不是 `create`：

```text
create → 一定走整页生成
auto   → 后端按动词判（"生成…" → generate_page；"指标口径是什么" → search）
```

原因：`create` 会把纯查询目标也白跑一次整页生成（实测 205–261s）。
`auto` 下「我想看营收情况」这类表述仍会生成页面（文档 §18 已确认），所以不会漏生成。
有页面上下文时仍发 `modify`（用户选的就是「基于当前页」）。

如果你们希望「独立生成」严格等价于 `create`，说一声我改回来——代价是纯查询要等一次完整生成。

---

## 三、仍需后端确认 / 处理

### ✅ P1-1 已解决：`modify` 一直有校验，之前只是没透出

**2026-11-17 后端确认**：`modify_page` 确实跑了校验器，只是 `artifacts.validation` 没下发。
现在两种 kind 都下发 `validation`，计数器与报告一致。

前端已按新契约调整（不再特殊对待 `page_modify`）：

| 状态           | `validated`      | 展示                                             |
| -------------- | ---------------- | ------------------------------------------------ |
| 校验通过       | `true`           | 「结构校验 通过」+ 错误/警告计数                 |
| 校验未通过     | `false`          | 「结构校验 未通过」+ 错误/警告计数               |
| **未开启校验** | **字段整体缺省** | 不渲染这两行，只补一句「本次运行未开启结构校验」 |

⚠️ 关键约定：**校验关闭时 `validated` / `errorCount` / `warningCount` / `artifacts.validation` 一起缺省**，
前端不会把缺省当成 `false` / `0`——那样会把"没校验"误报成"校验未通过、0 个错误"。

### P1-2 `warnings` 的字段位置

文档 §13 用的是 `run.result.agent.summary.warnings`，前端已按这个位置读取。
但 §23 只描述了文案，没有明确它属于 `summary` 还是 `artifacts`。请确认 **只在 `summary.warnings`（列表可见）**，不要同时又在 `artifacts.warnings` 出现一份——两份会导致重复展示。

### P1-3 `page` / `components` / `metrics` 的 kind 仍缺 `summary` 字段示例

文档 §18 给了各 kind 的 summary 字段表，但示例里只有 `page_draft`。
前端按字段表实现（`total` / `pageId` / `pageName` / `version` / `elementCount`）。
**需要后端确认**：`components` / `metrics` 的 `total` 是否等于 `artifacts.components.length`？不一致时前端该以哪个为准。

### P2-1 `run.failed` 仍未下发完整 Run

`run.failed` 依旧只回 `{ runId, id, status, error }`，前端必须再 `GET /runs/{id}` 才能看到失败前的步骤。
如果失败事件里带的 `steps` 是完整的，建议和 `run.completed` 一样直接下发，能省一次往返、也避免详情请求失败时“失败原因和步骤都丢失”。

```json
{
  "code": 1200,
  "message": "...",
  "data": { "runId": "...", "id": "...", "status": "failed", "error": "...", "steps": [] }
}
```

### P2-2 会话仍不支持重命名 / 删除

完整版 §19 已列为当前限制。用户目前只能靠「新建会话」绕过。
若后续支持，前端左栏已经预留了标题位置与右键菜单空间。

### P2-3 `runs/list` 与 `approve` / `publish` 的现状

前端**仍不调用**这三个接口：

| 接口                      | 前端现状 | 说明                                           |
| ------------------------- | -------- | ---------------------------------------------- |
| `POST /runs/list`         | 不用     | 历史单位是会话，`conversations/*` 已够用       |
| `POST /runs/{id}/approve` | 不用     | 写页面统一走「应用到画布」+ 编辑器顶栏「保存」 |
| `POST /runs/{id}/publish` | 不用     | 发布走编辑器顶栏「发布」                       |

**需要确认**：不调 `approve` 时 Run **不产生任何页面副作用**（文档 §14 已写「不调 approve 不写页面」），前端才可以放心只做「应用到画布」。

`baseVersion` 前端暂不传：它只作用于 `approve` 的版本冲突校验，`/runs` 与 `/stream` 不校验，编辑器也还没记录工作副本 version。

---

## 四、前端已定案、无需后端再确认

| 项                     | 结论                                                                     |
| ---------------------- | ------------------------------------------------------------------------ |
| `/agent/stream` 请求体 | `{ goal, pageId?, conversationId?, mode, pageSchema? }`，与 `/runs` 同构 |
| `mode`                 | 显式传：有页面上下文 → `modify`；无上下文 → `auto`（不强制整页生成）     |
| `pageSchema`           | 只在会话首轮传，后续轮次由后端用上一轮结果                               |
| `baseVersion`          | 暂不传                                                                   |
| SSE 信封               | 每帧 `{ code, message, data }`；`ping` 不下发业务事件                    |
| `run.failed` 的 runId  | 优先 `data.runId`，回退 `data.id` / 信封外层 `runId`                     |
| `result` 位置          | 优先 `result.agent.{kind,summary,artifacts}`，兼容旧的扁平字段           |
| 重试                   | 前端不做自动重试（后端已自动重试 1 次）                                  |
| 取消                   | 只对活跃 SSE 调用 `cancel`；409 视为已结束                               |
| 失败文案               | `errorMessage` → `run.error` → 通用兜底，`run.error` 保证非空            |

---

## 五、建议的推进顺序

1. **P2-1**（`run.failed` 带 steps）—— 改动小，直接消掉失败态的一次请求与一种失败可能
2. **P1-2 / P1-3**（字段位置与口径）—— 只改文档 + 一句话确认
3. P2-2 / P2-3 按后端排期
