# AI 能力前端对接文档（free-ai）

> 面向编辑器前端（Vue3 + TS）。后端服务：`free-ai`，统一经网关访问。
> 接口实现在 `free-ai/src/main/java/com/free/ai/controller/`，后端设计见 `docs/AI大模型服务设计文档.md`。
>
> **一句话概括**：`POST /api/ai/chat/stream` 用 `fetch` 发请求，后端以 SSE 逐段返回
> 「思考过程 + JSON 文本」，最后一帧 `done` 带上解析好的完整 PageSchema。前端必须校验后再应用。

---

## 目录

1. [接入前必读](#1-接入前必读)
2. [环境与鉴权](#2-环境与鉴权)
3. [能力探测](#3-能力探测)
4. [页面生成/修改（核心）](#4-页面生成修改核心)
5. [SSE 事件协议](#5-sse-事件协议)
6. [前端流式解析示例](#6-前端流式解析示例)
7. [结果校验与应用](#7-结果校验与应用)
8. [会话历史](#8-会话历史)
9. [错误处理与重试](#9-错误处理与重试)
10. [状态机与 UI 建议](#10-状态机与-ui-建议)
11. [curl 联调示例](#11-curl-联调示例)
12. [常见坑](#12-常见坑)
13. [TypeScript 类型参考](#13-typescript-类型参考)
14. [前端已接入、待后端开通的场景](#14-前端已接入待后端开通的场景)
15. [前端模块结构与两种交互形态](#15-前端模块结构与两种交互形态)

---

## 1. 接入前必读

### 1.1 这个能力能做什么

| 场景代码 | 用途 | 典型交互 |
| --- | --- | --- |
| `page_generate` | 从自然语言生成**完整** PageSchema | 新页面 / 空白画布，用户输入「生成一个设备总览页」 |
| `page_modify` | 在当前页面基础上修改，返回**完整** PageSchema | 选中某个元素后「把标题改成蓝色」；不选则按整页指令修改 |

v1 **只支持这两个场景**。组件生成、文案生成、通用问答尚未开放；不要在前端传未知 `scene`。
前端已接好的其余场景见 [14. 前端已接入、待后端开通的场景](#14-前端已接入待后端开通的场景)。

### 1.2 三个硬性约束

1. **必须用 `fetch` + `ReadableStream`，不能用 `EventSource`。**
   `EventSource` 只能 GET、不能设置 `Authorization`、不能发 POST。
2. **成功响应不是 JSON `R`，而是 `text/event-stream`。**
   但**流开始前**的参数/配额/未配置错误仍然是普通 JSON `R`（HTTP 200）。
   必须按 `Content-Type` 分流。
3. **AI 返回的 schema 不可信。** `done.result.validated` 恒为 `false`；
   后端不校验元素结构、组件类型、id 唯一性。**前端应用/保存前必须校验**。

### 1.3 链路

```text
浏览器 fetch(POST, Authorization)
  → free-gateway:8080   （JWT 鉴权；/api/ai/** 路由，超时放宽到 240s）
  → free-ai:8083        （SSE；Mongo 存会话；Redis 限额/单用户单流）
  → 内网 LLM 网关        （不经过浏览器，密钥不会下发前端）
```

---

## 2. 环境与鉴权

### 2.1 Base URL

| 环境 | Base URL |
| --- | --- |
| 本地 | `http://localhost:8080` |
| 其它 | 按部署的网关地址，与其它 `/api/*` 接口一致 |

请求路径**已经包含** `/api`，例如：

```text
POST {baseURL}/api/ai/chat/stream
GET  {baseURL}/api/ai/config
```

### 2.2 鉴权

所有 AI 接口都需要：

```http
Authorization: Bearer <accessToken>
```

- `accessToken` 来自 `POST /api/auth/login`（或 refresh；登录响应里字段名是 `data.token`）。
- 前端**绝不接触**上游模型密钥；密钥只在 free-ai 服务端。
- 网关会剥离客户端伪造的 `X-User-Id`，用户身份以 JWT 为准。
- CORS 由网关 `cors.allowed-origins` 控制；若浏览器报 403 且 body 为空，先查 CORS 配置。

### 2.3 统一响应信封（非 SSE 接口）

```ts
interface R<T> {
  code: number
  data: T
  message: string
}
```

- **HTTP 状态码恒为 200**，业务成败看 `code`。
- 常见 `code`：`0` 成功 / `1001` 参数错误 / `1002` 未认证 / `1003` 无权限 /
  `1100` 不存在 / `1200` 业务校验失败 / `5000` 服务端异常。
- `1002`：先刷新 token 再重试；刷新失败则登出。

---

## 3. 能力探测

页面加载或打开 AI 面板时调用，用于决定是否展示入口、展示哪些场景与限额。

```http
GET {baseURL}/api/ai/config
```

响应：

```json
{
  "code": 0,
  "data": {
    "enabled": true,
    "reason": null,
    "provider": "new-api",
    "defaultModel": "deepseek-v4-pro",
    "models": ["deepseek-v4-pro", "deepseek-v4-flash"],
    "scenes": [
      { "code": "page_generate", "name": "页面生成", "model": "deepseek-v4-pro", "jsonMode": true },
      { "code": "page_modify", "name": "页面修改", "model": "deepseek-v4-pro", "jsonMode": true }
    ],
    "stream": { "heartbeatSeconds": 15, "timeoutSeconds": 180 },
    "limits": {
      "maxInputChars": 60000,
      "maxContextBytes": 131072,
      "dailyRequests": 200,
      "dailyTokens": 2000000
    }
  },
  "message": "成功"
}
```

处理建议：

```ts
const config = await getAiConfig()
if (!config.enabled) {
  // 隐藏/禁用 AI 入口，展示 config.reason（例如“未配置 DEEPSEEK_API_KEY”）
}
```

- 该接口不返回密钥。
- `enabled=false` 时，流接口会返回 JSON `1200`。
- `limits` 是服务端当前配置，前端只用于提示，不要自己据此拦截。

---

## 4. 页面生成/修改（核心）

```http
POST {baseURL}/api/ai/chat/stream
Content-Type: application/json
Authorization: Bearer <accessToken>
```

> **不要**给请求设置 `Accept: text/event-stream`，保持 fetch 默认（`*/*`）即可。
> 这样流开始前的错误才能按 JSON 返回，而不是 406。

### 4.1 请求体

```json
{
  "conversationId": "可选；首次不传",
  "scene": "page_generate",
  "message": "生成一个设备总览页面，顶部 4 个指标卡，下面一个折线图",
  "pageId": "可选；缺省取 context.pageSchema.pageId",
  "context": {
    "pageSchema": {
      "pageId": "1001",
      "pageName": "设备总览",
      "config": {},
      "events": [],
      "apis": {},
      "variables": [],
      "elements": [],
      "elementsMap": {},
      "dicts": {},
      "version": 1
    },
    "selectedElementId": "可选；page_modify 时优先只改该元素",
    "componentCatalog": [{ "type": "Card", "name": "卡片" }],
    "schemaContract": "可选；前端补充的 schema 结构说明",
    "locale": "zh-CN"
  }
}
```

字段说明：

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `conversationId` | 否 | 不传则新建会话；**从 `meta.conversationId` 拿到后保存**，后续同一会话带上 |
| `scene` | 是 | `page_generate` / `page_modify`；必须与会话创建时的 scene 一致 |
| `message` | 是 | 用户指令；1–60000 字符 |
| `pageId` | 否 | 页面 ID；缺省从 `context.pageSchema.pageId` 取 |
| `context.pageSchema` | 是 | 当前/空白 PageSchema，必须是 JSON 对象；**用编辑器当前状态（含未保存修改）** |
| `context.selectedElementId` | 否 | 选中元素 id；`page_modify` 时传了才优先只改子树 |
| `context.componentCatalog` | 否 | 可用组件 `[{type,name}]`；传了模型应只用这些类型 |
| `context.schemaContract` | 否 | 前端补充的结构说明，作为资料；不要放密钥/隐私 |
| `context.locale` | 否 | 默认 `zh-CN`；可传 `en-US` 等 |

限制：

- `context` 序列化后 ≤ 128KB（`limits.maxContextBytes`）；超限返回 JSON `1001`。
- 会话归属/场景在配额之前校验；越权返回 `1100`，scene 不一致返回 `1200`。
- 同一用户同时只能有一条流；第二条返回 `1200 上一条 AI 请求仍在生成…`。

### 4.2 空白页模板

新页面没有内容时，必须仍上传一个合法的空模板（后端只把它当结构参考）：

```json
{
  "pageSchema": {
    "pageId": "1001",
    "pageName": "未命名页面",
    "config": {},
    "events": [],
    "apis": {},
    "variables": [],
    "elements": [],
    "elementsMap": {},
    "dicts": {},
    "version": 1
  },
  "locale": "zh-CN"
}
```

如果连 `pageName` 都没有，也至少保证 `elements` 是数组、`elementsMap` 是对象。

### 4.3 修改场景

```json
{
  "conversationId": "6adf...",
  "scene": "page_modify",
  "message": "把这个标题改成 Hello World，并换成主色",
  "pageId": "1001",
  "context": {
    "pageSchema": { "...": "当前完整页面" },
    "selectedElementId": "el_heading_1",
    "locale": "zh-CN"
  }
}
```

- 有 `selectedElementId`：模型优先只改该元素及必要子元素。
- 没有：模型按整页指令修改，但仍应保留无关部分。
- 前端仍应准备处理「模型改了预期之外的元素」；应用前可做 diff/提示。

### 4.4 请求不要做的事

- 不要在请求体里传 `model` / `temperature` / `maxTokens`：后端不接受，scene 配置为准。
- 不要传 `userId`：用户身份只认网关注入的 `X-User-Id`。
- 不要把上游 API Key 放进任何前端请求。
- 不要在 `pageSchema` / `schemaContract` 里放密钥、令牌、个人隐私——这些内容会发送给模型。

---

## 5. SSE 事件协议

### 5.1 响应头

```http
HTTP/1.1 200 OK
Content-Type: text/event-stream;charset=UTF-8
Cache-Control: no-cache, no-transform
X-Accel-Buffering: no
Connection: keep-alive
```

### 5.2 事件顺序

```text
meta → (reasoning | delta)* → ping* → done
                                 ↘ error（失败时）
```

- `meta` 一定是第一个事件。
- `ping` 每 15s 一次，只是保活，**忽略即可**。
- `done` / `error` 是终止事件，只会出现一个。
- 客户端主动断开时，服务端不发终止事件（本地按“已停止”处理）。

### 5.3 事件字段

#### `meta`

```json
{
  "conversationId": "6adf1c240a584354bf39797c",
  "userMessageId": "6adf1c240a584354bf39797d",
  "assistantMessageId": "6adf1c240a584354bf39797e",
  "scene": "page_generate",
  "model": "deepseek-v4-pro",
  "promptVersion": "398d73685970",
  "startedAt": "2026-10-26T09:23:48.923Z",
  "resultTrusted": false
}
```

- **收到后立刻保存 `conversationId`**（首次请求它就是新会话 id）。
- `assistantMessageId` 可用于把流式气泡和历史消息对应起来。
- `startedAt` 是带 `Z` 的 UTC 时间。

#### `reasoning`

```json
{ "content": "我们需要生成..." }
```

- 上游思考过程增量，可能很多、很长。
- 建议折叠展示（「思考中…」），不要拼进最终答案。
- 内容不保证完整，也不会持久化（历史接口只返回 `reasoningChars`）。

#### `delta`

```json
{ "content": "{\"pageId\":" }
```

- 最终答案增量；页面场景里是一段段 JSON 文本。
- 前端**先累积原始文本**，不要在每帧尝试 `JSON.parse`。
- 可以在 UI 上实时显示，但最终以 `done.result` 为准。

#### `ping`

```json
{}
```

- 每 15s 一次；忽略。
- 若超过约 45s 没收到任何事件（含 ping），可认为连接异常，前端可主动 abort 并提示。

#### `done`

```json
{
  "conversationId": "6adf1c240a584354bf39797c",
  "messageId": "6adf1c240a584354bf39797e",
  "finishReason": "stop",
  "content": "{\"type\":\"full\",\"schema\":{...},\"explanation\":\"...\"}",
  "result": {
    "type": "full",
    "schema": { "pageId": "1001", "elements": [], "elementsMap": {} },
    "explanation": "新增了 4 个指标卡和 1 个折线图",
    "warnings": [],
    "parseOk": true,
    "validated": false,
    "schemaBytes": 12345,
    "schemaHash": "0123456789abcdef"
  },
  "usage": {
    "promptTokens": 1506,
    "completionTokens": 1328,
    "totalTokens": 2834,
    "estimated": false
  },
  "durationMs": 25500,
  "truncated": false,
  "reasoningChars": 4551,
  "model": "deepseek-v4-pro",
  "upstreamModel": "deepseek-v4-pro"
}
```

关键字段：

| 字段 | 说明 |
| --- | --- |
| `content` | 模型原始输出文本（可能含代码围栏），仅用于调试/展示原文 |
| `result.type` | `full` 解析出 PageSchema；`raw` 解析失败，此时用 `result.content` 展示原文 |
| `result.schema` | **应用页面用这个**；`type=raw` 时不存在 |
| `result.explanation` | 给用户看的修改说明 |
| `result.warnings` | 字符串数组，非空时应提示用户 |
| `result.parseOk` | 是否成功解析出 schema |
| `result.validated` | 恒 `false`；前端必须自己校验 |
| `result.schemaBytes` / `schemaHash` | 结果大小、schema 哈希，可用于展示/去重 |
| `usage` | 本次 token 用量；`estimated=true` 表示上游未返回、按字符估算 |
| `truncated` | 结果可能不完整（`finish_reason=length` 或本地超时） |
| `finishReason` | `stop` / `length` / `timeout` 等 |
| `model` | 请求的模型 |
| `upstreamModel` | 上游实际返回的模型，可能为 `null` |

`done` 的 `usage` 是 **JSON 数字**（不是字符串），可直接算术运算。

#### `error`

```json
{
  "code": 1200,
  "message": "AI 服务繁忙，请稍后重试",
  "retryable": true,
  "conversationId": "6adf1c240a584354bf39797c",
  "assistantMessageId": "6adf1c240a584354bf39797e",
  "partial": true
}
```

| 字段 | 说明 |
| --- | --- |
| `code` | 业务码（通常是 `1200`，内部异常为 `5000`） |
| `message` | 可直接展示给用户 |
| `retryable` | 是否建议重试（429/5xx/超时/连接失败为 `true`） |
| `partial` | 已收到并保存了部分内容；可展示「已生成部分内容」 |
| `conversationId` / `assistantMessageId` | 便于刷新历史或定位消息 |

常见文案：

- `AI 服务鉴权失败，请联系管理员`（上游 401/403，不可重试）
- `AI 服务额度不足，请联系管理员`（上游 402）
- `AI 服务繁忙，请稍后重试`（上游 429/5xx，可重试）
- `AI 服务响应超时，请稍后重试`（可重试）
- `AI 服务连接失败，请稍后重试`（可重试）
- `模型输出达到长度上限，未能返回可用内容…`（`code=1200`，可缩小需求后重试）

> SSE 阶段的错误不会再变成 JSON；收到 `error` 后应按终止事件处理，不要继续等 `done`。

---

## 6. 前端流式解析示例

以下代码可直接作为 `utils/aiStream.ts` 的基础实现（框架无关）。

```ts
import type { R } from './types'

export type AiScene = 'page_generate' | 'page_modify'

export interface ChatStreamRequest {
  conversationId?: string
  scene: AiScene | string
  message: string
  pageId?: string
  context: {
    pageSchema: Record<string, unknown>
    selectedElementId?: string
    componentCatalog?: Array<{ type: string; name?: string }>
    schemaContract?: string
    locale?: string
  }
}

export interface AiMeta {
  conversationId: string
  userMessageId: string
  assistantMessageId: string
  scene: string
  model: string
  promptVersion: string
  startedAt: string
  resultTrusted: false
}

export interface AiDoneResult {
  type: 'full' | 'raw'
  schema?: Record<string, unknown>
  explanation: string
  warnings: string[]
  parseOk: boolean
  validated: false
  schemaBytes: number
  schemaHash?: string
  /** 仅 type=raw 时存在 */
  content?: string
}

export interface AiDone {
  conversationId: string
  messageId: string
  finishReason: string
  content: string
  result: AiDoneResult
  usage: {
    promptTokens: number
    completionTokens: number
    totalTokens: number
    estimated: boolean
  }
  durationMs: number
  truncated: boolean
  reasoningChars: number
  model: string
  upstreamModel: string | null
}

export interface AiStreamError {
  code: number
  message: string
  retryable: boolean
  conversationId: string
  assistantMessageId: string
  partial: boolean
}

export class AiApiError extends Error {
  constructor(public code: number, message: string) {
    super(message)
    this.name = 'AiApiError'
  }
}

export interface AiStreamHandlers {
  onMeta?: (meta: AiMeta) => void
  onReasoning?: (text: string) => void
  onDelta?: (text: string) => void
  onPing?: () => void
  onDone?: (done: AiDone) => void
  onError?: (error: AiStreamError) => void
  /** 本地主动 abort 时触发；服务端会保存 cancelled，不会发 done/error */
  onAborted?: () => void
}

interface StreamOptions {
  baseURL: string
  accessToken: string
  signal?: AbortSignal
}

export async function streamAiChat(
  request: ChatStreamRequest,
  handlers: AiStreamHandlers,
  options: StreamOptions,
): Promise<void> {
  const res = await fetch(`${options.baseURL}/api/ai/chat/stream`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${options.accessToken}`,
    },
    body: JSON.stringify(request),
    signal: options.signal,
  })

  const contentType = res.headers.get('content-type') ?? ''

  // 流开始前失败：普通 JSON R
  if (!contentType.includes('text/event-stream')) {
    const body = (await res.json().catch(() => null)) as R<unknown> | null
    if (body && body.code !== 0) throw new AiApiError(body.code, body.message)
    throw new AiApiError(5000, 'AI 服务未返回事件流')
  }

  if (!res.body) throw new AiApiError(5000, '当前浏览器不支持流式响应')

  const reader = res.body.getReader()
  const decoder = new TextDecoder('utf-8')
  let buffer = ''
  let terminal = false

  try {
    while (!terminal) {
      const { value, done } = await reader.read()
      if (done) break

      buffer += decoder.decode(value, { stream: true })
      buffer = buffer.replace(/\r\n/g, '\n')

      let boundary: number
      while ((boundary = buffer.indexOf('\n\n')) >= 0) {
        const block = buffer.slice(0, boundary)
        buffer = buffer.slice(boundary + 2)
        const parsed = parseSseBlock(block)
        if (!parsed) continue

        const data = safeJson(parsed.data)
        if (data === null) continue
        switch (parsed.event) {
          case 'meta':
            handlers.onMeta?.(data as AiMeta)
            break
          case 'reasoning':
            handlers.onReasoning?.((data as { content: string }).content)
            break
          case 'delta':
            handlers.onDelta?.((data as { content: string }).content)
            break
          case 'ping':
            handlers.onPing?.()
            break
          case 'done':
            terminal = true
            handlers.onDone?.(data as AiDone)
            break
          case 'error':
            terminal = true
            handlers.onError?.(data as AiStreamError)
            break
          default:
            // 忽略未知事件，保持向后兼容
            break
        }
      }
    }

    if (!terminal && !options.signal?.aborted) {
      throw new AiApiError(5000, 'AI 流意外中断，请重试')
    }
  } catch (error) {
    if (options.signal?.aborted) {
      handlers.onAborted?.()
      return
    }
    throw error
  } finally {
    try {
      reader.releaseLock()
    } catch {
      // ignore
    }
  }
}

function parseSseBlock(block: string): { event: string; data: string } | null {
  let event = 'message'
  const dataLines: string[] = []

  for (const line of block.split('\n')) {
    if (!line || line.startsWith(':')) continue
    if (line.startsWith('event:')) {
      event = line.slice(6).trim()
    } else if (line.startsWith('data:')) {
      dataLines.push(line.slice(5).replace(/^ /, ''))
    }
  }

  if (dataLines.length === 0) return null
  return { event, data: dataLines.join('\n') }
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}
```

### 6.1 调用示例

```ts
import { ref } from 'vue'

const controller = new AbortController()
const reasoning = ref('')
const answer = ref('')
const conversationId = ref<string>()

await streamAiChat(
  {
    conversationId: conversationId.value,
    scene: 'page_generate',
    message: userInput.value,
    context: {
      pageSchema: editorStore.currentSchema, // 当前画布，不是上一次保存的版本
      locale: 'zh-CN',
    },
  },
  {
    onMeta(meta) {
      conversationId.value = meta.conversationId
      setAssistantMessageId(meta.assistantMessageId)
    },
    onReasoning(text) {
      reasoning.value += text
    },
    onDelta(text) {
      answer.value += text
    },
    onDone(done) {
      if (!done.result.parseOk || !done.result.schema) {
        showError('AI 未返回可用的页面结构', done.result.warnings)
        return
      }
      if (done.truncated) {
        showWarning('生成结果可能不完整，请确认后再应用')
      }
      pendingSchema.value = done.result.schema
      showApplyConfirm(done.result.explanation, done.result.warnings)
    },
    onError(error) {
      showError(error.message, error.retryable ? '可重试' : undefined)
    },
    onAborted() {
      showToast('已停止生成')
    },
  },
  {
    baseURL: import.meta.env.VITE_BASE_URL,
    accessToken: authStore.accessToken,
    signal: controller.signal,
  },
)

// 用户点击“停止”
controller.abort()
```

### 6.2 性能建议

- `delta` 可能非常密集（实测一次生成有 100–220 个 delta 帧）。
  不要每帧触发整页重渲染；用 `requestAnimationFrame` / 50ms 节流批量更新文本。
- `reasoning` 可能比正文还长，UI 应限制高度并折叠。
- **只解析一次 JSON**：在 `done` 里拿 `result.schema`，不要每帧 `JSON.parse(answer)`。

---

## 7. 结果校验与应用

### 7.1 应用前必须做的事

```ts
function applyAiSchema(current: PageSchema, result: AiDoneResult) {
  if (!result.parseOk || !result.schema) {
    throw new Error('AI 未返回可用的 PageSchema')
  }

  const schema = structuredClone(result.schema) as PageSchema

  // 1) 页面 ID 以当前页面为准，避免 AI 改写/丢失
  if (current.pageId) schema.pageId = current.pageId

  // 2) 结构校验（最低要求）
  validatePageSchema(schema)

  // 3) 交给编辑器 store 替换/合并
  //    推荐先展示 diff / 预览，用户确认后再替换
  editorStore.replaceSchema(schema)

  // 4) 保存仍走 free-page 的保存接口；不要直接写数据库
  // await savePageSchema(schema)
}
```

### 7.2 最低限度校验

后端不校验以下内容，前端至少要做：

```ts
function validatePageSchema(schema: PageSchema) {
  if (!schema || typeof schema !== 'object') throw new Error('schema 不是对象')
  if (!Array.isArray(schema.elements)) throw new Error('elements 必须是数组')
  if (!schema.elementsMap || typeof schema.elementsMap !== 'object') {
    throw new Error('elementsMap 必须是对象')
  }

  const map = schema.elementsMap as Record<string, any>
  const ids = new Set<string>()

  for (const [key, element] of Object.entries(map)) {
    if (!element || typeof element !== 'object') throw new Error(`元素 ${key} 不是对象`)
    const id = element.id ?? key
    if (typeof id !== 'string' || !id) throw new Error(`元素 ${key} 缺少合法 id`)
    if (ids.has(id)) throw new Error(`元素 id 重复：${id}`)
    ids.add(id)
  }

  // 父子引用存在 + 无环
  for (const [key, element] of Object.entries(map)) {
    const children = (element as any).children
    if (Array.isArray(children)) {
      for (const childId of children) {
        if (!map[childId]) throw new Error(`元素 ${key} 引用了不存在的子元素 ${childId}`)
      }
    }
  }
  assertNoCycle(map)

  // 根节点必须在 map 中
  for (const root of schema.elements as any[]) {
    const id = root?.id
    if (!id || !map[id]) throw new Error(`根元素 ${id ?? '(无 id)'} 不在 elementsMap 中`)
  }
}

function assertNoCycle(map: Record<string, any>) {
  const visiting = new Set<string>()
  const visited = new Set<string>()

  const visit = (id: string) => {
    if (visiting.has(id)) throw new Error(`元素树存在环：${id}`)
    if (visited.has(id)) return
    visiting.add(id)
    const node = map[id]
    if (node && Array.isArray(node.children)) {
      for (const childId of node.children) visit(String(childId))
    }
    visiting.delete(id)
    visited.add(id)
  }

  for (const id of Object.keys(map)) visit(id)
}
```

### 7.3 组件类型校验

如果请求里传了 `componentCatalog`，模型应只使用目录中的 `type`。前端可进一步校验：

```ts
function validateComponentTypes(
  schema: PageSchema,
  componentCatalog?: Array<{ type: string; name?: string }>,
) {
  const allowed = new Set((componentCatalog ?? []).map(item => item.type))
  if (allowed.size === 0) return

  for (const element of Object.values(schema.elementsMap as Record<string, any>)) {
    if (element.type && !allowed.has(element.type)) {
      // 不要直接崩溃：提示用户/选择忽略或让用户确认
      console.warn('AI 使用了目录之外的组件类型', element.type)
    }
  }
}
```

### 7.4 应用策略

- **推荐**：先展示「AI 修改预览 / diff」，用户点「应用」后再替换画布，最后走正常保存。
- 若直接替换：保留当前 `pageId`、页面级 `apis/variables/dicts` 等 AI 可能误改的字段（按产品策略）。
- `truncated=true` 或 `parseOk=false` 时**不要自动应用**。
- `result.warnings` 非空时要在 UI 上展示。
- 保存仍调用 free-page 的 `POST /api/pages/saveSchema`（或现有保存流程），AI 服务不写页面。

---

## 8. 会话历史

### 8.1 会话列表

```http
POST {baseURL}/api/ai/conversations/list
```

请求体（可选，全部字段可省略）：

```json
{ "page": 1, "pageSize": 20, "scene": "page_generate", "pageId": "1001" }
```

响应：

```json
{
  "code": 0,
  "data": {
    "list": [
      {
        "id": "6adf1c240a584354bf39797c",
        "title": "生成一个设备总览页面",
        "scene": "page_generate",
        "pageId": "1001",
        "lastMessagePreview": "新增了 4 个指标卡和 1 个折线图",
        "messageCount": 4,
        "promptTokens": 3000,
        "completionTokens": 2500,
        "totalTokens": 5500,
        "createdAt": "2026-10-26T17:19:47.118",
        "updatedAt": "2026-10-26T17:20:12.715",
        "lastMessageAt": "2026-10-26T17:20:12.715"
      }
    ],
    "total": 1
  },
  "message": "成功"
}
```

- 只返回当前登录用户的会话，按 `lastMessageAt` 倒序。
- `pageSize` 最大 100，默认 20。

### 8.2 会话详情

```http
GET {baseURL}/api/ai/conversations/detail?id=<conversationId>
```

响应：

```json
{
  "code": 0,
  "data": {
    "conversation": { "...": "同列表项" },
    "messages": [
      {
        "id": "6adf...",
        "role": "user",
        "scene": "page_generate",
        "content": "生成一个设备总览页面",
        "explanation": null,
        "status": "final",
        "model": "deepseek-v4-pro",
        "upstreamModel": null,
        "promptVersion": "398d73685970",
        "finishReason": null,
        "promptTokens": 0,
        "completionTokens": 0,
        "totalTokens": 0,
        "usageEstimated": false,
        "schemaHash": null,
        "resultSchemaBytes": 0,
        "resultType": null,
        "truncated": false,
        "reasoningChars": 0,
        "errorCode": null,
        "errorMessage": null,
        "createdAt": "2026-10-26T17:19:47.118",
        "completedAt": null
      },
      {
        "id": "6adf...",
        "role": "assistant",
        "content": "{\"type\":\"full\",\"schema\":{...}}",
        "explanation": "新增了 4 个指标卡和 1 个折线图",
        "status": "final",
        "resultType": "full",
        "schemaHash": "0123456789abcdef",
        "totalTokens": 2834,
        "truncated": false,
        "reasoningChars": 4551,
        "createdAt": "2026-10-26T17:19:47.118",
        "completedAt": "2026-10-26T17:20:12.715"
      }
    ],
    "hasMore": false
  },
  "message": "成功"
}
```

要点：

- 只返回**最近 200 条**消息（时间正序）。`hasMore=true` 表示还有更早消息，
  **当前没有“加载更早消息”的接口**，前端只能提示“仅显示最近 200 条”。
- assistant 的 `content` 是模型原始输出；要还原 schema，需要自己解析：

```ts
function extractSchemaFromHistory(message: AiMessage): PageSchema | null {
  if (message.role !== 'assistant' || message.status !== 'final' || !message.content) return null
  try {
    const root = JSON.parse(message.content)
    if (root?.schema && typeof root.schema === 'object') return root.schema
    if (root?.elements || root?.elementsMap) return root
  } catch {
    // 非 JSON，忽略
  }
  return null
}
```

- `status`：`final` / `failed` / `cancelled`。
- `resultType`：`full` / `raw`，失败的 assistant 可能为 `null`。
- 历史 assistant 不返回 `result` 对象，只有 `content` / `explanation` / `schemaHash`。
- **时间字段**（`createdAt` / `updatedAt` / `lastMessageAt` / `completedAt`）是服务器本地时间，
  不带时区（形如 `2026-10-26T17:20:12.715`）；SSE 的 `startedAt` 才是带 `Z` 的 UTC。
  跨时区展示时要注意，不要直接当 UTC 解析。

### 8.3 改名 / 删除

```http
POST {baseURL}/api/ai/conversations/rename
{ "id": "6adf...", "title": "设备总览页生成" }
```

```http
POST {baseURL}/api/ai/conversations/delete
{ "id": "6adf..." }
```

- 标题最长 100 字。
- 删除是软删；消息保留但不再可访问（详情返回 `1100`）。
- 两个接口成功时 `data` 为 `null`，只判断 `code === 0`。

---

## 9. 错误处理与重试

### 9.1 两个阶段

| 阶段 | 表现 | 处理 |
| --- | --- | --- |
| 发出 `meta` 之前 | `Content-Type: application/json`，body 是 `R` | 按 `code` 处理；**请求未产生用户消息**，可安全重试 |
| 发出 `meta` 之后 | SSE `error` 事件 | 展示 `message`；用户消息已保存，重试会产生一条新的用户消息 |

### 9.2 错误分类

| `code` | 场景 | 前端动作 |
| --- | --- | --- |
| `1001` | 参数/上下文超限 | 提示 `message`，修正输入 |
| `1002` | 未认证/token 过期 | 刷新 token 后重试一次；失败则登出 |
| `1100` | 会话不存在/非本人 | 清空当前 `conversationId`，按新会话重试 |
| `1200` | AI 未启用/配额/单流锁/上游繁忙 | 展示 `message`；`retryable` 为 true 时可重试 |
| `5000` | 服务端内部异常 | 提示稍后重试 |

> 1002 的刷新逻辑：AI 接口没有 `/api/auth/exchange` 那种双语义，直接按“token 过期”处理即可。

### 9.3 重试注意

- **流开始前失败**：`meta` 没到，后端未保存用户消息，可以直接用同一请求体重试。
- **流开始后失败**（收到 `meta` 或部分 `delta` 后）：
  - 用户消息已经写入 Mongo；
  - 用同样的 `message` 重试，会在历史里多出一条用户消息；
  - 建议 UI 上把「重试」实现为：沿用 `conversationId`，提示用户“将重新发送同一指令”，
    或在重试时让用户编辑指令再发送。
- 后端没有幂等键/请求去重，前端不要自动无限重连。
- `partial=true` 时可将已收到的内容展示为“已生成部分”，并提供“重新生成”而不是“继续”。

### 9.4 停止生成

```ts
controller.abort()
```

- 服务端会：停止上游、保存 `cancelled` + 已收到的部分内容、释放配额锁。
- 前端不会收到 `done` / `error`；本地按“已停止”处理。
- 停止后 `conversationId` 仍然有效，可刷新历史或继续提问。
- 不要因为 `AbortError` 弹“请求失败”。

---

## 10. 状态机与 UI 建议

```text
idle
  └─(用户发送)─→ preparing
                   ├─(JSON 错误)─→ failed（保留输入，可重试）
                   └─(meta)──────→ streaming
                                     ├─(delta)─→ streaming（累积正文）
                                     ├─(error)─→ failed（保留 partial）
                                     ├─(done)──→ completed
                                     └─(abort)─→ cancelled
```

建议：

1. **流式期间禁用发送按钮**：后端单用户只允许一条流，前端应避免自造 `1200`。
2. **把 `meta` 的 `assistantMessageId` 作为气泡 id**，完成后用历史接口刷新也不会重复。
3. `reasoning` 折叠展示，默认不展开；不要混入正文。
4. `done.result.warnings` 用 warning 样式逐条展示。
5. `truncated=true` 时禁止“一键应用”，让用户确认或缩小需求重试。
6. `parseOk=false` 时展示 `result.content` 原文（`type=raw`）或直接提示重试。
7. 显示 token 用量/耗时可选，数据来自 `done.usage` / `done.durationMs`。
8. 会话列表按 `lastMessageAt` 倒序；新建会话后把 `meta.conversationId` 插入列表或重新拉取。
9. `page_modify` 时在输入框上展示“将修改选中元素：xxx”，避免用户误解。
10. 切换页面时：要么新建会话，要么继续同一会话并传新的 `pageId`（后端会更新会话的 pageId）。

---

## 11. curl 联调示例

> 先把 `TOKEN` 换成登录返回的 accessToken。

### 11.1 登录

```bash
curl -s -X POST http://localhost:8080/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"admin","password":"admin123"}'
```

### 11.2 探测

```bash
curl -s http://localhost:8080/api/ai/config \
  -H "Authorization: Bearer $TOKEN"
```

### 11.3 页面生成（SSE）

```bash
curl -N -X POST http://localhost:8080/api/ai/chat/stream \
  -H 'Content-Type: application/json' \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "scene": "page_generate",
    "message": "生成一个只有标题的页面",
    "context": {
      "pageSchema": {
        "pageId": "1",
        "pageName": "测试",
        "config": {},
        "events": [],
        "apis": {},
        "variables": [],
        "elements": [],
        "elementsMap": {},
        "dicts": {},
        "version": 1
      },
      "locale": "zh-CN"
    }
  }'
```

### 11.4 页面修改（选中元素）

```bash
curl -N -X POST http://localhost:8080/api/ai/chat/stream \
  -H 'Content-Type: application/json' \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "conversationId": "<上一步 meta.conversationId>",
    "scene": "page_modify",
    "pageId": "1",
    "message": "把标题改成 Hello World",
    "context": {
      "pageSchema": { "...": "当前完整页面" },
      "selectedElementId": "el_heading_1",
      "locale": "zh-CN"
    }
  }'
```

### 11.5 会话列表 / 详情

```bash
curl -s -X POST http://localhost:8080/api/ai/conversations/list \
  -H 'Content-Type: application/json' \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"page":1,"pageSize":20}'

curl -s "http://localhost:8080/api/ai/conversations/detail?id=<conversationId>" \
  -H "Authorization: Bearer $TOKEN"
```

> Swagger / Knife4j 对 SSE 的展示不完整（会等整条流结束或只显示为字符串），
> 联调流式请用 curl 或前端 fetch。

---

## 12. 常见坑

| # | 坑 | 正确做法 |
| --- | --- | --- |
| 1 | 用 `EventSource` 调接口 | 用 `fetch` + `ReadableStream`，才能 POST + Bearer |
| 2 | 只看 HTTP 状态码 | HTTP 恒 200；看 body 的 `code` / SSE 的 `error.code` |
| 3 | 不检查 `Content-Type` 就 `res.json()` | 先判断 `text/event-stream`，否则按 `R` 解析 |
| 4 | 每帧 `JSON.parse(delta 拼接)` | 只在 `done` 解析 `result.schema` |
| 5 | 把 `done.content` 当页面 | 用 `done.result.schema`（`type=raw` 时没有） |
| 6 | 不校验就替换画布 | 至少校验 `elements` / `elementsMap` / id 唯一 / 父子引用 / 无环 |
| 7 | 用 `truncated=true` 的结果直接保存 | 提示不完整，让用户确认或重试 |
| 8 | 重试时重复插入用户气泡 | 后端会再存一条用户消息；UI 需去重或提示 |
| 9 | 把 `conversationId` 丢了 | 收到 `meta` 立刻保存，后续请求带上 |
| 10 | 切换页面后继续用旧会话但不传新 `pageId` | 传新的 `pageId` 或新建会话 |
| 11 | 流式期间允许再次发送 | 后端单用户单流，第二条会 `1200`；前端禁用按钮 |
| 12 | 设置很短的客户端超时 | 后端流最长 180s；不要低于这个值 |
| 13 | 外部 Nginx 开启缓冲/压缩 | 需要 `proxy_buffering off`，否则会一次性收到整包 |
| 14 | 把 `1002` 当业务错误展示 | 触发 token 刷新并重试一次 |
| 15 | 把历史时间当 UTC | 会话接口时间是服务器本地时间，无时区 |
| 16 | 把 `pageId`/`conversationId` 用 `parseInt` | 都是字符串；雪花 id 超过 JS 安全整数 |
| 17 | 在 `pageSchema` / `message` 里放密钥 | 内容会发送到模型；禁止放敏感信息 |
| 18 | 把 AI 返回的 props 直接 `v-html` | AI 输出不可信；渲染前按组件规则转义/白名单 |

---

## 13. TypeScript 类型参考

```ts
export interface R<T> {
  code: number
  data: T
  message: string
}

export interface PageSchema {
  pageId?: string
  pageName?: string
  config?: Record<string, unknown>
  events?: unknown[]
  apis?: Record<string, unknown>
  variables?: unknown[]
  elements: unknown[]
  elementsMap: Record<string, unknown>
  dicts?: Record<string, unknown>
  version?: number
  [key: string]: unknown
}

export interface PageResult<T> {
  list: T[]
  total: number
}

export interface AiConfigScene {
  code: 'page_generate' | 'page_modify' | string
  name: string
  model: string
  jsonMode: boolean
}

export interface AiConfig {
  enabled: boolean
  reason: string | null
  provider: string
  defaultModel: string
  models: string[]
  scenes: AiConfigScene[]
  stream: { heartbeatSeconds: number; timeoutSeconds: number }
  limits: {
    maxInputChars: number
    maxContextBytes: number
    dailyRequests: number
    dailyTokens: number
  }
}

export interface Conversation {
  id: string
  title: string
  scene: string
  pageId: string | null
  lastMessagePreview: string
  messageCount: number
  promptTokens: number
  completionTokens: number
  totalTokens: number
  createdAt: string
  updatedAt: string
  lastMessageAt: string
}

export interface AiMessage {
  id: string
  role: 'user' | 'assistant'
  scene: string
  content: string
  explanation: string | null
  status: 'final' | 'failed' | 'cancelled'
  model: string | null
  upstreamModel: string | null
  promptVersion: string | null
  finishReason: string | null
  promptTokens: number
  completionTokens: number
  totalTokens: number
  usageEstimated: boolean
  schemaHash: string | null
  resultSchemaBytes: number
  resultType: 'full' | 'raw' | null
  truncated: boolean
  reasoningChars: number
  errorCode: number | null
  errorMessage: string | null
  createdAt: string
  completedAt: string | null
}

export interface ConversationDetail {
  conversation: Conversation
  messages: AiMessage[]
  hasMore: boolean
}
```

---

## 14. 前端已接入、待后端开通的场景

前端按 `/ai/config` 的 `scenes` 探测场景：**命中即启用入口，未命中只展示禁用原因与当前可用场景**，不会发送未注册的 `scene`。
下面这些场景的 UI、context 组装与结果解析已经就绪，后端按表中编码注册后即可使用（`code` 任一即可，匹配时忽略大小写）。

| 场景 | 前端入口 | 认可的 `code` | context 关键字段 | 期望输出（`result.schema` 或正文 JSON） |
| --- | --- | --- | --- | --- |
| 接口配置生成 | 左栏「页面接口」→ 星标按钮（新增数据源） | `api_generate`、`api_draft_generate`、`api_definition_generate`、`datasource_generate`、`interface_generate` | `apiDraftSchema`（规则/示例）、`currentApi`（新增时为空）、`pageVariables` | `{ api: { name, method, url, description, useMock, requestArgs[], contract{ responseData[], pagination } }, explanation }` |
| 组件结构生成 | 表格列配置 / 图表系列配置 | `structure_generate`、`component_structure_generate`、`table_columns_generate`、`chart_grids_generate`、`columns_generate` | `structureSchema`（`target` 为 `table`/`chart`）、`current`、`sample{knownKeys, rows}`、`responseContract` | 表格：`{ columns: [{ field, title, type, width, visible, align }] }`；图表：`{ grids: [{ title, unit, axis, data[] }] }` |
| Mock 数据生成 | 接口弹框 → Mock 页签 | `mock_generate`、`mock_data_generate`、`fake_data_generate` | `mockSchema`、`api`、`requestArgs`、`responseContract`、`pagination`、`currentMock`、`sample` | 对象或数组（直接是 Mock 数据本体；允许外层 `mockData` / `data` 包装，前端会剥离） |
| 文案生成 | 左栏「页面大纲」→ 星标按钮 | `copy_generate`、`copywriting_generate`、`label_generate`、`wording_generate` | `copySchema`、`pageName`、`targets[{ targetId, elementId, elementType, elementName, path, field, current }]` | `{ items: [{ targetId, value }], explanation }`；`targetId` 必须取自输入 |
| 事件动作生成 | 右栏「事件」→ 事件卡片星标按钮 | `action_generate`、`event_action_generate`、`actions_generate`、`event_flow_generate` | `actionSchema`（规则/示例/`actionTypes`）、`element`、`event{ eventName, label }`、`currentActions`、`apis[{ apiId, name, method, url, args[] }]`、`variables[{ name, type, defaultValue }]` | `{ actions: [{ type, params, continueOnError? }], explanation }`；`type` 限于 `callApi`/`refresh`/`message`/`resetVariable`，`apiId` 必须取自输入 |
| 变量生成 | 左栏「页面变量」→ 星标按钮 | `variable_generate`、`variables_generate`、`page_variable_generate` | `variableSchema`（规则/示例/`variableTypes`）、`pageName`、`existingVariables[{ name, type, defaultValue }]`、`fields[{ field, label, elementType, elementName }]` | `{ variables: [{ name, type, defaultValue, description }], explanation }`；`name` 只能是字母/数字/下划线且不以数字开头，`type` 限于 `string`/`number`/`boolean`/`object` |
| 字典生成 | 左栏「页面字典」→ 星标按钮 | `dict_generate`、`dicts_generate`、`dictionary_generate`、`dict_items_generate` | `dictSchema`（规则/示例）、`pageName`、`existingDicts[{ dictType, dictTypeName, itemCount }]`、`fields[{ field, label, elementType, elementName }]` | `{ dicts: [{ dictType, dictTypeName, description?, items: [{ code, label }] }], explanation }`；`dictType` 为英文蛇形编码，`code` 不重复 |
| 契约补全 | 接口弹框 → 契约页签 → 星标按钮 | `contract_generate`、`contract_complete`、`contract_completion`、`api_contract_generate` | `contractSchema`（规则/示例）、`pageName`、`api{ name, method, url, description }`、`responseIsArray`、`paths[{ path, type, description? }]`、`sample`（截断的响应样例） | `{ notes: [{ path, description, enum? }], pagination?: { listField, totalField }, explanation }`；`path` 必须取自 `paths`（数组元素写作 `list[].field`），只补空白描述 |
| 页面诊断 | 「页面体检」→ 检查 / 运行自检 → AI 诊断 | `page_diagnose`、`diagnose`、`page_check_diagnose`、`inspection_diagnose`、`health_diagnose` | `diagnoseSchema`、`page`、`metrics`、`issues[{ issueId, severity, category, title, detail, elementId }]`、`runtime{ requests[] }` | `{ summary, findings: [{ issueId, severity, title, cause, fix }] }` |
| 样式集生成（管理端） | 「样式集管理」→ 列表头部星标按钮 | `style_generate`、`style_set_generate`、`style-set-generate`、`styleset_generate`、`theme_generate` | `styleSetSchema`（词表/规则/示例）、`currentStyleSet` | `{ name, description, code?, mode, tokens{ --xxx: value } }`；`tokens` 的 key 必须取自词表 |

约定：

- 这些场景都要求 `jsonMode: true`；前端解析时会剥代码围栏，并容忍正文里混杂说明文字。
- 请求体除 `scene` / `message` / `context` 外不需要额外参数；`message` 可能是用户补充的现象描述，也可能是前端给的默认指令。
- 输出里的 id（`issueId` / `targetId` / `elementId`）一律按不可信处理：对不上的条目会被丢弃或在 UI 上标记「需确认」。
- 例外：**事件动作生成不做事后兜底**，正文里没有可解析的 JSON 或动作全部对不上页面接口/变量时直接报错，不会退化成纯文本摘要。
- 契约补全是**合并**而不是替换：`notes` 的 `path` 必须命中现有契约字段树，已有描述不覆盖；没有命中任何字段时整体报错。

---

## 15. 前端模块结构与两种交互形态

AI 相关代码集中在 `packages/ai`（可复用）与 `apps/*/src/ai`（应用接线）。全站只保留**两种**交互形态，新增 AI 能力时先选形态，不要再另起弹框。

### 15.1 形态 A：AI 助手（多轮对话）

- 组件：`AiChat` / `AiChatPanel`（`packages/ai/src/chat/`）；编辑器弹框为 `apps/editor/src/ai/assistant/AiAssistantDialog.tsx`。
- 适用：整页生成/修改、需要交代背景、需要多轮往返的任务。
- 能力：会话历史、页面级结果校验与应用（`apps/editor/src/ai/applyScope.ts`）。

### 15.2 形态 B：轻量助手（贴着当前内容）

- 组件：`AiInlineAssistant`（`packages/ai/src/assistant/`）：贴着触发按钮展开的 popover，**描述 → 流式生成 → 预览 → 应用**，不承接会话历史。
- 适用：某个表单/列表/字段的一次性生成（接口配置、Mock、列配置、文案、变量、字典、事件动作、契约描述、页面诊断、样式集）。
- 行为约定：
  - 触发入口统一为图标按钮 `<RenderIcon icon="lucide:sparkles" size={13} />`，文案放 `title` / `ElTooltip`；入口贴着被生成内容所在的工具栏（列表面板、事件卡片、弹框页签）。
  - 结果默认按 JSON 预览；结构化展示（诊断结果、样式集 token）用 `result` 插槽替换。
  - `applyLabel` 为空时不显示「应用」按钮（诊断这类只读场景）。
  - `blockedReason` 用于外部前置条件（如「没有问题需要诊断」），优先于场景探测。
  - 打开时自动探测 `/ai/config`；场景未注册时入口保留、按钮禁用并给出原因。

### 15.3 代码分层

| 位置 | 职责 |
| --- | --- |
| `packages/ai/src/stream/` | SSE 传输（fetch + ReadableStream）、错误类型 |
| `packages/ai/src/assistant/` | 轻量助手组件、`useAiGenerate` 编排、运行环境注入（`configureAiRuntime`） |
| `packages/ai/src/chat/` | 多轮对话组件（AiChat / AiChatPanel / Markdown 渲染） |
| `packages/ai/src/drafts/` | 各场景的 context 投影与模型输出归一（纯函数，可单测） |
| `packages/ai/src/scenes.ts` | 场景匹配规则（`code` 白名单 + 正则兜底） |
| `apps/editor/src/ai/` | 编辑器专有：页面 schema 校验、组件目录、局部应用、AI 助手业务接线 |
| `apps/admin/src/views/stylesets/` | 管理端样式集生成（预览与表单接线） |

`packages/ai` 不直接依赖任何一端的 `src/api`：能力探测与流式鉴权由应用入口注入：

```ts
import { configureAiRuntime } from '@free-code/ai/assistant';

configureAiRuntime({
  fetchConfig: getAiConfigApi,   // GET /ai/config
  accessToken: getAccessToken,   // 流式请求的 Authorization
  apiBaseURL: import.meta.env.VITE_BASE_URL || '/api',
});
```

`drafts/` 的每个场景都导出 `build*Context` / `parse*Draft`，新场景照此实现后，用 `AiInlineAssistant` 接上即可。

---

## 附：后端接口一览

| 方法 | 路径 | 返回 |
| --- | --- | --- |
| `GET` | `/api/ai/config` | `R<AiConfig>` |
| `POST` | `/api/ai/chat/stream` | `text/event-stream`（流前错误为 `R`） |
| `POST` | `/api/ai/conversations/list` | `R<PageResult<Conversation>>` |
| `GET` | `/api/ai/conversations/detail?id=` | `R<ConversationDetail>` |
| `POST` | `/api/ai/conversations/rename` | `R<null>` |
| `POST` | `/api/ai/conversations/delete` | `R<null>` |

完整的机器可读契约见 `docs/openapi/free-code-api.json`（分组：`AI 助手` / `AI 会话`）。
