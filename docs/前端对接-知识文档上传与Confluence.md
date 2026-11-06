# 前端对接：知识文档上传与 Confluence 导入（P2）

> 2026-11-06 · 范围：**free-knowledge 文档来源解析**（Markdown / TXT / PDF / DOCX / Confluence）。
>
> 接口契约以代码和 `docs/openapi/free-code-api.json` 为准；本文只列变化点，未提到的接口保持原样。
> 后端实现、解析规则、配置与迁移见 [`知识文档上传与Confluence导入.md`](./知识文档上传与Confluence导入.md)。

## 0. 一页速览

| #   | 页面 / 场景                    | 要改什么                                                                                                   | 必改         |
| --- | ------------------------------ | ---------------------------------------------------------------------------------------------------------- | ------------ |
| 1   | 文档管理 · 列表                | 新增来源展示（`sourceRef` / `sourceSpace` / `sourceVersion`）；需要隐藏归档文档时显式传 `status: "active"` | 建议         |
| 2   | 文档管理 · 上传                | 新接口 `POST /api/knowledge/documents/upload`，`multipart/form-data`（part 名 `file`）                     | ✅           |
| 3   | 文档管理 · 手动导入            | 旧 `POST /documents/import` 契约不变；响应多 `sourceType/sourceRef/sourceVersion/unchanged`                | 建议         |
| 4   | 文档管理 · Confluence 单页导入 | 新接口 `POST /documents/confluence/import`                                                                 | ✅（若接入） |
| 5   | 文档管理 · Confluence 空间同步 | 新接口 `POST /documents/confluence/sync`，同步长请求                                                       | ✅（若接入） |
| 6   | 导入结果提示                   | `unchanged=true` 要提示「内容未变化，未创建新版本」，不能当成新建成功                                      | ✅           |
| 7   | 任务 / 操作记录                | 新增 `jobType=confluence_sync`，`stage=synced / synced_partial`                                            | 建议         |
| 8   | TS 类型                        | 按 §9 增补 `ImportResultVO`、`ConfluenceSyncResultVO` 与文档来源字段                                       | ✅           |
| 9   | OpenAPI 快照                   | 已重新导出，含 knowledge 全部接口（`/internal/**`、`/health` 不导出）                                      | 参考         |

**兼容性**：旧的 `POST /api/knowledge/documents/import`（JSON `contentMd`）完全不变，只新增响应字段；
`documents/list`、`documents/detail` 也只新增字段，不删不改既有字段。前端可以分批接。

---

## 1. 通用约定（与现有接口一致）

- 除 `documents/detail` 是 `GET ?id=` 外，本文接口都是 `POST`，**路径上不带参数**，参数放 body。
- 统一响应 `R<T> = { code, data, message }`；**HTTP 状态码恒为 200**，成败看 `code`。
- 需要网关注入的 `Authorization: Bearer <access token>`；`/api/knowledge/**` 必须登录。
- 雪花 ID（`documentId`、`moduleId`、`jobId` 等）在 JSON 里是**字符串**，不要用 `number`。
- 时间字段格式 `yyyy-MM-dd HH:mm:ss`（北京时间）。

---

## 2. 文件上传

### 2.1 请求

`POST /api/knowledge/documents/upload`
`Content-Type: multipart/form-data`（由浏览器 / `FormData` 自动生成，**不要手动设置**）

| part          | 类型             | 必填 | 说明                                                                               |
| ------------- | ---------------- | ---- | ---------------------------------------------------------------------------------- |
| `file`        | File             | 是   | part 名必须是 `file`，单文件。支持 `.md` / `.markdown` / `.txt` / `.pdf` / `.docx` |
| `documentId`  | string           | 否   | 追加版本到已有文档；传了就必须存在，否则 1100                                      |
| `title`       | string           | 否   | 缺省顺序见下                                                                       |
| `moduleId`    | string           | 否   | 归属模块；不传表示全局                                                             |
| `docType`     | string           | 否   | `requirement` / `design` / `metric` / `other`，缺省 `other`                        |
| `sensitivity` | string           | 否   | `public` / `internal` / `confidential`，缺省 `internal`                            |
| `tags`        | string（可重复） | 否   | 重复 part 或逗号分隔（`,` / `，` 都支持）；不传时：新建为 `[]`，更新**保留原标签** |

