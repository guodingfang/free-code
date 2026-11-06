# 样式集与设计 Token 体系

> 状态：设计稿（待评审）  
> 范围：`packages/types`、`packages/ui`、`packages/components`（含 `src/Effects`）、`packages/store`、`packages/renderer`、`packages/plugins`、`apps/admin`、`apps/editor`、`apps/renderer`  
> 后端：零改动（样式集仍是 `tokens: Map<String, Object>`，页面 schema 仍是不透明 JSON）

---

## 1. 背景与问题

当前「样式集」本质上是一个主题色覆盖包：

- 模块通过 `ModuleItem.styleSetIds` 关联若干样式集；
- 每个样式集只有 14 个 token（4 个文字色、5 个背景色、遮罩、品牌色、边框色、圆角）；
- 运行时把多个样式集的 `tokens` 合并，写到 `document.documentElement`。

这套机制存在五个根本问题：

1. **词表不完整**：没有字体、字号、行高、字重、字距、间距、圆角梯度、阴影、动效、反馈色（success/warning/danger/info），无法表达一套完整的设计语言。
2. **没有真正的 Provider**：`ThemeScope` 渲染为空，只把变量写到某个元素的 inline style 上，不支持嵌套继承；编辑器里 `PageSetting` 和 `PageInfo` 各自复制了一套 `applyTokens / clearTokens` 直接写 `<html>`，互相覆盖，离开面板也没有清理。
3. **没有作用域**：只能整页生效，无法让某个卡片、某个容器子树使用另一套样式集；页面也不能覆盖模块的默认关联。
4. **样式面板不认 token**：`InputUnit` 会把 `var(--x)` 解析成空值再写回；颜色只有 4 个硬编码变量选项；字体、字号、行高、文字颜色等常用属性根本没有入口。
5. **只有静态外观**：样式集只能描述颜色、字号、圆角这类静态值，无法表达按钮水波纹、边框流光这类与交互行为绑定的效果。

本设计把样式集升级为一套**设计 Token 体系 + ConfigProvider 式嵌套作用域**，并让编辑器样式面板可以直接引用 token。

---

## 2. 目标与非目标

### 2.1 目标

- 一次性建立完整的基础 Token 词表（约 103 个），保留现有语义名（去掉毛玻璃后 13 个），后续可扩展。
- 提供 `ThemeProvider`：支持嵌套、页面级 + 元素级作用域，行为类似 Element Plus 的 ConfigProvider。
- 样式集组合模型：**模式标签 + 按模式单选 + 替换**（`light` / `dark` / `both`）。
- 页面级三态：跟随模块 / 不使用 / 自定义。
- 元素级：可以为单个组件子树替换页面级样式集。
- 样式面板：每个样式属性都可以选择 token，而不只是写死值。
- 运行时（renderer）与设计时（editor）使用同一套 Provider 和同一套 token 解析逻辑。
- 样式集提供 `--effect-*` token，效果外观随样式集与明暗模式变化。
- 新增 EffectPreset 注册表与 `vEffect` 指令，把效果行为与 token 解耦。
- 元素通过 `config.effects` 选择效果，并可覆盖少量参数。
- 已交付水波纹（ripple）、边框流光（glowBorder）、悬浮抬升（hoverLift）、悬浮扫光（sheen）、指针光斑（spotlight）、呼吸光晕（pulseGlow）。

### 2.2 非目标 / 明确边界

- **元素级样式集同样是替换**：子树用基础 token + 它的 token 重新起一套，未定义的 token 回落到平台默认，不继承页面样式集的颜色。
- **明暗模式是页面级的**：元素级只换样式集，不单独切 light/dark。
- **编辑器画布不把变量写到 `<html>`**：避免页面样式集污染编辑器左右面板；只有 renderer 根 Provider 可选 `applyToRoot`。
- **不解决局部样式作用域污染**：`scopeCss` 的编译/隔离不在本期范围。
- **样式集不启用、不编排效果**：它只提供 `--effect-*` 外观参数，效果必须由元素配置选择。
- **不做复杂效果**：不含「快乐点击」、粒子、时间轴编辑器。
- **不做全局 EffectHost / 事件委托方案**：效果按元素挂载，理由见 7.3。
- **不碰 `packages/request/**`**：业务失败判定仍由既有拦截器负责。
- **不改后端 DTO、不做数据迁移脚本**。

---

## 3. 术语与组合语义

| 术语         | 含义                                                             |
| ------------ | ---------------------------------------------------------------- |
| Token        | 一个 CSS 自定义属性，如 `--background-color`、`--font-size-base` |
| StyleSet     | 一组 token 覆盖值，后端实体，`tokens: Record<string, string>`    |
| Catalog      | 前端 token 词表（key、中文名、分组、类型、默认值）               |
| Provider     | `ThemeProvider`，把解析后的 token 通过 CSS 变量传给子树          |
| Scope        | 一个 Provider 覆盖的子树范围                                     |
| Mode         | 样式集适用模式：`light`、`dark`、`both`                          |
| EffectPreset | 效果预设，负责行为、事件、动画与清理，如 `ripple`、`glowBorder`  |
| EffectConfig | 元素上的效果配置，`{ type, trigger?, enabled?, tokens? }`        |
| EffectTarget | 效果挂载的组件根元素，按 `data-id` 定位                          |
| EffectToken  | `--effect-*` 设计 token，只描述颜色、时长、强度等外观参数        |

### 3.1 模式标签

样式集的模式通过保留 key `__mode` 存在 `tokens` map 内：

```json
{
  "__mode": "both",
  "--primary-color": "#3185dc",
  "--font-size-base": "14px"
}
```

- 后端不需要新增字段；`Map<String, Object>` 原样存取。
- `__mode` 不参与 CSS 变量输出，应用前会被剥离。
- 存量样式集没有 `__mode`，一律按 `both` 处理，保证向后兼容。

### 3.2 替换语义

- 生效的是**一条**样式集：按有序 id 取「最后一个可用」的（启用、且对当前模式生效），它的 token 整体生效，其余选中的样式集完全不参与。
- 没定义的 Token 回落到平台默认（`lightTokens` / `darkTokens`），**不继承**被替换掉的样式集。所以选中 `shanxi_classic_blue`（17 个 token、不含 `--primary-color`）时主色就是平台默认色，不会残留上一套的绿色。
- 模式不匹配或 `status === 'disabled'` 的样式集跳过；重复 id 去重。
- 页面级按模式单选：浅色一条、深色一条，由 `pickStyleSetIdForMode` 在存下的 id 里挑选——精确匹配当前模式的优先，其次通用集（`__mode: both`），同类取最后。

编辑器右侧面板把这条语义显式化：「浅色模式 / 深色模式」两个下拉各选一条，下拉只列该模式与通用集；下方给出 `当前（浅色/深色）下生效：<样式集名>` 与 `主色 --primary-color：<值> 来自 <来源>`，「查看生效 Token → Token 来源」逐条列出每个 Token 由谁提供（没有被样式集覆盖的记为「默认主题」）。

### 3.3 页面级三态

| `page.styleSetIds` | 语义                                |
| ------------------ | ----------------------------------- |
| `undefined`        | 跟随模块：使用 `module.styleSetIds` |
| `[]`               | 显式不使用任何样式集                |
| `string[]`         | 自定义：浅色、深色各一条            |

页面级自定义只能从「模块已关联且已启用」的样式集里选，避免页面引用到模块范围之外的资源。

### 3.4 元素级替换

元素配置上增加：

```ts
interface ConfigType {
  // ...
  /** 元素级样式集：在该元素子树内替换页面级样式集 */
  styleSetId?: string;
}
```

- `undefined`：完全继承父级。
- `string`：该元素子树的 token = 基础 token + 这一条的 token，页面级样式集不再参与（`ThemeProvider` 以父级的 `baseTokens` 为底，而不是父级合并后的 token）。
- 元素级不能选择模块外的样式集；解析不到时静默忽略，子树退回页面级结果。

### 3.5 效果配置语义

| 配置                    | 语义                                                    |
| ----------------------- | ------------------------------------------------------- |
| 没有 `effects` / 空数组 | 不播放任何效果                                          |
| 数组顺序                | 即效果层的叠加顺序                                      |
| `enabled: false`        | 保留配置但不播放，编辑器「播放」按钮仍可单次演示        |
| 未知 `type`             | 忽略并只告警一次                                        |
| 同元素多个指针类效果    | 最近的 `data-effect-pointer-owner` 胜出，父子不重复扩散 |
| 元素 `tokens`           | 只覆盖该元素的 `--effect-*`，不写回主题                 |

---

## 4. Token 词表

### 4.1 单一事实来源

Token key 在两层定义，职责不同：

1. `packages/types/src/styleSet.ts`
   - `STYLE_SET_TOKEN_KEYS`：`as const` 数组，**唯一合法 key 集合**；
   - `StyleSetTokenKey` 联合类型；
   - 纯函数（模式读取、归一化、组合、页面 id 解析等）。
2. `packages/ui/src/Themes/tokenCatalog.ts`
   - `TOKEN_CATALOG: Record<StyleSetTokenKey, TokenDef>`：中文名、分组、类型、浅色/深色默认值；
   - 由 catalog 派生 `lightTokens` / `darkTokens`；
   - `CoreTokens = Record<StyleSetTokenKey, string>`。

新增 token 时必须同时改这两处；`Record<StyleSetTokenKey, TokenDef>` 会在编译期提示遗漏。这是有意设计的约束：token 词表属于领域模型，不允许业务代码随手写一个未登记的 `--xxx`。

### 4.2 完整词表（103 个）

#### 品牌色（5）

| Token                        | 中文名         | 类型  | 浅色      | 深色      |
| ---------------------------- | -------------- | ----- | --------- | --------- |
| `--primary-color`            | 主题色         | color | `#3185dc` | `#4a9eff` |
| `--primary-color-foreground` | 主题色上的文字 | color | `#ffffff` | `#ffffff` |
| `--primary-color-hover`      | 主题色悬浮     | color | `#2b76c4` | `#66adff` |
| `--primary-color-active`     | 主题色按下     | color | `#1f5f9e` | `#82bcff` |
| `--primary-color-disabled`   | 主题色禁用     | color | `#a8c8e8` | `#2f4a6b` |

#### 文字（7）

