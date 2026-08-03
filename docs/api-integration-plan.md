# API 数据源集成技术方案

## 1. 概述

为低代码平台提供 API 数据源能力，使组件（图表、表格、文本等）可以从后端接口获取动态数据并自动渲染，替换或增强静态配置的默认数据。

## 2. 架构设计

### 2.1 三层模型

```
┌─────────────────────────────────────────────────────────┐
│  配置层 (ApiConfig 面板)                                  │
│  · 管理全局 API 定义（增删改查）                           │
│  · 存储于 pageStore.config.apis                           │
└──────────────────────────┬──────────────────────────────┘
                           ↓
┌──────────────────────────────────────────────────────────┐
│  执行层 (useApiData composable)                           │
│  · fetch(apiId) → 发起请求                                │
│  · parseResponse → 按 sourceField 提取数据                 │
│  · 管理状态: data / loading / error / refresh              │
│  · 请求缓存、去重、重试                                    │
└──────────────────────────┬──────────────────────────────┘
                           ↓
┌──────────────────────────────────────────────────────────┐
│  绑定层 (组件内部)                                         │
│  · 组件通过 config.api 引用全局 API                        │
│  · config.api.mapping 声明字段映射关系                     │
│  · API 数据合并到 config.props（优先 API 数据, 兜底默认值） │
│  · 展示 loading / error / empty 状态                       │
└──────────────────────────────────────────────────────────┘
```

### 2.2 数据流

```
用户在 ApiConfig 面板定义 API
        ↓
pageStore.config.apis[apiId] = { url, method, params, sourceField, ... }
        ↓
用户在图表属性面板选择数据源 → config.api = { sourceId: 'apiId', mapping: {...} }
        ↓
组件 onMounted → useApiData(apiConfig) → fetch → response
        ↓
parseResponse → 按 mapping 提取字段 → 合并到 config.props → 组件重渲染
```

## 3. 数据模型

### 3.1 全局 API 定义 (pageStore.config.apis)

```typescript
interface ApiDefinition {
  id: string;           // 唯一标识, e.g. 'api_sales_data'
  name: string;         // 展示名称, e.g. '销售数据接口'
  url: string;          // 请求地址, e.g. '/api/dashboard/sales'
  method: 'GET' | 'POST';
  headers?: Record<string, string>;
  params?: Record<string, any>;      // 固定参数
  body?: Record<string, any>;        // POST 请求体
  sourceField?: string;              // 数据字段路径, e.g. 'data.list'
  interval?: number;                 // 轮询间隔(秒), 0 = 不轮询
  description?: string;              // 接口说明
}

// 存储在 pageStore 中
pageStore.config.apis: Record<string, ApiDefinition>
```

### 3.2 组件 API 绑定 (config.api)

```typescript
// 每个组件的 elementsMap[id].config.api
interface ComponentApiBinding {
  sourceId: string;             // 引用的全局 API ID
  mapping?: Record<string, string>;   // 响应字段 → 组件字段映射
  // 例: { 'series': 'data.chartSeries', 'xAxis': 'data.months' }
}
```

### 3.3 useApiData 返回类型

```typescript
interface ApiDataState<T = any> {
  data: Ref<T | null>;          // 响应数据（已提取）
  loading: Ref<boolean>;        // 加载中
  error: Ref<string | null>;    // 错误信息
  refresh: (params?: any) => Promise<void>;  // 手动刷新
}
```

## 4. 核心实现

### 4.1 useApiData composable

```typescript
// packages/plugins/src/api/useApiData.ts
import { ref, onMounted, onUnmounted, watch } from 'vue';
import axios from 'axios';

export function useApiData(apiConfig: ApiDefinition | null) {
  const data = ref<any>(null);
  const loading = ref(false);
  const error = ref<string | null>(null);
  let timer: ReturnType<typeof setInterval> | null = null;

  // 按路径提取嵌套字段: 'data.list.items' → response.data.list.items
  const getNested = (obj: any, path: string) =>
    path.split('.').reduce((o, k) => o?.[k], obj);

  const fetch = async (dynamicParams?: Record<string, any>) => {
    if (!apiConfig) return;
    loading.value = true;
    error.value = null;
    try {
      const res = await axios({
        url: apiConfig.url,
        method: apiConfig.method,
        params: { ...apiConfig.params, ...dynamicParams },
        data: apiConfig.body,
        headers: apiConfig.headers,
      });
      const raw = res.data;
      data.value = apiConfig.sourceField
        ? getNested(raw, apiConfig.sourceField)
        : raw;

    } catch (e: any) {
      error.value = e.message || '请求失败';
      data.value = null;
    } finally {
      loading.value = false;
    }
  };

  onMounted(() => {
    fetch();
    // 轮询
    if (apiConfig?.interval && apiConfig.interval > 0) {
      timer = setInterval(fetch, apiConfig.interval * 1000);
    }
  });

  onUnmounted(() => {
    if (timer) clearInterval(timer);
  });

  return { data, loading, error, refresh: fetch };
}
```

