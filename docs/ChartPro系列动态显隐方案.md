# ChartPro 系列动态显隐方案

## 背景

ChartPro 图表组件当前的系列（series）配置是静态的，所有系列始终显示。业务场景中需要根据服务端返回的数据动态控制某些系列的显隐，例如：某些指标在特定条件下不需要展示。

## 数据结构约定

服务端 API 响应中新增一个独立字段 `seriesConfig`，与业务数据平级，不改动原有数据结构：

```json
{
  "code": 0,
  "data": {
    "list": [
      { "month": "1月", "sales": 120, "growth": 12 },
      { "month": "2月", "sales": 200, "growth": 18 }
    ],
    "seriesConfig": {
      "sales": { "visible": true },
      "growth": { "visible": false }
    }
  }
}
```

- `seriesConfig` 的 key 与系列的 `field`（数据字段）一一对应，而非 `name`（显示名称）
- `visible: false` 表示隐藏该系列，其他值（或缺失）表示显示
- 服务端只需多返回一个字段，不改原有 `list` 数据结构

## 前端配置

ChartPro 新增一个配置项 `seriesConfigField`：

| 属性                | 类型     | 说明                                     | 示例           |
| ------------------- | -------- | ---------------------------------------- | -------------- |
| `seriesConfigField` | `string` | API 响应中 `seriesConfig` 对象的字段路径 | `seriesConfig` |

用户在属性面板中填写 `seriesConfigField`（如 `seriesConfig`），组件渲染时从 API 数据中读取该路径的对象，按系列名过滤。

## 数据流

```
API 响应
  ↓
dataStore 解析（parseResult）
  ↓
st.data = { list: [...], seriesConfig: {...} }
  ↓
ChartPro 读取 p.data（通过 apiId 绑定）
  ↓
读取 p.data[seriesConfigField] → seriesConfig 对象
  ↓
过滤 grids[].series：seriesConfig[field]?.visible !== false
  ↓
渲染图表
```

## 关键实现

### 1. 数据读取

API 数据通过 `apiId` 绑定后存储在 `config.props.data` 中。`seriesConfigField` 指定的路径相对于 `data` 对象读取：

```typescript
const seriesConfigField = p.seriesConfigField;
const seriesConfig =
  seriesConfigField && apiData && typeof apiData === 'object' && !Array.isArray(apiData)
    ? apiData[seriesConfigField]
    : undefined;
```

### 2. 系列过滤

在 `fillSeriesFromData` 之后，按 `seriesConfig` 过滤：

```typescript
if (seriesConfig && typeof seriesConfig === 'object') {
  grids = grids.map((g: any) => ({
    ...g,
    series: (g.series || []).filter((s: any) => {
      const cfg = seriesConfig[s.field];
      return !cfg || cfg.visible !== false;
    }),
  }));
}
```

### 3. 无配置兼容

- `seriesConfigField` 为空 → 不过滤，所有系列正常显示
- `seriesConfig` 中缺少某系列的 key → 该系列正常显示（默认可见）
- API 数据为数组（无 `seriesConfig` 容器）→ 不过滤

## Schema 变更

```typescript
// attrs 新增
{ type: 'Input', label: '系列配置字段', name: 'seriesConfigField',
  props: { placeholder: '如 seriesConfig' } },

// config.props 新增
seriesConfigField: '',
```

## 影响范围

- 仅修改 `packages/components/src/Scene/ChartPro/` 目录
- Schema.ts：新增配置项
- ChartPro.tsx：新增过滤逻辑
- 不影响其他图表组件，不改变数据源 store 结构