| Token                          | 中文名    | 类型  | 浅色      | 深色      |
| ------------------------------ | --------- | ----- | --------- | --------- |
| `--foreground-color`           | 默认文字  | color | `#333333` | `#cccccc` |
| `--foreground-color-secondary` | 次要文字  | color | `#666666` | `#999999` |
| `--foreground-color-emphasis`  | 强调/标题 | color | `#000000` | `#ffffff` |
| `--foreground-color-active`    | 激活/高亮 | color | `#3185dc` | `#4a9eff` |
| `--foreground-color-disabled`  | 禁用文字  | color | `#a8a8a8` | `#666666` |
| `--foreground-color-inverse`   | 反色文字  | color | `#ffffff` | `#161e35` |
| `--foreground-color-link`      | 链接文字  | color | `#3185dc` | `#4a9eff` |

#### 背景（8）

| Token                         | 中文名      | 类型  | 浅色      | 深色      |
| ----------------------------- | ----------- | ----- | --------- | --------- |
| `--background-color`          | 主背景      | color | `#ffffff` | `#161e35` |
| `--background-color-subtle`   | 浅背景      | color | `#f8f9fb` | `#1a2540` |
| `--background-color-emphasis` | 深背景/表头 | color | `#f8f9fb` | `#242b41` |
| `--background-color-white`    | 卡片白底    | color | `#ffffff` | `#1a2540` |
| `--background-color-hover`    | 悬浮背景    | color | `#f2f5f9` | `#222c47` |
| `--background-color-active`   | 按下背景    | color | `#e9eef5` | `#2a3552` |
| `--background-color-disabled` | 禁用背景    | color | `#f0f0f0` | `#1b2338` |
| `--background-color-inverse`  | 反色背景    | color | `#1f2937` | `#f5f7fb` |

#### 边框与遮罩（5）

| Token                   | 中文名   | 类型  | 浅色              | 深色              |
| ----------------------- | -------- | ----- | ----------------- | ----------------- |
| `--border-color`        | 默认边框 | color | `#c1c1c1`         | `#444444`         |
| `--border-color-light`  | 浅边框   | color | `#dcdfe6`         | `#333333`         |
| `--border-color-strong` | 强边框   | color | `#9a9a9a`         | `#5c5c5c`         |
| `--border-color-focus`  | 聚焦边框 | color | `#3185dc`         | `#4a9eff`         |
| `--overlay-color`       | 弹层遮罩 | color | `rgba(0,0,0,0.5)` | `rgba(0,0,0,0.5)` |

#### 反馈色（8）

| Token                        | 中文名     | 类型  | 浅色      | 深色      |
| ---------------------------- | ---------- | ----- | --------- | --------- |
| `--success-color`            | 成功色     | color | `#67c23a` | `#67c23a` |
| `--success-color-foreground` | 成功色文字 | color | `#ffffff` | `#ffffff` |
| `--warning-color`            | 警告色     | color | `#e6a23c` | `#e6a23c` |
| `--warning-color-foreground` | 警告色文字 | color | `#ffffff` | `#ffffff` |
| `--danger-color`             | 危险色     | color | `#f56c6c` | `#f56c6c` |
| `--danger-color-foreground`  | 危险色文字 | color | `#ffffff` | `#ffffff` |
| `--info-color`               | 信息色     | color | `#909399` | `#909399` |
| `--info-color-foreground`    | 信息色文字 | color | `#ffffff` | `#ffffff` |

#### 字体与排版（18）

| Token                    | 中文名   | 类型   | 默认值（两套相同）                                                                                                |
| ------------------------ | -------- | ------ | ----------------------------------------------------------------------------------------------------------------- |
| `--font-family-base`     | 正文字体 | font   | `-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif` |
| `--font-family-mono`     | 等宽字体 | font   | `"SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace`                                                 |
| `--font-size-xs`         | 字号 XS  | length | `12px`                                                                                                            |
| `--font-size-sm`         | 字号 SM  | length | `13px`                                                                                                            |
| `--font-size-base`       | 基础字号 | length | `14px`                                                                                                            |
| `--font-size-lg`         | 字号 LG  | length | `16px`                                                                                                            |
| `--font-size-xl`         | 字号 XL  | length | `20px`                                                                                                            |
| `--font-size-2xl`        | 字号 2XL | length | `24px`                                                                                                            |
| `--line-height-tight`    | 紧凑行高 | number | `1.25`                                                                                                            |
| `--line-height-base`     | 基础行高 | number | `1.5`                                                                                                             |
| `--line-height-relaxed`  | 宽松行高 | number | `1.75`                                                                                                            |
| `--font-weight-normal`   | 常规字重 | select | `400`                                                                                                             |
| `--font-weight-medium`   | 中等字重 | select | `500`                                                                                                             |
| `--font-weight-semibold` | 半粗字重 | select | `600`                                                                                                             |
| `--font-weight-bold`     | 粗体字重 | select | `700`                                                                                                             |
| `--letter-spacing-tight` | 紧凑字距 | length | `-0.01em`                                                                                                         |
| `--letter-spacing-base`  | 基础字距 | length | `0`                                                                                                               |
| `--letter-spacing-wide`  | 宽松字距 | length | `0.02em`                                                                                                          |

#### 间距（7）

| Token           | 中文名   | 类型   | 默认值 |
| --------------- | -------- | ------ | ------ |
| `--spacing-xxs` | 间距 XXS | length | `2px`  |
| `--spacing-xs`  | 间距 XS  | length | `4px`  |
| `--spacing-sm`  | 间距 SM  | length | `8px`  |
| `--spacing-md`  | 间距 MD  | length | `12px` |
| `--spacing-lg`  | 间距 LG  | length | `16px` |
| `--spacing-xl`  | 间距 XL  | length | `24px` |
| `--spacing-2xl` | 间距 2XL | length | `32px` |

#### 圆角（4）

| Token                  | 中文名   | 类型   | 浅色     | 深色     |
| ---------------------- | -------- | ------ | -------- | -------- |
| `--border-radius`      | 基础圆角 | length | `5px`    | `5px`    |
| `--border-radius-sm`   | 小圆角   | length | `3px`    | `3px`    |
| `--border-radius-lg`   | 大圆角   | length | `8px`    | `8px`    |
| `--border-radius-full` | 全圆角   | length | `9999px` | `9999px` |

#### 阴影（4）

| Token            | 中文名   | 类型   | 浅色                                                   | 深色                             |
| ---------------- | -------- | ------ | ------------------------------------------------------ | -------------------------------- |
| `--shadow-sm`    | 小阴影   | shadow | `0 1px 2px rgba(0,0,0,.06), 0 1px 3px rgba(0,0,0,.10)` | `0 1px 2px rgba(0,0,0,.40)`      |
| `--shadow-md`    | 中阴影   | shadow | `0 4px 12px rgba(0,0,0,.08)`                           | `0 4px 12px rgba(0,0,0,.45)`     |
| `--shadow-lg`    | 大阴影   | shadow | `0 12px 32px rgba(0,0,0,.12)`                          | `0 16px 40px rgba(0,0,0,.55)`    |
| `--shadow-focus` | 聚焦光环 | shadow | `0 0 0 3px rgba(49,133,220,.25)`                       | `0 0 0 3px rgba(74,158,255,.35)` |

#### 动效（4）

| Token                        | 中文名   | 类型   | 默认值                         |
| ---------------------------- | -------- | ------ | ------------------------------ |
| `--transition-duration-fast` | 快过渡   | length | `120ms`                        |
| `--transition-duration-base` | 基础过渡 | length | `200ms`                        |
| `--transition-duration-slow` | 慢过渡   | length | `320ms`                        |
| `--transition-easing`        | 缓动曲线 | select | `cubic-bezier(0.4, 0, 0.2, 1)` |

#### 交互效果（30）

| Token                           | 中文名         | 类型   | 浅色                           | 深色                           |
| ------------------------------- | -------------- | ------ | ------------------------------ | ------------------------------ |
| `--effect-ripple-color`         | 水波纹颜色     | color  | `#000000`                      | `#ffffff`                      |
| `--effect-ripple-opacity`       | 水波纹不透明度 | number | `0.16`                         | `0.24`                         |
| `--effect-ripple-duration`      | 水波纹时长     | length | `500ms`                        | `500ms`                        |
| `--effect-ripple-easing`        | 水波纹缓动     | select | `cubic-bezier(0.2, 0, 0.2, 1)` | `cubic-bezier(0.2, 0, 0.2, 1)` |
| `--effect-ripple-scale`         | 水波纹扩散倍数 | number | `2.4`                          | `2.4`                          |
| `--effect-glow-color`           | 流光主色       | color  | `#3185dc`                      | `#4a9eff`                      |
| `--effect-glow-color-secondary` | 流光辅色       | color  | `#82bcff`                      | `#66adff`                      |
| `--effect-glow-width`           | 流光宽度       | length | `2px`                          | `2px`                          |
| `--effect-glow-blur`            | 流光模糊       | length | `6px`                          | `6px`                          |
| `--effect-glow-opacity`         | 流光不透明度   | number | `0.9`                          | `0.9`                          |
| `--effect-glow-duration`        | 流光周期       | length | `3s`                           | `3s`                           |
| `--effect-glow-easing`          | 流光缓动       | select | `linear`                       | `linear`                       |
| `--effect-lift-distance`        | 抬升距离       | length | `4px`                          | `4px`                          |
| `--effect-lift-shadow-color`    | 抬升投影颜色   | color  | `#0f172a`                      | `#000000`                      |
| `--effect-lift-duration`        | 抬升时长       | length | `240ms`                        | `240ms`                        |
| `--effect-lift-easing`          | 抬升缓动       | select | `cubic-bezier(0.2, 0, 0.2, 1)` | `cubic-bezier(0.2, 0, 0.2, 1)` |
| `--effect-sheen-color`          | 扫光颜色       | color  | `#ffffff`                      | `#ffffff`                      |
| `--effect-sheen-opacity`        | 扫光不透明度   | number | `0.35`                         | `0.28`                         |
| `--effect-sheen-duration`       | 扫光时长       | length | `700ms`                        | `700ms`                        |
| `--effect-sheen-easing`         | 扫光缓动       | select | `ease-out`                     | `ease-out`                     |
| `--effect-spotlight-color`      | 光斑颜色       | color  | `#3185dc`                      | `#4a9eff`                      |
| `--effect-spotlight-opacity`    | 光斑不透明度   | number | `0.18`                         | `0.24`                         |
| `--effect-spotlight-radius`     | 光斑半径       | length | `180px`                        | `180px`                        |
| `--effect-spotlight-duration`   | 光斑渐显时长   | length | `180ms`                        | `180ms`                        |
| `--effect-pulse-color`          | 光晕颜色       | color  | `#3185dc`                      | `#4a9eff`                      |
| `--effect-pulse-blur`           | 光晕模糊       | length | `18px`                         | `18px`                         |
| `--effect-pulse-spread`         | 光晕扩散       | length | `2px`                          | `2px`                          |
| `--effect-pulse-opacity`        | 光晕不透明度   | number | `0.55`                         | `0.7`                          |
| `--effect-pulse-duration`       | 光晕周期       | length | `2.4s`                         | `2.4s`                         |
| `--effect-pulse-easing`         | 光晕缓动       | select | `ease-in-out`                  | `ease-in-out`                  |

