# 样式集：山西新能源 · 经典蓝

> 来源：`D:\work\fx-project\new-energy-shaanxi` 的 `src/utils/themes.js`（经典蓝 / 暗夜黑两套皮肤）与 `src/styles/*.scss`。
> 落库记录（两条，配套使用）：
>
> | id | code | name | `__mode` | status | 覆盖 Token 数 |
> | --- | --- | --- | --- | --- | --- |
> | `2114601709785997314` | `shanxi_classic_blue` | 山西新能源·经典蓝（浅色） | `light` | 启用 | 17 |
> | `2114602307302350849` | `shanxi_dark_night` | 山西新能源·暗夜黑（深色） | `dark` | 启用 | 21 |
>
> 约定：只写入与本项目默认值不同的 Token；平台默认样式集未做任何修改。

## 1. 源项目的样式组织方式

源项目不是 Token 体系：皮肤写成一个 JS 对象（`themes.js`），切换时由 `appStore.selectTheme` 把键值逐条写到
`<html>` 的内联样式上；SCSS / Vue 组件只消费 `var(--xxx)`。所以映射时按**语义**对位，不照搬变量名：

| 源变量 | 经典蓝（浅色） | 暗夜黑（深色） | 说明 |
| --- | --- | --- | --- |
| `--el-color-primary` | `#3185DC` | `#3185DC` | 主题色 |
| `--text-color` | `#5B5B5B` | `#FFFFFF` | 正文文字 |
| `--body-background-color` | `#F0F0F0` | `#0F162A` | 页面画布 |
| `--header-background-color` | `#FFFFFF` | `#161E35` | 头部表面 |
| `--header-box-shadow` | `0px 2px 5px 1px rgba(0,0,0,0.04)` | 同左 | 头部投影 |
| `--border-color` | `#E9EFF3` | `rgba(233,239,243,0.1)` | 通用边框 |
| `--sider-background-color` | `#1F3675` | `#161E35` | 侧栏深底 |
| `--sider-children-background-color` | `#14275B` | `#0F162A` | 侧栏子项 |
| `--sider-background-active-color` | `#3185DC` | `#3185DC` | 侧栏选中 |
| `--sider-text-color` | `#FFFFFF` | `#FFFFFF` | 侧栏文字 |
| `--card-bg-color` | `#FFFFFF` | `#161E35` | 卡片表面 |
| `--card-text-color` | `#606266` | `#C0C4CC` | 卡片正文 |
| `--card-border-color` | `#DCDFE6` | `rgba(220,223,230,0.2)` | 卡片边框 |
| `--table-border-color` | `#E9EFF3` | `#40485A` | 表格边框 |
| `--table-th-bg-color` | `#F8F9FB` | `#242B41` | 表头 / 斑马纹 / hover 行 |
| `--table-td-bg-color` | `#FFFFFF` | `#161E35` | 表格正文底 |
| `--table-td-striped-bg-color` | `#F8F9FB` | `#1D253B` | 斑马纹 |
| `--table-th-text-color` | `#8F9299` | `#FFFFFF` | 表头文字 |
| `--table-td-text-color` | `#8F9299` | `rgba(255,255,255,0.85)` | 表格文字 |
| `--dialog-footer-bg-color` | `#FAFAFA` | `#131A2F` | 弹窗页脚 |
| `--company-active-bg` | `#D6E5F5` | `#1C3153` | 列表选中底 |
| `--upload-image-bg-color` | `#F0F0F0` | `rgba(0,0,0,0.2)` | 中性底 / 禁用底 |
| `--port-border-bottom-color` | `#F0F0F0` | `rgba(216,216,216,0.2)` | 浅分隔线 |

源项目还有大量业务专用色（图表色板 `#1890FF / #DCB727 / #2FC25B / #EB7A1E`、滚动交易买卖双方底色、
气象看板底色等），它们不属于全局设计 Token，不进入样式集。

## 2. 浅色样式集：Token 映射

`mode = light`，只落库 17 个覆盖值（其余 68 个继续跟随本项目默认值）：