`title` 缺省顺序：解析器给出的标题线索（PDF 大标题 / DOCX 标题样式 / Markdown 一级标题）
→ 文件名去扩展名 → 已有文档标题（传了 `documentId` 时）→ `未命名文档`。

限制：

- 单文件上限默认 **50MB**（`knowledge.upload.max-file-bytes`），请求体上限 55MB；网关缓冲 60MB。
  超限返回 1001「文件超过上限 50MB」，不是 5000。
- **不支持 `.doc`**，返回 1001「不支持旧版 .doc 文件，请另存为 .docx 后重试」。
- 扩展名与文件内容必须一致（magic bytes 校验），伪装扩展名返回 1001。
- **不做 OCR**：扫描版 PDF 没有文本层时，会返回 1200「未提取到正文（可能是扫描件）」。
- 上传只保存转换后的 Markdown，原始文件不落库、不落盘；前端不需要再做一次 Markdown 转换。

### 2.2 响应 `R<ImportResultVO>`

| 字段            | 类型           | 说明                                                                      |
| --------------- | -------------- | ------------------------------------------------------------------------- |
| `documentId`    | string         | 文档 ID                                                                   |
| `code`          | string         | 文档编码 `DOC-{id}`                                                       |
| `version`       | number         | 入库后的当前版本号；`unchanged=true` 时是**原版本号**                     |
| `charCount`     | number         | 本次版本正文字符数                                                        |
| `headingCount`  | number         | 标题数                                                                    |
| `chunkCount`    | number         | 切块数                                                                    |
| `ingestStatus`  | string         | `pending` / `chunked` / `embedded` / `failed`（同步返回通常是 `chunked`） |
| `errorMessage`  | string \| null | 失败原因，成功为 `null`                                                   |
| `sourceType`    | string         | 上传固定为 `upload`                                                       |
| `sourceRef`     | string         | 净化后的原始文件名（最长 255）                                            |
| `sourceVersion` | string         | 文件 SHA-256 前 16 位                                                     |
| `unchanged`     | boolean        | 内容 hash 未变、未创建新版本时为 `true`（见 2.3）                         |

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "documentId": "1856237412345678901",
    "code": "DOC-1856237412345678901",
    "version": 3,
    "charCount": 18342,
    "headingCount": 27,
    "chunkCount": 96,
    "ingestStatus": "chunked",
    "errorMessage": null,
    "sourceType": "upload",
    "sourceRef": "需求说明书.pdf",
    "sourceVersion": "9f2c1a7b3d4e5f60",
    "unchanged": false
  }
}
```

响应里**没有** `title` / `tags` / `moduleId` 等完整文档信息，需要展示时请刷新列表或 `GET /documents/detail?id=`。

### 2.3 `unchanged` 与版本语义（重要）

- 只有**传了 `documentId`** 且转换后的 Markdown 与已有版本的 `contentHash` 一致时，才返回 `unchanged=true`：
  - 不创建新版本、不重新切块、不记 `ingest` 任务；
  - 标题与来源追踪字段仍会被更新；
  - 返回的 `version` 是已有版本号。
- **不传 `documentId` 时永远新建文档**，不会按文件名去重——同一个文件重复上传会得到两个文档。
  产品上「重新上传 / 更新文档」必须把 `documentId` 带上。
- 内容 hash 包含解析器版本与切块参数：后端升级解析规则后，同一份文件可能产生新版本（`unchanged=false`），属于预期。
- 判定是「整个内容完全相同」，不是「页面版本号相同」；Confluence 空间同步里的 `unchanged` 也遵循这个语义。

### 2.4 代码示例（fetch）

```ts
interface UploadForm {
  documentId?: string;
  title?: string;
  moduleId?: string;
  docType?: string;
  sensitivity?: string;
  tags?: string[];
}