effect token 与普通 token 使用同一事实来源：定义落在 `packages/types/src/effect.ts` 的 `EFFECT_TOKEN_DEFS`（key/中文名/类型/明暗默认值），`tokenCatalog.ts` 合并生成 `TOKEN_CATALOG`，效果运行时读同一份默认值，避免 `components → ui` 依赖与两处默认值漂移。`TokenDef` 增加可选 `options?: string[]`，供 `select` 类型（如本组的 easing 与现有 `--transition-easing`）在 Admin 表单生成下拉项。

#### 控件尺寸（3）

| Token                   | 中文名       | 类型   | 默认值 |
| ----------------------- | ------------ | ------ | ------ |
| `--control-height-sm`   | 小控件高度   | length | `28px` |
| `--control-height-base` | 基础控件高度 | length | `32px` |
| `--control-height-lg`   | 大控件高度   | length | `40px` |

### 4.3 展示范围

- **Admin 样式集表单**：全部 103 个 token，按分组折叠展示；「交互效果」组与其它组一样可填。
- **编辑器样式面板**：默认展示 `color`、`length`、`shadow`、`font` 类型；`motion` / `control` / `effect` 主要服务于组件库内部与效果运行时，不在常规样式面板中出现（需要时可在「自定义样式」里直接写）。
- **Token 选择器**：按分组显示，标签使用 `分组 · 中文名`，值为 `var(--token)`；通用样式属性（背景色、文字色、边框等）的选择器**排除 `effect` 分组**，避免把 `--effect-ripple-color` 当背景色使用。`--effect-*` 只在「交互效果」区块按预设消费。

---

## 5. ThemeProvider 设计

### 5.1 文件与导出

新增：

- `packages/ui/src/Themes/tokenCatalog.ts`
- `packages/ui/src/Themes/ThemeProvider.tsx`

`ThemeProvider` 同时通过 `@free-code/ui/src/Themes` 与独立子路径 `@free-code/ui/src/Themes/ThemeProvider` 导出。独立子路径用于只想要 Provider 的场景，避免引入 `themeState` 的模块级副作用。

### 5.2 Props

```ts
interface ThemeProviderProps {
  /** 当前模式；不传则继承父 Provider，再兜底 html.dark */
  mode?: 'light' | 'dark';
  /** 样式集目录；不传则继承 */
  styleSets?: StyleSet[];
  /** 本层追加的有序样式集；不传或 [] 表示不追加 */
  styleSetIds?: string[];
  /** 当前模式的完整基础 token；不传则继承或使用内置 light/dark 默认 */
  tokens?: Partial<Record<string, string>>;
  /** 是否把变量同步到 <html>，供 teleport 弹层使用；默认 false */
  applyToRoot?: boolean;
}
```

### 5.3 上下文

```ts
interface ThemeContext {
  mode: ComputedRef<'light' | 'dark'>;
  styleSetIds: ComputedRef<string[]>;
  styleSets: ComputedRef<StyleSet[]>;
  /** 合并后的核心 token（未经过适配器） */
  tokens: ComputedRef<Record<string, string>>;
  /** 最终 CSS 变量（核心 + EP + vxe + 根层 layout） */
  vars: ComputedRef<Record<string, string>>;
}
```

`ThemeProvider` 在 `setup` 中 `provide(themeContextKey, context)`，子 Provider 通过 `inject` 继承。

### 5.4 合并顺序

```ts
const parent = inject(themeContextKey, null);

const mode = computed(() => props.mode ?? parent?.mode.value ?? fallbackModeFromHtml());

const styleSets = computed(() => props.styleSets ?? parent?.styleSets.value ?? []);

const styleSetIds = computed(() => [...(parent?.styleSetIds.value ?? []), ...(props.styleSetIds ?? [])]);

const baseTokens = computed(() => {
  if (props.tokens) return { ...(mode.value === 'dark' ? darkTokens : lightTokens), ...props.tokens };
  // 以父级**基础** token 为底：元素级样式集是替换页面级，不能继承页面样式集的颜色
  if (parent) return parent.baseTokens.value;
  return mode.value === 'dark' ? darkTokens : lightTokens;
});

const mergedTokens = computed(() => ({
  ...baseTokens.value,
  ...composeStyleSetTokens(styleSets.value, styleSetIds.value, mode.value),
}));

const vars = computed(() => ({
  ...resolveThemeTokens(mergedTokens.value),
  ...(parent ? {} : resolveLayoutVars()),
}));
```

关键点：

1. **id 继承，token 不继承父级结果**：父级 `styleSetIds` 进入本层一起选「最后一条」，基础 token 则取父级的 `baseTokens`（不含任何样式集）。
2. **替换在最后一层落地**：`composeStyleSetTokens` 只返回最后一条可用样式集的 token；本层声明了元素级样式集就由它胜出，否则沿用页面那条。
3. **适配器最后跑**：`--el-*` / `--vxe-*` 始终基于合并后的核心 token 重新计算，所以样式集改 `--primary-color` 后，EP 的 light-3 等色阶也会跟着变。
4. **布局变量只在根层**：避免元素级 Provider 把 `--app-aside-width` 之类的布局常量重复写进子树。

### 5.5 渲染

```tsx
return () => (
  <div
    data-theme-scope
    data-theme-mode={mode.value}
    data-theme-version={version.value}
    style={{
      display: 'contents',
      colorScheme: mode.value,
      color: vars.value['--foreground-color'],
      fontFamily: vars.value['--font-family-base'],
      fontSize: vars.value['--font-size-base'],
      lineHeight: vars.value['--line-height-base'],
      letterSpacing: vars.value['--letter-spacing-base'],
      ...vars.value,
    }}
  >
    {slots.default?.()}
  </div>
);
```

设计说明：

- `display: contents` 让包装层不生成盒子，不打断 flex/grid 布局；但元素仍在 DOM 中，CSS 变量与可继承属性会继续向子元素传递。
- `colorScheme` 让原生控件、滚动条、表单控件跟随明暗。
- `color`、`fontFamily` 等可继承属性显式写在包装层，保证没有自己设置文字颜色的子组件也能继承主题。
- `data-theme-mode` 与 `data-theme-version` 是给非响应式消费者（ECharts canvas、第三方脚本）观察用的。

### 5.6 版本号

```ts
const version = ref(0);
watch(
  () => vars.value,
  () => {
    version.value += 1;
  },
  { deep: true, flush: 'post' },
);
```

ECharts 等消费者无法感知 CSS 变量变化，需要通过 `data-theme-version` 的变更触发重新解析与重绘。

### 5.7 applyToRoot

Element Plus 的 Dialog / Drawer / Tooltip / Message 以及部分第三方组件会 teleport 到 `body`，它们不在 Provider 的 DOM 子树里，无法继承 CSS 变量。

`applyToRoot` 为 true 时：

- 把 `vars` 写入 `document.documentElement.style`；
- 写入前记录每个 key 的旧内联值；
- 更新时恢复不再存在的 key；
- 卸载时恢复所有旧值；
- 使用 `flush: 'post'`，保证在 `themeState` 的 `html.dark` 同步之后执行。

只在 renderer 根 Provider 开启；编辑器画布不开启。

### 5.8 与现有主题系统的关系

- `themeState`（`packages/ui/src/Themes/themeState.ts`）继续负责编辑器/管理端自身的明暗切换与 `<html>` 默认变量。
- **亮暗只能读 `useTheme().isDark`（或 `[data-theme-scope]` 的 `data-theme-mode`），不要用 vueuse 的 `useDark()`**：后者按系统偏好初始化并回写 `<html>.dark`，一个跟随亮暗的组件挂载就能把整套界面的主题切走（`JsonViewer`、`useECharts` 都踩过）。
- `ThemeProvider` 负责页面子树；它不修改 `html.dark`，只消费传入的 `mode`。
- 根 Provider 的 `applyToRoot` 会覆盖 `themeState` 写入的内联变量；卸载时恢复，因此不会破坏编辑器/管理端。
- `ThemeScope` 删除：它只被 `apps/renderer/src/views/demo/index.tsx` 使用，迁移后无消费方。

### 5.9 效果 token 与 Provider 的关系

`--effect-*` 与普通 token 走同一条继承链，不需要 Provider 特殊处理：

- CSS-only 效果（边框流光）由浏览器直接解析继承变量，元素级 Provider 自动生效；
- JS 效果（水波纹）在 `pointerdown` 或挂载时用 `getComputedStyle(el).getPropertyValue('--effect-*')` 读取，天然跟随最新主题；
- 实现阶段要核对 `resolveThemeTokens` / `vars` 是**透传全部** `STYLE_SET_TOKEN_KEYS`，而不是只白名单旧的 73 个，否则 effect token 会在到达 CSS 前被丢掉；
- 元素级 Provider 必须包在组件 VNode **外侧**，`vEffect` 仍以组件根元素为目标，才能读到最近作用域。

---

## 6. 适配层

### 6.1 函数拆分

`packages/ui/src/Themes/varConfig.ts`：

```ts
/** 核心 token + Element Plus + vxe，不含布局常量 */
export function resolveThemeTokens(tokens: CoreTokens): ThemeVars;

/** 布局常量，只给根 Provider / applyToRoot 使用 */
export function resolveLayoutVars(): ThemeVars;

/** 向后兼容：等价于 { ...resolveThemeTokens(tokens), ...layoutVars } */
export function resolveTheme(tokens: CoreTokens): ThemeVars;
```

### 6.2 Element Plus 映射

在现有映射基础上补齐：

