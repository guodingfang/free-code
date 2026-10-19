---
name: component-generator
description: 把 Element Plus 组件生成并接入 @free-code/components 组件库（三件套 + 六处接线）。当用户说「加一个 XX 组件」「把 element-plus 的 XX 接进来」「组件库里还缺 XX」「生成一个 XX 表单组件」「为什么我新加的组件拖不进画布」时使用。只处理 element-plus 里已有的组件；自研/复杂组件（TablePro、ChartPro、Tabs 等）不在此列。
---

# Element Plus 组件生成

把「element-plus 里有的组件」变成「组件库里可拖拽、属性面板可配的组件」，一次生成 3 个文件并自动改好 4 个注册文件。

## 核心命令

```bash
node scripts/gen-component.mjs --ep <ElXxx> --type <Type> --group <Group> --name <中文名> [--icon lucide:x]
```

| 参数 | 说明 | 示例 |
| --- | --- | --- |
| `--ep` | element-plus 的组件名（导出名） | `ElCascader`、`ElColorPicker` |
| `--type` | 组件库里的类型名 —— 目录名 / 注册表 key / 代码变量名 | `Cascader`、`ColorPicker` |
| `--group` | 编辑器分组 id：`Form` / `BasicComp` / `LayoutComp` / `Functional` / `Charts` / `Scene` / `Layouts` | 表单类一律 `Form` |
| `--name` | 左侧组件库显示的中文名 | `级联选择` |
| `--icon` | lucide 图标名，省略则用 `lucide:square` | `lucide:list-tree` |

先加 `--dry-run` 看产物，确认后再去掉落盘。

## 工作流

### 1. 确认名称

`--ep` 必须是 element-plus 的真实导出名。不确定就先列出来：

```bash
node -e "import('element-plus').then(m=>console.log(Object.keys(m).filter(k=>/^El[A-Z]/.test(k)).join('\n')))"
```

写错名字脚本会直接报错，并给出近似候选。

### 2. 试跑

```bash
node scripts/gen-component.mjs --ep ElRate --type Rate --group BasicComp --name 评分 --icon lucide:star --dry-run
```

### 3. 落盘 + 自动接线

去掉 `--dry-run` 执行。脚本会：

- 新建 `packages/components/src/{组目录}/{Type}/{Type}.tsx`（渲染）、`Schema.ts`（属性面板配置）、`index.ts`（导出）
- 自动插入六处接线：组 `index.ts` 的导出、`FreeRender/registry.ts` 的 `componentRegistry` 条目与 `configRegistry` 的 import + 条目、编辑器 `apps/editor/src/config/components.ts` 的分组条目、`packages/icons/src/componentIconMap.ts` 的图标
- 接线一律插到**同组最后一项之后**，保持原有分组与注释不被打乱

### 4. 验证（必做）

```bash
node scripts/audit-components.mjs --only <Type>       # 期望 0 条发现
pnpm typecheck                                         # 全量类型检查
npx prettier --check "packages/components/src/{组目录}/{Type}/*.ts*"
```

审计脚本会核对六处接线、attrs ↔ config.props 一致性、表单值绑定等，是新组件唯一可靠的验收手段。

### 5. 抛光中文标签

EP 的属性名是英文，脚本先用内置词典翻译，**翻不到的回落到英文说明并在末尾列出待补清单**。收尾时把清单里的条目补进 `scripts/gen-component.mjs` 的 `LABELS`，然后重跑生成。

### 6. 建议实机冒烟

```bash
pnpm dev:editor  # 9538
```

左侧组件库确认新组件在对应分组下 → 拖入画布 → 右侧属性面板逐项改动，确认画布即时响应。静态检查只能验到「配置被读取」，真正生效只有实机可验。

## 属性是怎么选的

不用手工维护属性表 —— 读的是 element-plus 自带的 `web-types.json`（109 个组件，每个 prop 的名字/类型/默认值/说明都有）。

**进面板**：能映射到编辑器支持的六种控件的属性

| EP 类型 | 控件 |
| --- | --- |
| `boolean` | `Switch` |
| `string` | `Input` |
| `number` | `InputNumber` |
| `'a' \| 'b' \| ...` 字符串字面量联合 | `Select`（选项自动生成） |

**不进面板**：数组 / 对象 / 函数 / 组件 / Slot 类型；以及 `modelValue`（由 `useFieldValue` 接管双向绑定）、纯布局与无障碍属性。脚本会把它们全部列出来并说明原因。