export async function uploadDocument(file: File, form: UploadForm = {}) {
  const fd = new FormData();
  fd.append('file', file);
  for (const key of ['documentId', 'title', 'moduleId', 'docType', 'sensitivity'] as const) {
    const value = form[key];
    if (value != null && value !== '') fd.append(key, value);
  }
  for (const tag of form.tags ?? []) fd.append('tags', tag);

  const res = await fetch('/api/knowledge/documents/upload', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` }, // 不要设置 Content-Type
    body: fd,
  });
  const body = await res.json();
  if (body.code !== 0) throw new Error(body.message || '上传失败');
  return body.data as ImportResultVO;
}
```

如果需要上传进度条，`fetch` 拿不到进度，改用 `XMLHttpRequest.upload.onprogress`（同样不要手动设置 `Content-Type`）。

### 2.5 上传成功之后

- `ingestStatus=chunked` 表示正文已切块入库，**向量化是异步的**：由定时任务每 5 分钟增量补齐，
  或管理员手动 `POST /api/knowledge/embedding/rebuild`。前端不要在上传后立刻轮询 `hybrid` 检索结果。
- 文档默认状态 `active`，`ownerId/ownerName` 取登录用户。

---

## 3. Confluence 单页导入

`POST /api/knowledge/documents/confluence/import`，JSON：

| 字段          | 类型     | 必填                | 说明                                       |
| ------------- | -------- | ------------------- | ------------------------------------------ |
| `pageUrl`     | string   | 与 `pageId` 二选一  | 支持 `/pages/{id}/Title` 与 `?pageId={id}` |
| `pageId`      | string   | 与 `pageUrl` 二选一 | 纯数字，1–32 位                            |
| `moduleId`    | string   | 否                  | 同上传                                     |
| `docType`     | string   | 否                  | 同上传                                     |
| `tags`        | string[] | 否                  | 同上传                                     |
| `sensitivity` | string   | 否                  | 同上传                                     |

```json
{
  "pageUrl": "https://confluence.example.com/pages/123456/Requirement",
  "moduleId": "100",
  "docType": "requirement",
  "tags": ["需求"],
  "sensitivity": "internal"
}
```

行为与限制：

- `pageUrl` **只用来提取 pageId**；后端始终请求配置的 `knowledge.confluence.base-url`。
  因此 `pageUrl` 的 host 必须在该白名单内，否则 1001「pageUrl host 不在白名单内」。
  页面上不要做「任意 URL 都能导入」的输入框，最好只提供按 pageId / 粘贴本空间链接两种方式。
- 标题取 Confluence 页面标题；正文为空返回 1200。
- 按 `sourceType=confluence + sourceRef=pageId` 定位已有文档：已存在则追加版本，不存在则新建。
- 响应同样是 `ImportResultVO`，`sourceType=confluence`、`sourceRef=pageId`、
  `sourceSpace=spaceKey`、`sourceVersion=页面版本号`；内容未变时 `unchanged=true`。
- **Confluence 未启用 / 未配置**（base-url、token、host-allowlist）统一返回 **1200**，
  message 类似「Confluence 未启用」「Confluence 未配置 base-url」「Confluence 未配置 host-allowlist（启用时必须显式配置）」。
  前端应把这类 1200 当作「功能不可用」，隐藏或禁用入口，而不是提示用户重试。
- 上游 401/403/404/超时同样是 1200，文案是脱敏后的安全提示，不含 token 与响应体。

---

## 4. Confluence 空间同步

`POST /api/knowledge/documents/confluence/sync`，JSON：

| 字段                                            | 类型    | 必填 | 说明                                                                                           |
| ----------------------------------------------- | ------- | ---- | ---------------------------------------------------------------------------------------------- |
| `spaceKey`                                      | string  | 是   | 1–64 位，`[A-Za-z0-9_~.-]`                                                                     |
| `label`                                         | string  | 否   | 只同步带该 label 的页面；≤255，不含控制字符                                                    |
| `limit`                                         | number  | 否   | 本次最多处理页数，默认 50；必须 1–200（`max-pages-per-sync`），超上限返回 1001，**不静默截断** |
| `moduleId` / `docType` / `tags` / `sensitivity` | —       | 否   | 同上，写入本次同步到的所有页面                                                                 |
| `failFast`                                      | boolean | 否   | 默认取服务端配置（默认 `false`）；`true` 时遇到单页失败立即中断                                |
| `archiveMissing`                                | boolean | 否   | 默认 `false`；见下                                                                             |

```json
{
  "spaceKey": "ENG",
  "label": null,
  "limit": 50,
  "moduleId": "100",
  "docType": "requirement",
  "tags": ["需求"],
  "sensitivity": "internal",
  "failFast": false,
  "archiveMissing": false
}
```

响应 `R<ConfluenceSyncResultVO>`：

| 字段              | 类型     | 说明                                             |
| ----------------- | -------- | ------------------------------------------------ |
| `spaceKey`        | string   | 空间 key                                         |
| `scanned`         | number   | 本次实际扫描页数                                 |
| `created`         | number   | 新建文档数                                       |
| `updated`         | number   | 追加新版本数                                     |
| `unchanged`       | number   | 内容/版本未变、跳过的页数                        |
| `failed`          | number   | 单页失败数                                       |
| `archived`        | number   | 本次归档数（仅完整同步 + `archiveMissing=true`） |
| `truncated`       | boolean  | `true` 表示空间还有下一页未处理，可再次同步      |
| `errors`          | string[] | 失败明细 `"pageId: 原因"`，最多 50 条，已脱敏    |
| `errorsTruncated` | boolean  | 失败明细是否被截断                               |
| `jobId`           | string   | 汇总任务 ID                                      |
| `costMs`          | number   | 耗时                                             |

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "spaceKey": "ENG",
    "scanned": 50,
    "created": 12,
    "updated": 3,
    "unchanged": 34,
    "failed": 1,
    "archived": 0,
    "truncated": true,
    "errors": ["123456: Confluence 返回 404"],
    "errorsTruncated": false,
    "jobId": "1856237412345678902",
    "costMs": 18342
  }
}
```

语义与前端处理：

- **同步是同步接口，可能跑几分钟**（默认最多 50 页，每页独立拉取）。前端请求超时要放大
  （建议 ≥ 10 分钟），并给出「同步中」的阻塞态；不要在用户连续点击时并发发起多次。
  前置 Nginx/SLB 也要同步放大读超时。
- **`code=0` 不代表全部成功**：只要列表拉取成功，单页失败也会返回 `code=0`，通过
  `failed` / `errors` / `errorsTruncated` 表达。UI 必须区分「全部成功」「部分成功」「失败」：
  - `failed === 0 && truncated === false` → 全部完成；
  - `failed > 0` → 部分成功，展示错误明细与失败数；
  - `truncated === true` → 还有页面没同步，提示「已同步前 N 个，可再次同步」。
- 只有列表拉取失败或 `failFast=true` 中断时，才返回非 0（1200），且该次任务记为失败。
- 页面版本与已有 `sourceVersion` 相同时会跳过正文拉取，计 `unchanged`，所以重复同步很快。
- `archiveMissing=true` 时，仅当本次是**完整同步**（`label` 为空、`truncated=false`、`failed=0`）
  才把该 space 下本次未出现的 Confluence 文档置为 `archived`（只改状态，不删版本与切块）。
  条件不满足时 `archived=0`，前端不要提示「已归档」。
- 整体在 `rq_job` 记一条 `jobType=confluence_sync`；默认**不为每页**记 `ingest` 任务。

---

## 5. 列表 / 详情新增字段

`POST /api/knowledge/documents/list` 的 `DocumentVO` 与 `GET /api/knowledge/documents/detail?id=` 的
`DocumentDetailVO` 都新增同样的三个字段（`sourceType` 原本就有）：

| 字段            | 类型           | 说明                                                         |
| --------------- | -------------- | ------------------------------------------------------------ |
| `sourceType`    | string         | `manual` / `api` / `upload` / `confluence`                   |
| `sourceRef`     | string \| null | `upload`=原始文件名；`confluence`=pageId；`manual` 为 `null` |
| `sourceSpace`   | string \| null | Confluence spaceKey；其他来源为 `null`                       |
| `sourceVersion` | string \| null | `upload`=文件 sha256 前 16 位；`confluence`=页面版本号       |

展示建议：

- 列表「来源」列：`upload` 显示文件名（`sourceRef`），`confluence` 显示 `sourceSpace / pageId`，
  `manual` 显示「手动导入」。
- 详情页可展示「来源版本」辅助判断是否与 Confluence 页面同步。
- `sourceRef` 允许重名（同一文件名可以上传多次），**不要拿它当唯一键**，唯一键始终是 `documentId`。

列表筛选注意：

- `DocumentListDTO` **没有 `sourceType` 筛选**，不要传（会被忽略）；需要按来源过滤只能前端处理。
- `status` 不传时**不过滤状态**，`archived` 文档也会出现在列表里；只想看正常文档请传 `"status": "active"`。
- `tag` 是单个标签的精确匹配，多标签请分多次查询；`keyword` 是标题关键词。
- 分页：`page` 从 1 开始，`pageSize` 默认 10、上限 100。

详情里的切块预览：

- `chunks` 最多 200 条，每条 `text` 可能被截断，`truncated=true`、完整长度见 `textLen`；
  完整切块走 `POST /documents/chunks`（`pageSize` 1–200）。
- `currentVersion` 在详情里是完整对象（含 `parserVersion`），列表里是版本号数字。

---

## 6. 任务 / 操作记录

`POST /api/knowledge/jobs/list` 新增枚举值（接口与字段不变）：

| 维度      | 新增值            | 含义                                             |
| --------- | ----------------- | ------------------------------------------------ |
| `jobType` | `confluence_sync` | Confluence 空间同步（整批一条）                  |
| `stage`   | `synced`          | 全部页面同步完成（无单页失败）                   |
| `stage`   | `synced_partial`  | 部分成功（有单页失败，任务状态仍为 `succeeded`） |

- 上传与 Confluence 单页导入仍记 `jobType=ingest`（`stage=chunked`）。
- 空间同步默认 `record-page-jobs=false`，不为每页记 `ingest`；需要逐页任务时由后端配置打开。
- 任务状态：`running` / `succeeded` / `failed`。`synced_partial` 的任务是 `succeeded`，
  前端展示时建议加「部分成功」标签，而不是红色失败。

```json
{ "page": 1, "pageSize": 20, "jobType": "confluence_sync" }
```

---

## 7. 枚举速查

| 枚举           | 取值                                                              |
| -------------- | ----------------------------------------------------------------- |
| `sourceType`   | `manual` / `api` / `upload` / `confluence`                        |
| `docType`      | `requirement` / `design` / `metric` / `other`                     |
| `sensitivity`  | `public` / `internal` / `confidential`                            |
| 文档 `status`  | `draft` / `active` / `archived`                                   |
| `ingestStatus` | `pending` / `chunked` / `embedded` / `failed`                     |
| `jobType`      | `ingest` / `reindex` / `embed` / `page_index` / `confluence_sync` |
| `job.status`   | `running` / `succeeded` / `failed`                                |
| `job.stage`    | `chunked` / `indexed` / `embedded` / `synced` / `synced_partial`  |

---

## 8. 错误码与前端处理

HTTP 状态码恒为 200，按 `code` 分流：

| 场景                                                                                        | code | 前端建议                             |
| ------------------------------------------------------------------------------------------- | ---- | ------------------------------------ |
| 未传文件 / 空文件 / 超过 50MB / `.doc` / 扩展名与内容不符 / 加密 PDF / 损坏 DOCX / 无法解码 | 1001 | 展示 `message`，让用户换文件         |
| `pageUrl` 不合法、host 不在白名单、无法提取 pageId、`pageId` 非数字                         | 1001 | 提示检查链接 / 直接填 pageId         |
| 空间同步 `limit ≤ 0` 或超过上限                                                             | 1001 | 把输入框限制在 1–200                 |
| 正文为空（扫描件 / 空文档）                                                                 | 1200 | 提示「未提取到正文，扫描件请先 OCR」 |
| Confluence 未启用 / 未配置 / 白名单未配置                                                   | 1200 | 视为功能不可用，隐藏入口             |
| Confluence 上游 401/403/404/超时                                                            | 1200 | 展示脱敏提示，可重试                 |
| `documentId` 不存在                                                                         | 1100 | 刷新列表后重选文档                   |
| 其他服务端异常                                                                              | 5000 | 通用错误提示                         |

另外两种情况拿不到业务 `code`：

- **网关 / Nginx 拒绝大文件**：可能返回 413 或空 body。按「文件过大」提示，不要显示「系统异常」。
- **同步接口被代理超时**：返回 504 / 连接中断。提示「同步可能仍在后台执行，请刷新列表确认」，
  并引导用户去任务列表查看 `confluence_sync` 记录。

---

## 9. TypeScript 类型

```ts
export type SourceType = 'manual' | 'api' | 'upload' | 'confluence';
export type DocType = 'requirement' | 'design' | 'metric' | 'other';
export type Sensitivity = 'public' | 'internal' | 'confidential';
export type DocStatus = 'draft' | 'active' | 'archived';
export type IngestStatus = 'pending' | 'chunked' | 'embedded' | 'failed';