| 平台 Token | 落库值 | 源依据 |
| --- | --- | --- |
| `--foreground-color` | `#5B5B5B` | `--text-color` |
| `--foreground-color-secondary` | `#8F9299` | `--table-td-text-color` / `--table-th-text-color` / `--tag-item-color` |
| `--foreground-color-emphasis` | `#303133` | 源项目标题/正文主色（`#303133` 为全文使用最多的文字色，如 `--custom-title-color`） |
| `--foreground-color-disabled` | `#C0C4CC` | `--header-icon-color` / `--input-text-color` |
| `--foreground-color-inverse` | `#FFFFFF` | `--sider-text-color`（深底上的文字） |
| `--background-color-subtle` | `#F8F9FB` | `--table-th-bg-color` / `--table-td-striped-bg-color` |
| `--background-color-emphasis` | `#F0F0F0` | `--body-background-color`（画布） |
| `--background-color-hover` | `#F8F9FB` | 源项目表格 hover 行复用 `--table-th-bg-color` |
| `--background-color-active` | `#D6E5F5` | `--company-active-bg` |
| `--background-color-disabled` | `#F0F0F0` | `--upload-image-bg-color`（与画布同档的中性底） |
| `--background-color-inverse` | `#1F3675` | `--sider-background-color`（源项目唯一的深色表面） |
| `--border-color` | `#E9EFF3` | `--border-color` / `--table-border-color` |
| `--border-color-light` | `#F0F0F0` | `--port-border-bottom-color`（比通用边框更浅的分隔线） |
| `--border-color-strong` | `#DCDFE6` | `--card-border-color` / `--input-border-color` / `--tag-item-border-color` |
| `--border-radius` | `4px` | 组件统一 4px（Header 的 `.day` 显式 4px，源项目 EP 默认 4px） |
| `--border-radius-sm` | `2px` | EP small 尺寸对应小圆角 |
| `--shadow-sm` | `0 2px 5px 1px rgba(0, 0, 0, 0.04)` | `--header-box-shadow` |
| `__mode` | `light` | 保留键，不输出为 CSS 变量 |

### 为什么不写入这些 Token

- **品牌色系**：源项目 `--el-color-primary` 就是 `#3185DC`，与本项目浅色默认值完全一致；hover / active / disabled
  也已按该主色配好，写入只会变成第二份真值。
- **反馈色**：源项目没有改 Element Plus 的 success / warning / danger / info（`#67C23A / #E6A23C / #F56C6C / #909399`），
  与本项目默认值一致。
- **字体与排版、间距、动效、控件尺寸**：源项目没有全局定义，值就是 Element Plus 默认值，与本项目默认一致。
- **外壳变量**（`--sider-*`、`--header-*`、`--tag-*`）：本项目样式集只负责画布与组件，外壳由 editor / admin 自己的皮肤负责，
  所以侧栏深蓝只映射到最接近的 `--background-color-inverse`，不新增 Token。
- **图表与业务专用色**：属于图表配置 / 业务组件自己的色值，不是设计 Token。

## 3. 深色样式集：Token 映射（已落库）

源项目的「暗夜黑」与本项目默认深色差异较大，已按下面的映射落库为 `shanxi_dark_night`（`__mode = dark`），
与浅色集配对关联即可（同样只列覆盖值）：

| 平台 Token | 建议值 | 源依据 |
| --- | --- | --- |
| `--primary-color` | `#3185DC` | `--el-color-primary` |
| `--foreground-color` | `rgba(255, 255, 255, 0.85)` | `--table-td-text-color` |
| `--foreground-color-secondary` | `#C0C4CC` | `--card-text-color` / `--tag-item-color` |
| `--foreground-color-emphasis` | `#FFFFFF` | `--text-color` |
| `--foreground-color-disabled` | `#6C6E72` | `--el-button-disabled-text-color` |
| `--foreground-color-active` | `#409EFF` | `--tag-item-color-active` |
| `--foreground-color-link` | `#409EFF` | 源项目未单列，沿用激活色 |
| `--foreground-color-inverse` | `#0F162A` | `--body-background-color` |
| `--background-color` | `#161E35` | `--el-bg-color` / `--card-bg-color` |
| `--background-color-white` | `#161E35` | 同上（深色下没有纯白卡片） |
| `--background-color-subtle` | `#242B41` | `--table-th-bg-color` |
| `--background-color-emphasis` | `#0F162A` | `--body-background-color` |
| `--background-color-hover` | `#1D253B` | `--table-td-striped-bg-color` |
| `--background-color-active` | `#1C3153` | `--company-active-bg` |
| `--background-color-disabled` | `#131A2F` | `--dialog-footer-bg-color` |
| `--border-color` | `rgba(233, 239, 243, 0.1)` | `--border-color` |
| `--border-color-strong` | `#40485A` | `--table-border-color` |
| `--border-color-light` | `#273250` | `--dialog-border-color` |
| `--border-radius` / `--border-radius-sm` | `4px` / `2px` | 与浅色一致 |
| `--shadow-sm` | `0 2px 5px 1px rgba(0, 0, 0, 0.04)` | `--header-box-shadow` |