| 类别   | 输出                                                                            |
| ------ | ------------------------------------------------------------------------------- |
| 主色   | `--el-color-primary` + `light-3/5/7/8/9` + `dark-2`                             |
| 反馈色 | success / warning / danger / info 各一组，含 `light-3/5/7/8/9`、`dark-2`        |
| 文本   | `--el-text-color-primary/regular/secondary/placeholder/disabled`                |
| 背景   | `--el-bg-color`、`--el-bg-color-page`、`--el-bg-color-overlay`                  |
| 填充   | `--el-fill-color`、`light`、`lighter`、`extra-light`、`dark`、`darker`、`blank` |
| 边框   | `--el-border-color`、`light`、`lighter`、`extra-light`、`dark`、`darker`        |
| 遮罩   | `--el-mask-color`、`--el-mask-color-extra-light`、`--el-overlay-color-lighter`  |
| 字体   | `--el-font-family`、`--el-font-size-base`                                       |
| 圆角   | `--el-border-radius-base`、`-small`、`-round`、`-circle`                        |
| 阴影   | `--el-box-shadow`、`-light`、`-lighter`、`-dark` 映射到 `--shadow-*`            |
| 动效   | `--el-transition-duration`、`--el-transition-duration-fast`                     |

> 注意：不要把 `--el-*` 写进样式集。样式集只允许 catalog 中的核心 token；`--el-*` 永远由适配器派生，避免用户绕过适配层产生不一致。

### 6.3 vxe-table 映射

对齐 admin 深色主题已经验证过的 19 个变量：

- `--vxe-ui-font-color`、`--vxe-ui-font-lighten-color`、`--vxe-ui-font-darken-color`、`--vxe-ui-font-disabled-color`、`--vxe-ui-font-primary-color`、`--vxe-ui-font-primary-hover-color`、`--vxe-ui-font-primary-tinge-color`；
- `--vxe-ui-layout-background-color`、`--vxe-ui-table-header-background-color`、`--vxe-ui-table-header-font-color`、`--vxe-ui-table-footer-background-color`、`--vxe-ui-table-border-color`、`--vxe-ui-table-row-hover-background-color`、`--vxe-ui-table-row-striped-background-color`、`--vxe-ui-table-row-hover-striped-background-color`、`--vxe-ui-table-row-current-background-color`、`--vxe-ui-table-row-hover-current-background-color`、`--vxe-ui-table-row-checkbox-checked-background-color`、`--vxe-ui-loading-background-color`。

`--vxe-ui-loading-background-color` 改用 `--overlay-color`（毛玻璃 token 已移除，不再作为来源）。

### 6.4 颜色计算兼容

`packages/utils/src/color.ts` 的 `mixColor` 目前只接受 6 位 hex。需要：

- 支持 `#rgb`、`#rrggbb`、`rgb()`、`rgba()`；
- 解析失败时返回 CSS `color-mix()` 表达式，例如：
  `color-mix(in srgb, var(--primary-color) 70%, var(--background-color))`；
- 保持现有调用签名不变。

这样 admin 取色器输出的 `rgb(...)` 也能正确生成 EP 色阶。

### 6.5 效果 token 的适配边界

`--effect-*` 不做 Element Plus / vxe-table 映射：它们只由效果运行时和全局效果样式消费。适配器保持原样透传即可，不新增派生变量。

---

## 7. 交互效果层（Effect Layer）

### 7.1 职责分层

| 层             | 负责                                   | 不负责                  |
| -------------- | -------------------------------------- | ----------------------- |
| 样式集 / Token | 颜色、不透明度、时长、缓动、宽度、强度 | 事件绑定、DOM、动画编排 |
| EffectPreset   | 行为、事件、动画、清理                 | 主题值来源              |
| 元素配置       | 选择效果、启用/禁用、少量 token 覆盖   | 跨元素统一编排          |

样式集不能单独「开启」水波纹/流光；效果必须由元素配置选择。这样样式集仍只描述外观，行为由注册表提供。

### 7.2 配置模型

`packages/types/src/effect.ts`（由 `index.ts` 导出）：

```ts
export type EffectType = 'ripple' | 'glowBorder';
export type EffectTokenKey = Extract<StyleSetTokenKey, `--effect-${string}`>;

interface EffectConfigBase {
  /** 默认 true；false 时保留配置但不播放 */
  enabled?: boolean;
  /** 覆盖单个 effect token，key 必须是 --effect-* */
  tokens?: Partial<Record<EffectTokenKey, string>>;
}
export interface RippleEffectConfig extends EffectConfigBase {
  type: 'ripple';
  /** 首期固定 pointerdown（含键盘 Enter/Space） */
  trigger?: 'pointerdown';
}
export interface GlowBorderEffectConfig extends EffectConfigBase {
  type: 'glowBorder';
  /** 默认 always */
  trigger?: 'always' | 'hover';
}
export type EffectConfig = RippleEffectConfig | GlowBorderEffectConfig;
```

`packages/types/src/index.ts` 的 `ConfigType` 增加：

```ts
interface ConfigType {
  // 现有字段...
  effects?: EffectConfig[];
}
```

示例：

```json
{
  "type": "Button",
  "config": {
    "props": { "label": "提交" },
    "effects": [
      { "type": "ripple" },
      {
        "type": "glowBorder",
        "trigger": "hover",
        "tokens": { "--effect-glow-color": "#22d3ee" }
      }
    ]
  }
}
```

`config.effects` 是页面 JSON 的一部分：保存走 `pageStore.$state` 整份序列化，后端零改动；`resolveConfig` 的 `cloneDeep` 会保留它。

### 7.3 运行时接入

采用 **Vue 指令 + `withDirectives`**，而不是全局 `EffectHost`：

```tsx
// packages/components/src/FreeRender/FreeRender.tsx
const effects = resolvedConfigs.value[element.id]?.effects;
const vnode = <Component ... />;
// 只要有配置就挂指令，是否播放交给 enabled —— 条件式挂载不会补跑 mounted
return effects?.length
  ? withDirectives(vnode, [[vEffect, { effects, enabled: props.effectsEnabled !== false }]])
  : vnode;
```

```tsx
// apps/editor/src/components/EditorFreeRender/index.tsx
const effects = resolvedConfig.value?.effects;
const vnode = <Component ... />;
// 有配置就挂指令；画布编辑态也播放（纯视觉，不影响拖拽/选中），配置后立即有反馈
return effects?.length
  ? withDirectives(vnode, [[vEffect, { effects, enabled: true }]])
  : vnode;
```

> ⚠️ `vEffect` 必须在元素有 effect 配置时**始终挂载**。Vue 只在挂载时执行 `mounted`；渲染时按开关条件性增删指令的话，状态切换不会有任何效果。运行时在 `updated` 里比较 `enabled` 与配置签名，负责启动/停止。

选择指令而不是全局宿主的理由：

- 现有组件渲染器全部单根且带 `data-id`（只有 `BaseComponent`、`FreeRender`、`Page`、`DataCard/Schema.tsx` 等基础设施文件例外）。
- 指令直接拿到组件根元素，不需要 DOM 查询、`MutationObserver` 或事件委托。
- 每个元素独立挂载/更新/卸载，天然支持元素级 Provider 与异步组件。
- 不引入 `packages/components → @free-code/ui` 依赖；运行时放在 `packages/components/src/Effects/`。

`packages/components/src/Effects/types.ts` 的预设契约：

```ts
export interface EffectPreset {
  type: EffectType;
  label: string;
  /** 与 EFFECT_TOKEN_DEFS 同源的兜底值，供无 ThemeProvider 时使用 */
  tokenDefaults: Partial<Record<EffectTokenKey, string>>;
  /** 挂载并返回清理句柄 */
  mount: (target: HTMLElement, config: ResolvedEffectConfig, context: EffectContext) => EffectInstance;
  /** 编辑器「播放」按钮：即使 enabled=false 也能单次演示 */
  playOnce?: (target: HTMLElement, config: ResolvedEffectConfig, context: EffectContext) => void;
}

export type EffectTrigger = 'pointerdown' | 'always' | 'hover';
export type ResolvedEffectConfig = EffectConfig & {
  enabled: boolean;
  trigger: EffectTrigger;
};

export interface EffectContext {
  /** 读取当前作用域下的 token 值：getComputedStyle(el) → tokenDefaults */
  getToken: (key: EffectTokenKey) => string;
  prefersReducedMotion: () => boolean;
}

export interface EffectInstance {
  update?: (config: ResolvedEffectConfig, context: EffectContext) => void;
  play?: () => void;
  destroy: () => void;
}
```

注册表为 `Record<EffectType, EffectPreset>`，新增类型必须登记；未知 `type` 只告警一次并跳过。

约束与兜底：

- 多根组件上 `withDirectives` 不生效（Vue 会告警并忽略）；需要包一层真实盒子，或改用 `onVnodeMounted` 拿 `vnode.el`。
- 异步组件（`defineAsyncComponent`）的 loading fallback 可能先挂载再卸载；指令钩子必须幂等，状态按 `WeakMap<HTMLElement, ...>` 记录、可重复 destroy。
- 嵌套效果用 `data-effect-pointer-owner` 仲裁：指针类效果只由**最近的**标记元素触发（沿祖先链查找，命中自身才播放），不调用 `stopPropagation`，父级与业务事件照常。
- 指令 `updated` 比较 `enabled` + 配置签名：关闭时 destroy、开启时 mount；`unmounted` 兜底清理。

### 7.4 水波纹（ripple）

- 触发：`pointerdown`（仅主键）+ 键盘 Enter/Space（从元素中心扩散）。
- 坐标：`getBoundingClientRect()` + `clientX/clientY`。
- DOM：在组件根内追加一层 `span.fc-ripple-layer`（`position:absolute; inset:0; overflow:hidden; border-radius:inherit; pointer-events:none`），每次点击在其内部追加 `span.fc-ripple`，动画从 `scale(0)` 到 `scale(1)` 并淡出。
- 裁剪交给 layer 的 `overflow:hidden` + `border-radius:inherit`，**不改宿主的 overflow**，避免弄坏下拉/弹层类组件。
- 尺寸：最终直径 = `max(width, height) * var(--effect-ripple-scale)`（默认 2.4，足以覆盖点击点到最远角），以点击点为圆心向外扩散。
- token：`--effect-ripple-color`、`--effect-ripple-opacity`、`--effect-ripple-duration`、`--effect-ripple-easing`、`--effect-ripple-scale`。
- 宿主：仅当 computed `position` 为 `static` 时临时补 `position:relative`，精确记录原始内联值与 priority，destroy 时还原。
- 并发上限 4 个；`animationend`/`animationcancel` 自动移除；卸载/配置变更时清理监听与残留 DOM。
- `prefers-reduced-motion: reduce` 时跳过动画。
- `display:inline` 与 `display:table-*` 的根上 `position:relative` 不可靠，首期跳过并告警。

### 7.5 边框流光（glowBorder）