export interface ImportResultVO {
  documentId: string;
  code: string;
  version: number;
  charCount: number;
  headingCount: number;
  chunkCount: number;
  ingestStatus: IngestStatus;
  errorMessage: string | null;
  sourceType: SourceType;
  sourceRef: string | null;
  sourceVersion: string | null;
  /** 内容未变化：没有创建新版本 */
  unchanged: boolean;
}

export interface DocumentVO {
  id: string;
  code: string;
  title: string;
  docType: DocType;
  sourceType: SourceType;
  sourceRef: string | null;
  sourceSpace: string | null;
  sourceVersion: string | null;
  moduleId: string | null;
  status: DocStatus;
  sensitivity: Sensitivity;
  ownerId: string | null;
  ownerName: string | null;
  tags: string[];
  currentVersion: number;
  chunkCount: number;
  charCount: number;
  ingestStatus: IngestStatus;
  errorMessage: string | null;
  createdAt: string; // yyyy-MM-dd HH:mm:ss
  updatedAt: string;
}

export interface DocumentDetailVO extends Omit<DocumentVO, 'currentVersion'> {
  currentVersion: DocumentVersionVO | null;
  versions: DocumentVersionVO[];
  chunks: ChunkVO[];
  pageLinks: DocPageLinkVO[];
  metricLinks: DocMetricLinkVO[];
}