### 4.2 字段映射合并逻辑（组件侧）

```typescript
// 通用工具: 将 API 数据按 mapping 合并到目标对象
function applyMapping<T extends Record<string, any>>(
  target: T,              // config.props (默认值)
  apiData: any,           // API 响应数据
  mapping: Record<string, string>  // { 组件字段: 响应路径 }
): T {
  const result = { ...target };
  for (const [componentField, responsePath] of Object.entries(mapping)) {
    const value = responsePath.split('.').reduce((o, k) => o?.[k], apiData);
    if (value !== undefined) {
      result[componentField as keyof T] = value;
    }
  }
  return result;
}
```

### 4.3 组件接入示例

#### ChartPro

```tsx
import { useApiData } from '@free-code/plugins/api';
import { applyMapping } from '@free-code/plugins/api';

setup(props) {
  const { config } = props;
  const p = reactive({ ...config.props });

  // 1. 获取 API 绑定
  const apiDef = pageStore.config.apis[config.api?.sourceId];
  const { data: apiData, loading, error, refresh } = useApiData(apiDef);

  // 2. 当 API 数据到达时，合并到 props
  watch(apiData, (val) => {
    if (val && config.api?.mapping) {
      Object.assign(p, applyMapping(p, val, config.api.mapping));
    }
  });

  return () => (
    <div>
      {loading.value && <ElSkeleton />}
      {error.value && <ElResult status="error" subTitle={error.value} />}
      {apiData.value && (
        <div ref={chartRef} style={{ height: p.height }} />
      )}
    </div>
  );
}
```

#### TablePro

```tsx
// config.api.mapping: { 'rows': 'data.list', 'total': 'data.total' }

const apiDef = pageStore.config.apis[config.api?.sourceId];
const { data, loading } = useApiData(apiDef);

watch(data, (val) => {
  if (val && config.api?.mapping) {
    tableData.rows = getNested(val, config.api.mapping.rows) || [];
    tableData.total = getNested(val, config.api.mapping.total) ?? 0;
  }
});
```

#### Text / Title

```tsx
// config.api.mapping: { 'text': 'data.summary' }

const { data } = useApiData(apiDef);
watch(data, (val) => {
  if (val) displayText.value = getNested(val, config.api.mapping.text) ?? config.props.text;
});
```

## 5. 文件结构

```
packages/plugins/src/api/
  useApiData.ts       — composable: fetch / loading / error / refresh / 轮询
  mapping.ts          — applyMapping / getNested 工具函数
  index.ts            — 统一导出

apps/editor/src/views/editor/components/RightPanel/components/
  ApiConfig/          — ↑ 从占位符升级为完整面板
    index.tsx         — API 列表管理 (增删改查)
    ApiForm.tsx       — 单个 API 的表单 (url/method/params/headers/sourceField/interval)
    ComponentApiBinding.tsx — 组件内选择数据源 + 映射配置
```

## 6. 配套能力

### 6.1 参数绑定页面变量

```json
{
  "params": {
    "deptId": "{{ pageVar.currentDeptId }}"
  }
}
```
→ fetch 前解析模板变量为实际值。

### 6.2 刷新策略

| 策略 | 触发时机 | 配置 |
|------|---------|------|
| onMount | 组件挂载 | 默认 |
| onInterval | 定时轮询 | `interval: 30` (秒) |
| onParamChange | 参数变化 | 监听 `params` 深度变化 |
| manual | 手动调用 | `refresh()` |

### 6.3 缓存与去重

- 同 API + 同 params → 复用缓存，不重复请求
- 缓存 TTL: 默认 30 秒
- 多个组件引用同 API → 共享同一请求结果

### 6.4 错误重试

- 请求失败自动重试 2 次（指数退避）
- 用户可点击"重试"手动刷新

## 7. 实施计划

### Phase 1: 基础设施 (ApiConfig 面板 + useApiData)

| 任务 | 内容 |
|------|------|
| 1.1 | 创建 `packages/plugins/src/api/` — useApiData + mapping 工具 |
| 1.2 | 实现 ApiConfig 面板 — API 列表管理 + 表单 |
| 1.3 | 实现 ComponentApiBinding — 组件内选择数据源 + 映射 |

### Phase 2: 组件接入

| 任务 | 内容 |
|------|------|
| 2.1 | ChartPro 接入 — 动态数据渲染 |
| 2.2 | TablePro 接入 — 动态表格数据 |
| 2.3 | Text/Title 接入 — 动态文本 |

### Phase 3: 高级特性

| 任务 | 内容 |
|------|------|
| 3.1 | 页面变量绑定 `{{ pageVar }}` |
| 3.2 | 请求缓存/去重 |
| 3.3 | 错误重试 + 刷新按钮 |