- 纯 CSS：在组件根内追加 `span.fc-glow-border` 层，`conic-gradient` + `mask` 只保留边框环。
- 触发：常亮（`fc-glow-border`）或悬浮（`fc-glow-border--hover`，由宿主 `data-effect-glow` 属性驱动 opacity 过渡）。
- token：`--effect-glow-color`、`--effect-glow-color-secondary`、`--effect-glow-width`、`--effect-glow-blur`、`--effect-glow-opacity`、`--effect-glow-duration`、`--effect-glow-easing`。
- 角度动画：用 `@property --fc-glow-angle` 注册为可动画的 `<number>`，`conic-gradient(from calc(var(--fc-glow-angle) * 1deg), ...)`；不支持 `@property` 的浏览器退化为静态渐变。
- 布局：层默认 `inset: 0` 画在元素边框内侧，避免被 `overflow:hidden` 裁掉；仅当 computed `position` 为 `static` 时补 `position:relative`；`isolation:isolate` 建立层叠上下文；`pointer-events:none`，只画边框环，不遮挡内容。需要外发光时再按 `overflow` 情况选择负 `inset`。
- 悬浮触发用 opacity 过渡；常亮触发持续动画，元素多时建议默认悬浮。
- `prefers-reduced-motion: reduce` 时停止旋转，只保留静态渐变。

### 7.6 悬浮抬升（hoverLift）

- 触发：`:hover`（纯 CSS）；配置只有 `hover` 一种触发，不提供常亮。
- 做法：给宿主加 `fc-hover-lift` 类，悬停时设置独立的 `translate` 属性（不是 `transform`），避免覆盖宿主自己的内联 `transform`；同时叠加一层由 `--effect-lift-distance` 推导的投影。
- token：`--effect-lift-distance`、`--effect-lift-shadow-color`、`--effect-lift-duration`、`--effect-lift-easing`。元素级覆盖写在宿主内联变量上（CSS 规则读取的是宿主自身的变量）。
- 宿主内联 `box-shadow` 会压过类里的投影（内联优先），但抬升本身不受影响。
- 跳过 `display:contents` / `inline`：这两种盒子没有可平移的矩形。
- 编辑器「播放」加一次性 `fc-hover-lift-play` 动画，700ms 后移除，不改变悬停行为。
- `prefers-reduced-motion: reduce` 时关闭过渡与试玩动画。

### 7.7 悬浮扫光（sheen）

- 触发：`:hover`；宿主属性 `data-effect-sheen` 驱动 CSS 选择器。
- DOM：`span.fc-sheen-layer`（绝对定位、`overflow:hidden`、`border-radius:inherit`）内放 `span.fc-sheen-band`（斜向渐变带，`skewX(-18deg)`）。
- 动画只在 hover 态挂 `animation`：从 `left:-60%` 扫到 `120%`；移出后回到起点，不会反向扫回。
- token：`--effect-sheen-color`、`--effect-sheen-opacity`、`--effect-sheen-duration`、`--effect-sheen-easing`。
- 跳过 `display:contents` / `inline`；宿主的定位与层叠上下文按引用计数租用，destroy 时归还。
- 编辑器「播放」插入一层 `fc-sheen-band--play` 临时层，按时长自动移除。
- `prefers-reduced-motion: reduce` 时不扫光。

### 7.8 指针光斑（spotlight）

- 触发：`:hover` 显示、`pointermove` 跟随；宿主属性 `data-effect-spotlight`。
- DOM：`span.fc-spotlight`，`radial-gradient(circle var(--effect-spotlight-radius) at var(--fc-spot-x) var(--fc-spot-y), ...)`。
- 指针移动只把相对宿主的百分比坐标写进层上的 `--fc-spot-x` / `--fc-spot-y`，不移动 DOM、不读写布局（每次移动一次 `getBoundingClientRect`）。
- token：`--effect-spotlight-color`、`--effect-spotlight-opacity`、`--effect-spotlight-radius`、`--effect-spotlight-duration`；淡入淡出由 opacity 过渡完成。
- 跳过 `display:contents` / `inline`；编辑器「播放」用 `fc-spotlight--play` 展示一次静态光斑。
- `prefers-reduced-motion: reduce` 时去掉过渡，只保留渐显。

### 7.9 呼吸光晕（pulseGlow）

- 触发：常亮（`fc-pulse-glow--always`）或悬浮（`fc-pulse-glow--hover` + 宿主 `data-effect-pulse`）。
- DOM：`span.fc-pulse-glow`，同时画外发光与 `inset` 内发光；宿主 `overflow:hidden` 裁掉外发光时内发光仍可见。
- 动画只改层自身 opacity（`fc-pulse-breathe` 在 `--effect-pulse-opacity` 的 30% 与 100% 之间往返），不逐帧重算阴影。
- token：`--effect-pulse-color`、`--effect-pulse-blur`、`--effect-pulse-spread`、`--effect-pulse-opacity`、`--effect-pulse-duration`、`--effect-pulse-easing`。
- 跳过 `display:contents` / `inline`；编辑器「播放」临时叠一层常亮层，跑完一个周期移除。
- `prefers-reduced-motion: reduce` 时停止呼吸，常亮 / 悬浮都保留静态光晕。

### 7.10 样式注入、清理与可访问性

- `packages/components/src/Effects/styles.ts` 导出 `ensureEffectStyles()`，首次挂载时向 `document.head` 注入一个 `<style data-fc-effects>`，全局只注入一次。
- 指令 `mounted` / `updated` / `unmounted` 负责挂载、差量更新、清理；按配置签名比较，避免每次渲染重复挂载。
- 元素级 token 覆盖写在**效果层自身**的 `style.setProperty()` 上（层在组件根内部，天然覆盖继承值），不污染宿主内联样式；更新时 diff 并移除过期 key。唯一例外是 `hoverLift`：样式规则由宿主自身读取变量，覆盖直接写在宿主内联变量上。
- 宿主 `position` / `isolation` 由 `hostStyles.ts` 按引用计数租用（`acquireHostStyles` / `releaseHostStyles`）：同元素多个效果时，先销毁的那个不会还原掉其余效果仍需要的定位与层叠上下文。
- 清理范围：事件监听、效果层 DOM、class、层上的内联变量、临时 `position`/`isolation`。
- 可访问性：`prefers-reduced-motion` 降级；水波纹不拦截点击；键盘触发保留。
- 性能：只动画 `translate` / `transform` / `opacity` 与注册过的 `--fc-glow-angle`；限制并发；常亮流光 / 常亮光晕建议在元素多时改用悬浮。
- 取值优先级：元素 `tokens` > 元素级样式集 > 页面样式集 > 明暗基础默认值 > 预设 `tokenDefaults`。

### 7.11 范围与后续

- 已实现：`ripple`、`glowBorder`、`hoverLift`、`sheen`、`spotlight`、`pulseGlow`。
- 后续：`tilt`（3D 倾斜跟随指针）、`enterReveal`（IntersectionObserver 入场）、`happyClick`（粒子/多段动画）、事件动作 `playEffect`（复用注册表）、页面级效果总开关、效果时间轴。

---

## 8. 数据模型与 API

### 8.1 类型

`packages/types/src/index.ts`：

```ts
interface ConfigType {
  // 现有字段...
  /** 元素级样式集 id；undefined 表示继承父级 */
  styleSetId?: string;
  /** 交互效果列表；顺序即效果层叠加顺序 */
  effects?: EffectConfig[];
}

interface PageSchema {
  // 现有字段...
  /** 页面级样式集；undefined 跟随模块，[] 表示不使用 */
  styleSetIds?: string[];
}
```

`StyleSet` 不变：

```ts
interface StyleSet {
  id: string;
  code: string;
  name: string;
  description?: string;
  status: 'enabled' | 'disabled';
  /** 核心 token + 保留键 __mode */
  tokens: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}
```

### 8.2 Store

`packages/store/src/modules/page.ts`：

```ts
interface PageState {
  // 现有字段...
  styleSetIds?: string[];
}
```

⚠️ `styleSetIds` **必须同时出现在 `state()` 的返回值里**（值为 `undefined`）。Pinia 4 的 options store 用 `toRefs(pinia.state.value[id])` 建 store 属性，只在接口上声明的字段会游离在 `$state` 之外：`$patch` 改不到、`modelValue` 之外的读取虽然能 reactive，但 `$state` 序列化会**整份丢掉**——保存、页面 JSON 预览、AI 上下文、发布快照读到的都是「跟随模块」。

`setPageData` 增加：

```ts
this.styleSetIds = Array.isArray(data.styleSetIds) ? data.styleSetIds : undefined;
```

**不要把 `undefined` 归一成 `[]`**：前者表示「跟随模块」，后者表示「显式不使用」。

保存链路不需要改：编辑器顶栏保存时序列化的是整份 `pageStore.$state`：

```ts
const schema = JSON.parse(JSON.stringify(toRaw(pageStore.$state)));
```

字段在 `state()` 里就会自动进入 schema；值为 `undefined` 时 `JSON.stringify` 省略该键，后端仍读到「跟随模块」。

### 8.3 元素级编辑

`packages/store/src/modules/editor.ts` 新增：

```ts
setElementStyleSet(elementId: string, styleSetId?: string) {
  // 写 elementsMap[elementId].config.styleSetId
  // styleSetId 为空时删除该字段
  // 这是一次离散操作，需要进入撤销历史
}

setElementEffects(elementId: string, effects?: EffectConfig[]) {
  // 写 elementsMap[elementId].config.effects
  // 空数组 / undefined 时删除该字段
  // _captureHistory('配置交互效果')
}
```

现有 `editElementStyle` 不记历史，是既有缺口，本次不扩大范围。

### 8.4 各端接口现状

| 端       | 文件                                        | 行为                                                                              |
| -------- | ------------------------------------------- | --------------------------------------------------------------------------------- |
| Admin    | `apps/admin/src/api/modules/styleSet.ts`    | `POST /styleSets/list` 返回裸数组；客户端过滤/分页；`create/update` 接收 `tokens` |
| Editor   | `apps/editor/src/api/modules/styleSet.ts`   | `GET /modules/detail?id=` → `styleSetIds` → 逐个 `POST /styleSets/detail`         |
| Renderer | `apps/renderer/src/api/modules/styleSet.ts` | `getStyleSetsApi(ids)` 按 id 顺序逐个取 detail                                    |
| Module   | `apps/admin/src/api/modules/module.ts`      | 局部保存 `styleSetIds`；`number[]` 在边界转 `string[]`                            |

`__mode` 不需要任何接口改动：它只是 `tokens` map 中的一个普通字符串键。

---

## 9. 各端流程

### 9.1 Admin

#### 样式集表单

`apps/admin/src/views/stylesets/components/StyleSetFormDialog.tsx`：