export interface ConfluenceSyncResultVO {
  spaceKey: string;
  scanned: number;
  created: number;
  updated: number;
  unchanged: number;
  failed: number;
  archived: number;
  /** 空间还有下一页未处理 */
  truncated: boolean;
  /** "pageId: 原因"，最多 50 条 */
  errors: string[];
  errorsTruncated: boolean;
  jobId: string;
  costMs: number;
}

export interface ConfluenceImportDTO {
  pageUrl?: string;
  pageId?: string;
  moduleId?: string;
  docType?: DocType;
  tags?: string[];
  sensitivity?: Sensitivity;
}

export interface ConfluenceSyncDTO {
  spaceKey: string;
  label?: string;
  /** 1–200，默认 50 */
  limit?: number;
  moduleId?: string;
  docType?: DocType;
  tags?: string[];
  sensitivity?: Sensitivity;
  failFast?: boolean;
  archiveMissing?: boolean;
}
```

---

## 10. 常见坑

1. **不要手动设置 `Content-Type`**：`FormData` 需要浏览器自动带 boundary，手写会导致后端 415 / 空文件。
2. **part 名必须是 `file`**：叫 `upload` / `document` 都会得到 1001「上传文件不能为空」。
3. **一次只传一个文件**：需要批量上传时前端循环调用，不要塞多个 `file` part。
4. **更新已有文档必须带 `documentId`**：否则每次上传都会新建文档；文件名不参与去重。
5. **`.doc` 不支持**：前端文件选择器应同时过滤 `.doc` 并给出「请另存为 .docx」的提示，
   不要等后端返回 1001 才提示。
6. **扫描件 PDF 会失败**：后端不做 OCR，返回 1200；需要前端文案说明。
7. **重复上传返回 `unchanged=true`**：这是成功但未产生新版本，提示语不要写「上传成功」，
   建议「内容未变化，已保留版本 vN」。
8. **空间同步的 `code=0` 可能是部分成功**：必须读 `failed / errors / truncated`。
9. **同步接口耗时长**：前端超时调到分钟级；不要并发点击；失败后先查任务列表确认是否已执行。
10. **`sourceRef` 不是唯一键**：上传文件名允许重复，列表 key 用 `documentId`。
11. **归档文档默认可见**：列表不传 `status` 会包含 `archived`，需要过滤时显式传 `active`。
12. **大文件链路**：网关 `spring.codec.max-in-memory-size`（默认 60MB）与前置 Nginx
    `client_max_body_size 55m` 必须不小于上传上限；本地直连 8084 无法验证网关行为。

---

## 11. 联调自测清单

- [ ] 上传 `.md`：返回 `sourceType=upload`、`sourceRef=文件名`、`sourceVersion` 为 16 位 hash。
- [ ] 上传 `.pdf` / `.docx`：`charCount/chunkCount > 0`，详情 `currentVersion.parserVersion` 为 `pdf-v1` / `docx-v1`。
- [ ] 带 `documentId` 再传同一文件：`unchanged=true`，`version` 不变，列表没有新版本。
- [ ] 不带 `documentId` 再传同一文件：新建第二个文档。
- [ ] `.doc`、改名伪装的 `.pdf`、超过 50MB 的文件：返回 1001，不是 5000。
- [ ] 扫描版 PDF：返回 1200，提示文案可读。
- [ ] Confluence 未配置时点导入：返回 1200，入口可被禁用。
- [ ] Confluence 单页导入两次：第二次 `unchanged=true`。
- [ ] 空间同步：`failed>0` 时展示部分成功；`truncated=true` 时提示可继续同步。
- [ ] 任务列表能按 `jobType=confluence_sync` 过滤，`synced_partial` 显示为「部分成功」。
- [ ] 文档列表来源列对 `manual / upload / confluence` 三种来源显示正确。
- [ ] 列表传 `status=active` 后归档文档不再出现。

---

## 12. 参考

- 后端实现与解析限制：[`知识文档上传与Confluence导入.md`](./知识文档上传与Confluence导入.md)
- OpenAPI 快照：[`docs/openapi/free-code-api.json`](./openapi/free-code-api.json)
- 知识域整体接口说明：`CLAUDE.md` 的「知识（free-knowledge）要点」
