# 质量门禁与测试集成

本文是仓库的质量控制基线：**改完代码跑什么、测试写在哪、注释怎么留、死代码怎么判定**。新增或修改功能时按本文执行，不要只在本地"点一遍"就提交。

## 1. 质量门禁

按顺序执行，四道全绿才算完成：

| 门禁 | 命令                                                            | 要求                                                                      |
| ---- | --------------------------------------------------------------- | ------------------------------------------------------------------------- |
| 类型 | `pnpm typecheck`（全仓）+ `pnpm typecheck:tests`                | 0 error                                                                   |
| 测试 | `pnpm test`                                                     | 全部通过，新增逻辑必须有对应用例                                          |
| 格式 | `npx prettier --check <改动文件>`                               | 与 Prettier 配置一致                                                      |
| 构建 | `pnpm build` 或改动应用的 `npx vite build` + `npx vite preview` | `#app` 有内容、控制台无异常、首屏不出现 echarts / TablePro / monaco chunk |

补充说明：

- **ESLint 已恢复**：`eslint.config.mjs` 为 flat config（ESLint 10），`pnpm lint` 全仓 0 error；`pnpm exec prettier --check` 仍用于校验格式。
- 涉及真实接口的改动，用编辑器 dev（9538）做一次冒烟：画布渲染、接口数据、变量、字典、错误提示各看一遍。**只读探测真实后端，禁止写操作**。
- 生产构建的坑集中在 `packages/internal/vite-config` 的分块配置，构建门禁不能只看 `vite build` 成功，必须 `preview` 后打开页面。

## 2. 测试怎么跑

```bash
pnpm test          # vitest run，单次
pnpm test:watch    # 监听模式
pnpm typecheck:tests
```

- 运行器：Vitest 5（根 `vitest.config.ts`，`environment: 'node'`）。
- 用例位置：仓库根 `tests/`，按领域分目录（`utils/`、`store/`、`request/`、`components/`、`ai/`）。
- 用例**不进**各 package 的 `tsconfig.include`，所以不会污染包产物的声明构建；类型由 `tests/tsconfig.json` 单独检查。
- 导入直接指向源码（如 `../../packages/store/src/modules/editor/treeUtils`），不经过构建产物，改完源码即可测。

## 3. 现有覆盖

| 用例                                       | 覆盖内容                                                                                           |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| `tests/utils/expression.test.ts`           | 表达式引擎：属性/索引、运算符、三元、数组与对象字面量、白名单作用域、条件求值、模板插值            |
| `tests/utils/apiEnvelope.test.ts`          | 业务信封判定、`unwrap` 成功/失败/非信封、错误文案回落                                              |
| `tests/utils/apiForm.test.ts`              | 请求方法判定、请求头行模型互转、结果映射双向转换与 trim 差异                                       |
| `tests/utils/stylesAndVariables.test.ts`   | CSS 字符串解析、变量值按类型互转                                                                   |
| `tests/store/interceptors.test.ts`         | 前置/后置拦截器：增删头与参数、body 路径赋值、超时、mock/fail 短路、按环境取值、条件放行、计算列   |
| `tests/store/treeUtils.test.ts`            | 树查找/删除/插入/换位/子孙收集（含具名插槽）                                                       |
| `tests/store/cloneUtils.test.ts`           | 扁平条目与轻量树互转、ID 重映射、复制改名、Tabs 选中键处理、脏数据兜底                             |
| `tests/request/presetInterceptors.test.ts` | 解包成功/业务失败抛错、`responseReturn`、1002 换牌与重放、排队等待、401 分支、传输层错误文案       |
| `tests/components/apiData.test.ts`         | 场景组件数据提取（strict / loose 两种语义）                                                        |
| `tests/utils/apiNormalize.test.ts`         | 后端字段收敛：状态、id（雪花 id 不转数字）、分页信封                                               |
| `tests/ai/json.test.ts`                    | 模型输出取 JSON：代码围栏、前后说明、直接数组、非法文本                                            |
| `tests/ai/apiDraft.test.ts`                | AI 接口草稿：方法/参数白名单、契约字段树收敛与上限、嵌套信封、正文兜底解析                         |
| `tests/ai/structureDraft.test.ts`          | AI 结构草稿：表格列/图表系列收敛、目标错配提示、样例字段比对、context 截断                         |
| `tests/ai/applyScope.test.ts`              | AI 局部应用：只替换选中子树、保留挂载位置与父级、旧子孙清理、具名插槽、元素缺失失败                |
| `tests/ai/mockDraft.test.ts`               | AI Mock：包装层剥离、信封保留、体积上限、围栏/正文兜底、context 样例裁剪                           |
| `tests/ai/copyDraft.test.ts`               | AI 文案：目标扫描白名单、targetId 校验、重复/未知条目、预览格式                                    |
| `tests/ai/diagnoseDraft.test.ts`           | AI 诊断：检查项回填与去重、未知 issueId 告警、定位 id 校验、纯文本兜底、context 截断               |
| `tests/ai/actionDraft.test.ts`             | AI 事件动作：接口/变量白名单、参数重建、重置路径收敛、动作上限、纯文本拒绝、context 投影与截断     |
| `tests/ai/variableDraft.test.ts`           | AI 变量：命名与重复校验、类型兜底与默认值重建、上限、字段扫描、context 投影                        |
| `tests/ai/dictDraft.test.ts`               | AI 字典：编码/条目校验与去重、已有字典跳过、上限、单对象兼容、预览格式                             |
| `tests/ai/contractDraft.test.ts`           | AI 契约补全：路径收集/解析、未知路径与已有描述跳过、枚举过滤、分页指针校验、只填空白的合并         |
| `tests/ai/styleSetDraft.test.ts`           | AI 样式集：结构化/正文两路解析、词表外 token 忽略、mode 回落、编码收敛、context 的 currentStyleSet |
| `tests/store/copyValues.test.ts`           | 文案批量写入：顶层/两级/表格列字段、非字符串与危险键拒绝、不新建字段                               |