- 删除手写的 14 项 `tokenFields`；
- 遍历 `TOKEN_CATALOG`，按 `TOKEN_GROUPS` 分组；
- 每组用 `ElCollapse` + 一个 `FormList`（`FormList` 现有的 `isGroup` 是横向分组，不适合 85 项，不修改它）；
- 控件由 `TokenDef.type` 决定：
  - `color` → `ElColorPicker`（`show-alpha`，`color-format: rgb`）
  - `length` / `number` → `ElInput`（如 `8px`、`1.5`）
  - `select` → `ElSelect`
  - `shadow` / `font` → `ElInput` + 常用值快捷选项
- 基本信息增加「适用模式」：浅色 / 深色 / 通用，写入 `tokens.__mode`；
- `restoreDefault` 按当前模式取 `defaultLight` / `defaultDark`；
- 提交前调用 `normalizeStyleSetTokens`，确保只写合法 key + `__mode`。

「交互效果」组由 catalog 自动出现（12 项），Admin 不需要为效果行为做任何 CRUD：样式集只填外观参数。

#### 列表

`apps/admin/src/views/stylesets/index.tsx`：

- 增加「模式」列：`readStyleSetMode` → 浅色 / 深色 / 通用；
- 增加「Token 数」列：`Object.keys(sanitizeStyleSetTokens(tokens)).length`。

#### 模块关联有序清单

`apps/admin/src/views/modules/detail.tsx`：

- 用新增的 `OrderedStyleSetList` 替换 `ElCheckboxGroup`；
- 每行：勾选框 + 名称 + 模式标签 + 上移 / 下移；
- 勾选追加到末尾，取消移除；
- **列表越靠后优先级越高**；
- 保存仍走 `updateModuleApi(moduleId, { styleSetIds })`；
- 数据源继续用分页循环 `getAllStyleSetsApi`（`pageSize: 100`），避免只看到第一页。

### 9.2 Editor

#### 共享 Catalog

新增 `apps/editor/src/composables/useStyleSetCatalog.ts`：

```ts
const cache = new Map<string, StyleSet[]>();

export function useStyleSetCatalog() {
  const pageStore = usePageStore();
  const moduleId = computed(() => pageStore.moduleId || '');
  const styleSets = computed(() => cache.get(moduleId.value) || []);
  const enabledStyleSets = computed(() => styleSets.value.filter((s) => s.status === 'enabled'));
  const moduleStyleSetIds = computed(() => /* 从模块详情拿，缓存 */);
  const effectivePageStyleSetIds = computed(() =>
    resolvePageStyleSetIds(pageStore.styleSetIds, moduleStyleSetIds.value),
  );

  async function ensureCatalog() {
    // 按 moduleId 去重加载；加载后写入 cache 并触发响应式更新
  }

  return { styleSets, enabledStyleSets, effectivePageStyleSetIds, ensureCatalog };
}
```

- `PageSetting`、`PageInfo`、`Editor` 三处共用；
- 模块切换时按 `pageStore.moduleId` 重新加载；
- 现在 `getStyleSetsByModuleApi` 只返回样式集，不返回模块的 `styleSetIds`；需要同时获取模块详情并在 composable 内缓存，或扩展 editor 的 `getStyleSetsByModuleApi` 返回 `{ styleSetIds, styleSets }`。

#### 页面级三态

新增共享组件 `apps/editor/src/components/PageStyleSetConfig.tsx`，替换 `PageSetting` 与 `PageInfo` 中重复的逻辑：

- 模式选择：跟随模块 / 不使用 / 自定义；
- 自定义时显示模块已启用样式集的有序清单（勾选 + 上移 / 下移）；
- 写 `pageStore.styleSetIds`：
  - 跟随模块 → `undefined`
  - 不使用 → `[]`
  - 自定义 → `string[]`
- 展示当前生效列表与每个样式集的模式标签；
- **删除所有 `document.documentElement.style` 写入**。

#### 画布 Provider

`apps/editor/src/views/editor/components/Editor/index.tsx`：

```tsx
const { isDark, light, dark } = useTheme();
const { styleSets, effectivePageStyleSetIds } = useStyleSetCatalog();

<ThemeProvider
  mode={isDark.value ? 'dark' : 'light'}
  tokens={isDark.value ? dark : light}
  styleSets={styleSets.value}
  styleSetIds={effectivePageStyleSetIds.value}
>
  <div style={pageStore.config.style}>
    <EditorFreeRender elements={pageStore.elements || []} />
  </div>
</ThemeProvider>;
```

- Provider 包住页面内容层，而不是整个编辑器；
- 工具栏、左右面板继续使用 `themeState` 的编辑器主题；
- 元素级 Provider 由 `EditorFreeRender` 在组件外层追加。

#### 元素级 Provider

`apps/editor/src/components/EditorFreeRender/index.tsx`：

```tsx
const styleSetId = resolvedConfig.value?.styleSetId;
const effects = resolvedConfig.value?.effects;

const content = (
  <Component
    componentRef={dropRefs['default']}
    {...omit(props.element, ['elements', 'slots'])}
    {...Components.buildEventHandlers(resolvedConfig.value?.events, dataStore)}
    config={resolvedConfig.value}
    v-slots={buildSlots()}
  />
);

// 有配置就挂指令；编辑态也播放，配置后立即有反馈
const withEffects = effects?.length ? withDirectives(content, [[vEffect, { effects, enabled: true }]]) : content;

return styleSetId ? <ThemeProvider styleSetIds={[styleSetId]}>{withEffects}</ThemeProvider> : withEffects;
```

- 拖放 ref 仍绑在组件根上；
- `data-id` 选择逻辑不变；
- Provider 的 `display: contents` 不影响布局；
- 指令目标在 Provider 内部，元素级 token 覆盖可被 `getComputedStyle` 读到。

#### 样式面板

`apps/editor/src/views/editor/components/RightPanel/components/StyleConfig/`：

1. **元素级样式集选择器**
   - 选中元素时在面板顶部显示；
   - 选项：`继承父级`（`undefined`）+ 模块已启用样式集；
   - 绑定 `config.styleSetId`，调用 `editorStore.setElementStyleSet`。

2. **`TokenSelect`**
   - 新增文件 `TokenSelect.tsx`；
   - 使用 `ElSelect` + `ElOptionGroup`，按 token 分组；
   - 选项值 `var(--token)`；
   - 末尾提供「自定义值」。

3. **`InputUnit` 三态解析**

   重写 `packages/ui/src/Form/InputUnit.tsx` 的解析逻辑：

   - 单位下拉增加「Token…」与「原始值」；
   - 切回长度时恢复上一次字面值（无则 `0`）；
   - 保持 `v-model` 字符串协议，所有调用点不用改。

   | 形态   | 识别                     | 行为                             |
   | ------ | ------------------------ | -------------------------------- |
   | 长度   | `10px`、`50%`、数字      | 原有输入 + 单位下拉              |
   | Token  | `var(--x)`               | 输入区换成 `TokenSelect`         |
   | 原始值 | `auto`、`calc(...)`、`0` | 单行输入，单位下拉显示「原始值」 |

4. **`BoxContainerInput`**
   - 继续复用 `InputUnit`；
   - 四边都可单独选 token；
   - `all` 模式选 token 时输出单个 `var(--spacing-md)`。

5. **`ThemeColorInput`**
   - 选项改为 `getTokenOptions({ type: 'color' })`（按分组）；
   - 保留「自定义颜色」；
   - 对不在选项中的 `var(--x)` 生成「自定义变量 · `key`」选项，避免旧配置被清空。

6. **样式面板扩展**
   - 现有「布局」「外观」保留；
   - 新增「字体」区块：`fontFamily`、`fontSize`、`fontWeight`、`lineHeight`、`letterSpacing`、`textAlign`、`color`；
   - 外观区补充 `opacity`、`boxShadow`；
   - 删除 `constants.ts` 中硬编码的 `BACKGROUND_COLOR_OPTIONS` / `BORDER_COLOR_OPTIONS`，改用 catalog。

7. **交互效果**
   - 新增文件 `EffectConfig.tsx`，放在「样式面板」末尾；
   - 效果列表：添加 / 移除 / 排序，可选 `ripple`、`glowBorder`、`hoverLift`、`sheen`、`spotlight`、`pulseGlow`；
   - 每个效果：启用开关、触发方式（流光：常亮 / 悬浮）、参数覆盖（颜色、宽度、时长等，按预设声明的 token 生成控件）；
   - 写入 `editorStore.setElementEffects`，进入撤销历史；参数在 `change` / blur 时提交，避免逐字符快照整页；
   - 「播放」按钮调用 `playOnce`，不修改 `enabled`；
   - 画布编辑态即播放（纯视觉层 `pointer-events:none`，不拦截选中 / 拖拽），配置后立即有反馈。

### 9.3 Renderer

#### RendererRoot

`packages/renderer/src/RendererRoot.tsx` 新增 props：

```ts
interface RendererRootProps {
  // 现有 props...
  styleSets?: StyleSet[];
  styleSetIds?: string[];
  mode?: 'light' | 'dark';
  baseTokens?: Partial<Record<string, string>>;
  applyThemeToRoot?: boolean; // 默认 true
  effectsEnabled?: boolean; // 默认 true，关闭后整页不播放交互效果
}
```

渲染：

```tsx
<ThemeProvider
  mode={props.mode}
  styleSets={props.styleSets}
  styleSetIds={props.styleSetIds}
  tokens={props.baseTokens}
  applyToRoot={props.applyThemeToRoot}
>
  <FreeRender
    elements={props.elements}
    elementsMap={props.elementsMap}
    registry={props.registry}
    effectsEnabled={props.effectsEnabled !== false}
    renderThemeScope={(styleSetId, content) => <ThemeProvider styleSetIds={[styleSetId]}>{content}</ThemeProvider>}
  />
</ThemeProvider>
```

`packages/renderer/package.json` 需要增加 `"@free-code/ui": "workspace:*"`。

`FreeRender` 增加：

```ts
renderThemeScope?: (styleSetId: string, content: VNode, key: string) => VNode;
effectsEnabled?: boolean; // 默认 true；false 时不给任何元素挂载效果
```

`apps/renderer` 本身已经依赖 `@free-code/ui`，不需要改。

#### Demo

`apps/renderer/src/views/demo/index.tsx`：