## 4. 落库 payload

### 4.1 浅色（shanxi_classic_blue）

```json
{
  "code": "shanxi_classic_blue",
  "name": "山西新能源·经典蓝（浅色）",
  "description": "取自 new-energy-shaanxi 经典蓝皮肤：蓝 #3185DC、画布 #F0F0F0、表头/条纹 #F8F9FB、侧栏深蓝 #1F3675",
  "status": 1,
  "tokens": {
    "__mode": "light",
    "--foreground-color": "#5B5B5B",
    "--foreground-color-secondary": "#8F9299",
    "--foreground-color-emphasis": "#303133",
    "--foreground-color-disabled": "#C0C4CC",
    "--foreground-color-inverse": "#FFFFFF",
    "--background-color-subtle": "#F8F9FB",
    "--background-color-emphasis": "#F0F0F0",
    "--background-color-hover": "#F8F9FB",
    "--background-color-active": "#D6E5F5",
    "--background-color-disabled": "#F0F0F0",
    "--background-color-inverse": "#1F3675",
    "--border-color": "#E9EFF3",
    "--border-color-light": "#F0F0F0",
    "--border-color-strong": "#DCDFE6",
    "--border-radius": "4px",
    "--border-radius-sm": "2px",
    "--shadow-sm": "0 2px 5px 1px rgba(0, 0, 0, 0.04)"
  }
}
```

### 4.2 深色（shanxi_dark_night）

```json
{
  "code": "shanxi_dark_night",
  "name": "山西新能源·暗夜黑（深色）",
  "description": "取自 new-energy-shaanxi 暗夜黑皮肤：表面 #161E35、画布 #0F162A、表头 #242B41、边框 rgba(233,239,243,.1)",
  "status": 1,
  "tokens": {
    "__mode": "dark",
    "--primary-color": "#3185DC",
    "--foreground-color": "rgba(255, 255, 255, 0.85)",
    "--foreground-color-secondary": "#C0C4CC",
    "--foreground-color-emphasis": "#FFFFFF",
    "--foreground-color-disabled": "#6C6E72",
    "--foreground-color-active": "#409EFF",
    "--foreground-color-link": "#409EFF",
    "--foreground-color-inverse": "#0F162A",
    "--background-color": "#161E35",
    "--background-color-white": "#161E35",
    "--background-color-subtle": "#242B41",
    "--background-color-emphasis": "#0F162A",
    "--background-color-hover": "#1D253B",
    "--background-color-active": "#1C3153",
    "--background-color-disabled": "#131A2F",
    "--border-color": "rgba(233, 239, 243, 0.1)",
    "--border-color-light": "#273250",
    "--border-color-strong": "#40485A",
    "--border-radius": "4px",
    "--border-radius-sm": "2px",
    "--shadow-sm": "0 2px 5px 1px rgba(0, 0, 0, 0.04)"
  }
}
```

## 5. 使用方式

在「模块管理 → 关联样式集」里把两条都勾选（顺序不影响结果，模式互斥），页面默认跟随模块。
运行时按当前页面模式自动挑选：浅色用 `shanxi_classic_blue`，深色用 `shanxi_dark_night`；
未覆盖的 Token 继续跟随本项目默认值。