## 4. 怎么写新测试

1. **优先测纯函数**：不依赖 DOM、Pinia 实例和网络的逻辑（树操作、表达式、normalize、请求拦截器）改动风险最高，收益也最高。
2. **构造最小输入**，用 `analyze`-式断言（输入 → 输出），不要复制实现细节。
3. **不要 mock 业务模块**；只在边界 mock 外部协作者（如 axios 实例、`ElMessage`）。
4. **修 bug 先写失败用例**，再改实现，防止回归。
   - 例：表达式引擎方法调用丢失 `this`（`roles.includes(...)` 抛错）、`"{{ a }}:{{ b }}"` 被误判成单表达式——两处都由测试先暴露。
5. 新增导出工具函数时，同目录或对应 `tests/` 子目录补一组用例；纯类型定义不需要。

## 5. 注释规范

注释只保留**代码本身说不出来的信息**，其余一律删除：

- **保留**：不变量与约束、隐藏的顺序依赖、平台/构建陷阱（如分块循环依赖导致白屏）、后端契约怪癖、`@deprecated` 与工具指令（`@ts-ignore`、`eslint-disable`、`prettier-ignore`、`/// <reference>`）。
- **删除**：复述代码的注释、与 TS 类型重复的 `@param`/`@returns`、装饰性分隔条、历史叙事（"之前/旧版..."）、被注释掉的代码。
- **压缩**：保留的注释控制在 1–2 行；一句话说清"为什么"，不复述"做了什么"。
- **AI 生成**：默认不写注释；只有遇到上述保留项时才补 1 行，不要为每个函数/字段生成说明。

## 6. 死代码判定

删除前必须确认**零引用**（含 `.vue` 文件、`.mjs` 脚本与动态字符串引用）：

```bash
# 在 .ts/.tsx/.vue/.js/.mjs 中搜索符号名
grep -rn "符号名" --include=*.{ts,tsx,vue,js,mjs} .
```

- 只被自身定义命中的导出，才可判定为死代码。
- 验证注释整理是否"只动注释"：对比改动前后 `ts.transpileModule(..., { removeComments: true })` 的输出是否一致；不一致说明动了代码。
- 旧 `.vue` 文件（`apps/admin/src/layout` 等）仍然生效，扫描时不要漏掉它们，否则会误删被引用的 hook。

## 7. 已知遗留

| 项                                                                    | 状态   | 处理建议                                             |
| --------------------------------------------------------------------- | ------ | ---------------------------------------------------- |
| `packages/request` 的 `defaultResponseInterceptor` 残留 `console.log` | 待清理 | 该文件属于业务失败判定点，改动需评审后统一处理       |
| 旧 `.vue` 页面                                                        | 长期   | 逐步迁移到 TSX，迁移一个补一组测试                   |
| 测试未覆盖渲染与拖拽                                                  | 长期   | 需要浏览器级冒烟（CDP/Playwright），暂不在单测范围内 |

## 8. 提交前自检清单

- [ ] `pnpm typecheck` + `pnpm typecheck:tests` 通过
- [ ] `pnpm test` 通过，新增逻辑有用例
- [ ] 改动文件 `prettier --check` 通过
- [ ] 涉及构建/分块的改动已 `preview` 验证
- [ ] 注释只留"为什么"，没有新增复述性注释
- [ ] 没有提交调试日志、临时开关、被注释掉的代码