1. 读取页面与模块；
2. 计算生效页面 id：`resolvePageStyleSetIds(page.styleSetIds, module.styleSetIds)`；
3. 收集元素 id：`collectElementStyleSetIds(page.elementsMap)`；
4. 一次性拉取：`uniqueStyleSetIds([...pageIds, ...elementIds])` → `getStyleSetsApi`；
5. 传入 `RendererRoot`；
6. 删除 `mergedTokens`、`resolveTheme`、`ThemeScope` 相关代码。

#### ECharts

`packages/plugins/src/echarts/theme.ts`（token 主题工厂）：

- `buildTokenTheme(element)`：一次 `getComputedStyle` 读出语义 token，现算主题对象 —— `color`（品牌主色 + 一组固定顺序的预设分类色相，亮暗各一套）、`textStyle / title / legend / tooltip`、四类坐标轴（轴线、刻度、标签、分隔线）、`dataZoom`、`markPoint`；
- 系列色板**不再取语义 token 列表**：`--foreground-*` 是灰阶文字色，数据项一多（饼图几十项）就会循环出灰白色；预设色相在各自表面上通过了相邻对色相分离与对比度校验，超过 9 个系列从第一个色相继续循环；
- 无 ThemeProvider 作用域时按亮暗退回 JSON 主题；token 缺失时用 `FALLBACK_COLORS` 兜底；
- `readScopeMode(element)` 取最近 `[data-theme-scope]` 的 `data-theme-mode`；`resolvePalette(element)` 供 option 默认 palette 复用。

`packages/plugins/src/echarts/useECharts.ts`：

- option 里的 `var(--x)` / `var(--x, fallback)` 在 `setOption` 前按当前作用域解析成具体值（canvas 不解析 CSS 变量）；
- 主题对象序列化结果作为「token 指纹」：指纹变化 → `dispose()` → `echarts.init(el, theme)` → 重新 `setOption`；未变化只更新 option；
- 观察最近 `[data-theme-scope]` 的 `data-theme-mode` / `data-theme-version`（`MutationObserver`）：切亮暗、换样式集都会让 Provider 提升版本号，从而触发重建；
- 没有 ThemeProvider 时由同一个 `MutationObserver` 观察 `<html>` 的 class；**不要用 `useDark()`**，它按系统偏好初始化并回写 `<html>.dark`。

代表性硬编码颜色（`CardPro`、`DataCard`、`ChartPro`、各图表默认色）改为 token；不要求一次清空所有硬编码色。

`packages/components/src/Page/Page.tsx` 的默认 `color: '#000'` 改为 `var(--foreground-color)`。

---

## 10. 兼容性与迁移

| 场景                                      | 行为                                            |
| ----------------------------------------- | ----------------------------------------------- |
| 存量页面没有 `styleSetIds`                | `undefined` → 跟随模块，与今天一致              |
| 存量页面有 `styleSetIds: []`              | 显式不使用                                      |
| 存量样式集没有 `__mode`                   | 按 `both` 生效                                  |
| 存量样式集只有旧词表中的 13 个 key        | 其余 token 走基础默认值                         |
| 存量样式集包含 `--background-color-glass` | 应用与保存时忽略，不报错                        |
| 存量元素没有 `config.styleSetId`          | 完全继承父级                                    |
| 存量元素没有 `config.effects`             | 不播放任何效果，其余行为不变                    |
| `config.effects` 含未知 `type`            | 忽略并只告警一次                                |
| `config.effects` 含未知 token key         | 忽略该覆盖，继续使用样式集/默认值               |
| 样式集没有 effect token                   | 走基础默认值                                    |
| 编辑器编辑态                              | 立即播放（效果层不拦截指针，不影响选中 / 拖拽） |
| 组件是多根节点                            | 指令不生效；需包一层或改用 `vnode.el`           |
| 用户开启 `prefers-reduced-motion`         | 水波纹跳过，流光停止旋转                        |
| 旧样式值是 `var(--x)` 但不在 catalog      | 样式面板显示「自定义变量」，不会被清空          |
| 旧样式值是 `auto` / `calc(...)`           | `InputUnit` 进入原始值模式，不被改写            |
| 后端                                      | 不改 DTO、不改接口、不迁移数据                  |

---

## 11. 实施顺序

按依赖排序，一次性交付：

1. **Types**
   - `packages/types/src/styleSet.ts`
   - `packages/types/src/effect.ts`：`EffectType`、`EffectConfig`、`EffectTokenKey`、`EFFECT_TOKEN_DEFS`
   - `ConfigType.styleSetId` / `ConfigType.effects`
   - `PageSchema.styleSetIds`
   - 从 `packages/types/src/index.ts` 导出

2. **Catalog 与适配器**
   - `packages/ui/src/Themes/tokenCatalog.ts`（合并 `EFFECT_TOKEN_DEFS`）
   - `packages/ui/src/Themes/varConfig.ts` 拆分 / 扩展
   - `packages/utils/src/color.ts` 的 `mixColor` 兼容

3. **Provider**
   - `packages/ui/src/Themes/ThemeProvider.tsx`
   - `packages/ui/src/Themes/index.ts` 导出调整
   - 删除 `ThemeScope`

4. **Effect 运行时**
   - `packages/components/src/Effects/`
   - `registry.ts`、`directive.ts`、`styles.ts`、`ripple.ts`、`glowBorder.ts`

5. **Store**
   - `PageState.styleSetIds`
   - `setPageData`
   - `setElementStyleSet`
   - `setElementEffects`

6. **渲染链路**
   - `packages/components/src/FreeRender/FreeRender.tsx` 的 `renderThemeScope` 与 `vEffect`
   - `apps/editor/src/components/EditorFreeRender/index.tsx`
   - `packages/renderer/src/RendererRoot.tsx` 的 `effectsEnabled`
   - `packages/renderer/package.json`

7. **Admin**
   - 样式集表单（自动包含「交互效果」组）
   - 样式集列表
   - 模块有序关联清单

8. **Editor**
   - `useStyleSetCatalog`
   - `PageStyleSetConfig`
   - 画布 Provider
   - `EditorFreeRender` 元素级 Provider + `vEffect`
   - 样式面板 token 化
   - 「交互效果」区块

9. **Renderer / ECharts**
   - demo 改造
   - `useECharts` token 解析
   - 代表性硬编码色 token 化

10. **清理**
    - 删除重复的 `applyTokens/clearTokens`
    - 删除硬编码颜色选项
    - 更新注释与文档

---

## 12. 验证方案

### 12.1 静态检查

ESLint 当前不可用，使用 Prettier 与各包 typecheck：

```bash
npx prettier --check <改动文件>

pnpm --filter @free-code/types typecheck
pnpm --filter @free-code/ui typecheck
pnpm --filter @free-code/plugins typecheck
pnpm --filter @free-code/components typecheck
pnpm --filter @free-code/renderer typecheck
pnpm --filter @free-code/store typecheck
pnpm --filter editor typecheck
pnpm --filter admin typecheck
pnpm --filter renderer typecheck
```

### 12.2 Admin

1. 新建浅色集、深色集、通用集，分别覆盖不同的品牌色、字体、间距、圆角。
2. 模块关联三个样式集，调整顺序，保存后刷新确认顺序持久化。
3. 样式集列表显示正确的模式与 token 数。
4. 编辑样式集，`__mode` 正确往返。

### 12.3 Editor

1. 打开关联模块的页面：
   - 页面级「跟随模块」生效；
   - 切到深色模式只应用深色集；
   - 「不使用」回到基础主题；
   - 「自定义」只列模块已关联的集合。
2. 选中一个容器，设置元素级样式集：
   - 只有该子树变化；
   - 未定义的 token 继续继承；
   - 撤销 / 重做可回退。
3. 样式面板：
   - 宽度、内边距、字号、背景色、文字颜色可选 token；
   - 保存后重进页面值仍是 `var(--x)`；
   - `auto`、`calc(...)` 不被破坏。
4. 画布切深色：
   - 页面内容跟随；
   - 工具栏、左右面板不受页面样式集影响。

### 12.4 Renderer

1. 带 `pageId` 预览：
   - 页面级 + 元素级样式集同时生效；
   - 元素级只覆盖自己定义的 token。
2. EP 弹层（Dialog / Drawer / Message）继承根样式。
3. ECharts：
   - 颜色随样式集变化；
   - 切换明暗后图表不残留旧色；
   - tooltip / legend 颜色正常。

### 12.5 交互效果

1. Renderer：
   - 按钮配置水波纹，点击出现扩散并自动清理；
   - 配置边框流光，常亮 / 悬浮均生效。
2. 嵌套样式集：元素级 Provider 内的效果颜色 / 时长跟随局部样式集；外层样式集改变时 `getComputedStyle` 读到新值。
3. 明暗切换：effect token 的深色值生效；流光不残留旧色。
4. 编辑器：
   - 编辑态与预览态都播放，切换预览不重复挂载；
   - 保存刷新后 `config.effects` 保留；
   - 撤销 / 重做可回退。
5. 嵌套仲裁：父子都配水波纹时只有最近的 `data-effect-pointer-owner` 扩散，业务 onClick 照常。
6. 异步组件：TablePro / ChartPro 在水波纹配置下，加载完成后的真实根能正常挂载，无重复层。
7. token 透传：`--effect-*` 确实写到了根上，而不是只白名单旧 73 个。
8. 可访问性：`prefers-reduced-motion` 下无扩散 / 无旋转。
9. 清理：删除元素或关闭效果后，无残留 DOM、监听和内联变量；宿主 `position` 已还原。

### 12.6 回归

1. 没有 `styleSetIds` 的存量页面仍跟随模块。
2. 没有 `__mode` 的存量样式集按 `both` 生效。
3. 保存 → 刷新，`styleSetIds` 与元素 `styleSetId` 都在 schema 中。
4. 旧样式集只覆盖原来的 13 个保留变量（或包含已移除的 `--background-color-glass`）时，新增 token 走默认值，已移除 key 被忽略，不报错。
5. 旧样式值 `var(--x)` / `auto` / `calc(...)` 不被样式面板改写。
6. 没有 `config.effects` 的存量页面完全不变。
7. `git status` 不包含 `packages/request/**`。
8. 不提交，由用户提交。

---

## 13. 已知限制与后续扩展

### 13.1 已知限制