想额外暴露某个被跳过的属性（比如 cascader 的字段映射 `props`），手工在 `Schema.ts` 的 `attrs` 里加一条，并在 `config.props` 补上默认值。

## 生成的两套模板

脚本按 `--group` 决定用哪套：

**表单类（`--group Form`）** —— 对齐现有 `FormItems/Input`，`formItem` / `formWrap` 双层：

```tsx
const model = useFieldValue(() => props.config);
return () => {
  const { id, type, config } = props;
  const { formItem, formWrap } = config.props || {};
  return (
    <ElFormItem {...formItem} style={config?.style} data-id={id} data-type={type}>
      <ElColorPicker {...formWrap} v-model={model.value} />
    </ElFormItem>
  );
};
```

> `v-model={model.value}` + `useFieldValue` 是**必须**的：表单值要双向绑到 `varStore.values[formItem.name]`。漏了它组件就是个不受控控件 —— 面板配了不生效、表单拿不到值。（现存 12 个表单组件有这个缺陷，审计规则 E1 会报。）

**非表单类** —— 直通 `config.props`，包装层补 `componentRef` 与插槽回退（`FreeRender/Render.tsx` 对每个组件都会传 default 插槽，不回退则树上的子元素静默不渲染）：

```tsx
<div ref={componentRef} style={config?.style} data-id={id} data-type={type}>
  <ElRate {...config.props} />
</div>
```

**包装层的显示模式**：脚本内置一张行内组件表（`INLINE_COMPONENTS` = ElTag / ElButton / ElImage / ElText / ElLink / ElSpace，即 EP 自己声明为 `inline-flex` / `inline-block` 的那批）。命中表时自动产出：

```tsx
<div ref={componentRef} style={{ display: 'inline-block', ...config?.style }} data-id={id} data-type={type}>
```

`display` 放在展开**之前**是有意的：默认行内块，样式面板里显式选过「显示」就以用户为准。反过来写（`{...config?.style, display: 'inline-block'}`）会让面板的显示下拉彻底失效 —— `Button.tsx` 原先就是这个写法，已修。

**表外的组件一律保持裸 `div` 块级，不要手改成行内**。图表类必须块级：其 Schema 只设 `height` 不设 `width`（如 `PieChart/Schema.ts`），靠块级父层撑宽，而 ECharts 的 canvas 是 `position:absolute` 不撑宽 —— 包装层改成 `inline-block` 会收缩到 0 宽，图表直接不可见。`ElDivider` / `ElTable` 同理需要整行宽度。要新增行内组件，往脚本的 `INLINE_COMPONENTS` 里加 `--ep` 名即可。

## 常见问题

**生成的组件拖不进画布** → 六处接线漏了。跑 `node scripts/audit-components.mjs --only <Type>`，A1–A8 会指出具体哪一处。

**属性面板出现空白行** → `attrs` 里用了 `StaticControl` 不支持的控件类型（只支持 `Input` / `TextArea` / `Switch` / `Select` / `InputNumber` / `ColorPicker`）。审计规则 B7 会报。需要关联页面变量时，统一用 `{ type: 'function', rendererName: 'FieldNameSelect', name: '<属性名>' }`（`props.valueMode: 'expression'` 存 `{{ vars.xxx }}`，默认存变量名）。两种模式下对象变量都会展开到属性级：expression 模式存 `{{ vars.searchParams.size }}`，name 模式存路径 `searchParams.size` 作为表单项字段名（`useFieldValue` 按路径读写）。

**面板改了没反应** → 组件没读 `config.props`，或表单类没接 `useFieldValue`。规则 E1/E2 会报。

**想加属性到已有组件** → 不用重新生成。直接编辑 `Schema.ts` 的 `attrs` 加一条、`config.props` 补默认值，然后 `node scripts/audit-components.mjs --only <Type>` 验证双向一致。

## 边界

- **只做 element-plus 里已有的组件。** 自研或复杂组件（`TablePro`、`ChartPro`、`Tabs`、`Form`、`Grid` 等）手工编写 —— 它们有插槽、嵌套子树、数据源等 `web-types.json` 描述不了的东西。
- **生成的是接线骨架，不是业务逻辑。** 需要自定义行为（数据源加载、联动、插槽渲染）时，在生成结果上继续改，别指望脚本写出来。
- **`--force` 会覆盖已有目录**，只在明确要重建时用。