- 元素级只切样式集，不单独切明暗。
- 编辑器画布不 `applyToRoot`，画布内 teleport 弹层不会继承页面样式集；renderer 根会。
- ECharts canvas 不认 CSS 变量，依赖 JS 解析与版本变更重绘。
- 新增 token 需要同时修改 `STYLE_SET_TOKEN_KEYS` 与 `TOKEN_CATALOG`。
- 页面级自定义只能选模块已关联的样式集。
- `mixColor` 对极端颜色格式（如 `hsl()`、`lab()`）走 `color-mix()` 兜底，旧浏览器可能不支持。
- 当前效果只有水波纹 / 边框流光 / 悬浮抬升 / 悬浮扫光 / 指针光斑 / 呼吸光晕，没有「快乐点击」/ 粒子。
- 样式集不能开启效果，只能提供外观参数。
- 流光平滑旋转依赖 `@property`，旧浏览器退化为静态渐变；大面积 `blur` 在低端设备上有成本。
- 水波纹层按 `border-radius: inherit` 裁剪，复杂圆角（非统一值）可能不精确；`display:inline` / `table-*` 根定位不可靠，首期跳过。
- 水波纹坐标基于 `getBoundingClientRect()`：祖先带 `scale` 时需换算，带 `rotate` 时无法准确，首期不补偿。
- `withDirectives` 依赖组件单根（元素 / 单根组件链）；多根、Fragment、远程组件不生效，只告警跳过。
- 异步组件的 loading fallback 可能先挂载再卸载，实现必须幂等。
- 画布编辑态即播放：常亮流光会让每个配置元素常驻一个合成层，元素很多时建议用悬浮触发。

### 13.2 后续可扩展

- Token 引用其他 token（如 `--primary-color-hover: color-mix(...)` 已天然支持，可进一步做 UI 层引用选择）。
- 样式集继承 / 基础模板。
- 样式集导入 / 导出（JSON）。
- 样式集版本化与发布快照。
- 页面级「仅覆盖部分 token」的轻量覆盖层。
- 元素级多选批量设置样式集。
- 主题切换动画与过渡。
- `happyClick` 预设与 `--effect-happy-*` token。
- 事件动作 `playEffect`（复用注册表）。
- 页面级效果总开关 / 无障碍偏好。
- 效果参数可视化编辑与试玩。

---

## 14. AI 生成样式集（Admin）

管理端「样式集管理」可以按自然语言需求生成一套 token 草稿：AI 只负责出值，**保存仍由用户确认**。纯逻辑（context 组装 + 输出归一）在 `packages/ai/src/drafts/styleSetDraft.ts`，界面走 `AiInlineAssistant` 轻量助手（`apps/admin/src/views/stylesets/components/AiStyleSetAssistant.tsx`）。

### 14.1 场景发现

- 场景 **只能** 取自 `GET /api/ai/config` 返回的 `scenes`（AI 对接文档要求不要在前端发送未知 `scene`）。
- 匹配顺序：先认 `style_generate / style_set_generate / style-set-generate / styleset_generate / theme_generate`，再按 `/style.*(set|theme|token)/i`、`/(set|theme|token).*generate/i` 兜底。
- 找不到匹配场景时，入口按钮仍可见但发送被禁用，并展示「AI 服务未开通样式集生成场景（当前可用：…）」，把已开通的场景名原样列出。后端登记场景后即自动可用，前端不需要改。

### 14.2 请求

复用 `POST /api/ai/chat/stream`（SSE），请求体在 `packages/ai/src/stream/types.ts` 的 `AiStreamSceneRequest` 形状上扩展：

```json
{
  "conversationId": "（meta 回填，用于「继续调整」）",
  "scene": "style_generate",
  "message": "绿色能源风格，浅色为主，主色深绿，圆角小",
  "context": {
    "styleSetSchema": {
      "version": 1,
      "locale": "zh-CN",
      "mode": "both",
      "tokens": [
        {
          "key": "--primary-color",
          "label": "主题色",
          "group": "品牌色",
          "type": "color",
          "defaultLight": "#3185dc",
          "defaultDark": "#4a9eff"
        }
      ],
      "rules": ["只输出 JSON…", "tokens 的 key 必须取自 tokens 列表…"],
      "outputExample": { "name": "青山绿主题", "mode": "light", "tokens": { "--primary-color": "#2f8f5b" } }
    },
    "currentStyleSet": { "name": "…", "description": "…", "mode": "light", "tokens": { "--primary-color": "#2f8f5b" } }
  }
}
```

- `styleSetSchema.tokens` 是 `STYLE_SET_TOKEN_KEYS` × `TOKEN_CATALOG` 的完整快照（85 项），也是模型唯一可用的 key 来源。
- 第二轮及以后带 `currentStyleSet`（当前草稿），让后端在同一会话里做「在现有样式集上调整」；同时回传 `conversationId`。
- `styleSetSchema` / `currentStyleSet` 只是 `context` 里的字段，后端不需要为样式集新增接口或 DTO。

### 14.3 响应解析

`done` 到达后按顺序尝试：

1. `done.result.schema`（结构化）；
2. `done.result.content` 或 `done.content` 里的 JSON（先剥 ```json 围栏，再试整段 `JSON.parse`，最后取首个 `{` 到末个 `}`）。

接受的形状：`{ tokens }`、`{ styleSet: { tokens } }`、顶层直接是 token 键。处理规则：

| 规则                            | 行为                                                                  |
| ------------------------------- | --------------------------------------------------------------------- |
| key 不在 `STYLE_SET_TOKEN_KEYS` | 丢弃并列入 `ignoredKeys`，弹框里提示「已忽略词表外的键」              |
| `mode`                          | 只接受 `light / dark / both`，其它值回退到 `readStyleSetMode(tokens)` |
| `name / description / code`     | `code` 收敛为 `[a-z0-9_-]`、最长 50；都只是表单预填，用户可改         |
| `done.truncated === true`       | 仅预览，不提供「应用到表单」                                          |
| 有 JSON 但没有 `tokens`         | 报「AI 结果里没有 tokens，无法识别为样式集」                          |
| 流式 `delta`                    | 只做生成中的即时反馈（原始文本），不参与解析                          |

### 14.4 应用到表单

「应用到表单」只把草稿写入 `StyleSetFormDialog` 的 `draft` prop（名称 / 描述 / 模式 / token），打开的是**新建**表单；用户点「保存」才发 `POST /styleSets/create`。预览卡用 `{ ...getBaseTokens(draft.mode), ...draft.tokens }` 作为局部 CSS 变量，保证缺省 token 取该模式的基础值，而不是继承 Admin 当前主题。

### 14.5 非目标

- 不做「AI 直接改已保存的样式集」：编辑态不接收草稿，避免误覆盖。
- 不做批量 / 多套候选：一轮一个草稿，不满意可「继续调整」或「重新开始」。
- 不在前端补场景（不硬编码 `scene`），也不在缺场景时偷偷降级到 `page_generate`。

---

## 附录 A：关键决策记录

| 决策           | 选择                                 | 理由                                                   |
| -------------- | ------------------------------------ | ------------------------------------------------------ |
| 组合模型       | 模式标签 + 按模式单选 + 替换         | 一套配色完整生效，避免多套拼出来的「缝合」主题         |
| Provider 层级  | 页面级 + 元素级                      | 页面统一主题，元素局部变化                             |
| 元素级语义     | 替换页面级                           | 子树不会混着两套配色，未定义的 token 回落到平台默认    |
| 页面级语义     | 三态（跟随 / 不使用 / 自定义）       | 显式表达「没有配置」与「配置为空」                     |
| token 命名     | 沿用现有语义名 + 扩展                | 降低迁移成本                                           |
| 词表范围       | 基础层全套                           | 一次建立完整设计语言                                   |
| 模式存储       | `tokens.__mode`                      | 后端零改动                                             |
| Provider 实现  | provide/inject + `display: contents` | 可嵌套、无布局副作用                                   |
| 元素级接入     | render prop                          | 避免 `packages/components` 依赖 `@free-code/ui`        |
| teleport       | 根 Provider `applyToRoot`            | 解决 EP 弹层不继承子树变量                             |
| 效果归属       | Token + EffectPreset 注册表          | 样式集只负责外观，行为与主题解耦                       |
| 首批效果       | 水波纹 + 边框流光                    | 覆盖 JS 与 CSS 两类实现，后续追加四个悬停 / 指针类效果 |
| 效果接入       | `vEffect` 指令 + `withDirectives`    | 无需 DOM 查询 / 事件委托，生命周期与元素天然对齐       |
| 效果配置存储   | `config.effects`                     | 页面 JSON 不透明存储，后端零改动                       |
| 编辑器播放     | 编辑态 + 预览态                      | 配置后立即有反馈；效果层不拦截指针，不影响选中 / 拖拽  |
| 效果参数优先级 | 元素 `tokens` > 样式集 > 基础默认    | 局部可覆盖，未覆盖继续继承                             |
| 存量兼容       | 缺省 `both` / 缺省跟随模块           | 不迁移数据、不改变现有行为                             |

## 附录 B：关键文件清单

| 层         | 文件                                                                                                                                                                                                                                                                                                              |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 类型       | `packages/types/src/styleSet.ts`、`packages/types/src/effect.ts`、`packages/types/src/index.ts`                                                                                                                                                                                                                   |
| 效果运行时 | `packages/components/src/Effects/`（`registry.ts`、`directive.ts`、`styles.ts`、`ripple.ts`、`glowBorder.ts`、`index.ts`）                                                                                                                                                                                        |
| Token      | `packages/ui/src/Themes/tokenCatalog.ts`、`varConfig.ts`                                                                                                                                                                                                                                                          |
| Provider   | `packages/ui/src/Themes/ThemeProvider.tsx`、`Themes/index.ts`                                                                                                                                                                                                                                                     |
| 颜色       | `packages/utils/src/color.ts`                                                                                                                                                                                                                                                                                     |
| Store      | `packages/store/src/modules/page.ts`、`modules/editor.ts`                                                                                                                                                                                                                                                         |
| 渲染       | `packages/components/src/FreeRender/FreeRender.tsx`、`apps/editor/src/components/EditorFreeRender/index.tsx`、`packages/renderer/src/RendererRoot.tsx`                                                                                                                                                            |
| Admin      | `apps/admin/src/views/stylesets/components/StyleSetFormDialog.tsx`、`views/stylesets/index.tsx`、`views/modules/detail.tsx`                                                                                                                                                                                       |
| Editor     | `apps/editor/src/composables/useStyleSetCatalog.ts`、`apps/editor/src/components/PageStyleSetConfig.tsx`、`apps/editor/src/views/editor/components/Editor/index.tsx`、`apps/editor/src/components/EditorFreeRender/index.tsx`、`.../StyleConfig/*`（含 `EffectConfig.tsx`）、`packages/ui/src/Form/InputUnit.tsx` |
| Renderer   | `apps/renderer/src/views/demo/index.tsx`、`packages/plugins/src/echarts/useECharts.ts`                                                                                                                                                                                                                            |
