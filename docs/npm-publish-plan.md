# @free-code/components npm 发布技术方案

## 目标

将 `packages/components` 作为独立的 npm 包 `@free-code/components` 发布到 npm registry，使外部项目可以通过 `npm install` 直接使用低代码组件库。

## 发布范围

`@free-code/components` 依赖三个内部包，需要一起发布：

| 包                      | 说明                                                       | 是否发布      |
| ----------------------- | ---------------------------------------------------------- | ------------- |
| `@free-code/types`      | 所有 TS 类型定义                                           | ✅            |
| `@free-code/utils`      | 工具函数 (createId, parseStyle, color, axios, cs 样式系统) | ✅            |
| `@free-code/store`      | Pinia store 定义 (pageStore, editorStore)                  | ✅            |
| `@free-code/ui`         | 内部共享 UI 组件 (Button/Tabs/CodeEditor/Themes)           | ❌ 不发布     |
| `@free-code/components` | 低代码组件库产品                                           | ✅ **目标包** |

发布顺序：`types` → `utils` → `store` → `components`

## 一、构建配置

### 1.1 @free-code/types — 纯类型包

**构建方式**: `tsc --declaration --emitDeclarationOnly`

`packages/types/tsconfig.json`:

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "outDir": "./dist",
    "declaration": true,
    "emitDeclarationOnly": true
  },
  "include": ["src/**/*.ts"]
}
```

不需要 Vite，因为没有运行时代码。产物只有 `.d.ts` 类型声明文件。

---

### 1.2 @free-code/utils — 工具函数包

**构建方式**: `tsc --declaration --emitDeclarationOnly`

`packages/utils/tsconfig.json`:

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "outDir": "./dist",
    "declaration": true,
    "emitDeclarationOnly": true
  },
  "include": ["src/**/*.ts"]
}
```

这里有个特殊情况：utils 包内含纯 JS/TS 代码（无 Vue 组件），发布时可以选择**发布源码**而非编译产物。做法是在 `package.json` 中直接指向源码：

```json
{
  "main": "./src/index.ts",
  "types": "./src/index.ts",
  "files": ["src"]
}
```

但为了兼容性，推荐同时生成 `.d.ts` 到 `dist/`：

```json
{
  "main": "./src/index.ts",
  "types": "./dist/index.d.ts",
  "files": ["src", "dist"]
}
```

**外部依赖处理**：`lodash`、`axios`、`style-to-object` 保留为 `dependencies`，消费者 `npm install` 时自动安装。

---

### 1.3 @free-code/store — Pinia Store 包

**构建方式**: 同 utils，纯 TS 无 Vue 组件，`tsc --declaration --emitDeclarationOnly`

`packages/store/package.json`:

```json
{
  "dependencies": {
    "@free-code/types": "workspace:*",
    "@free-code/utils": "workspace:*",
    "lodash-es": "^4.17.21"
  },
  "peerDependencies": {
    "pinia": "^2.2.0",
    "vue": "^3.4.0"
  }
}
```

`pinia` 和 `vue` 作为 `peerDependencies`，由消费者的项目提供。

---

### 1.4 @free-code/components — 组件库（核心）

**构建方式**: Vite library mode，需要打包 Vue JSX/TSX 组件。

创建 `packages/components/vite.config.ts`:

```ts
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import vueJsx from '@vitejs/plugin-vue-jsx';
import path from 'path';

export default defineConfig({
  plugins: [vue(), vueJsx({})],
  build: {
    lib: {
      entry: path.resolve(__dirname, 'src/index.ts'),
      name: 'FreeCodeComponents',
      formats: ['es', 'cjs'],
      fileName: (format) => `index.${format === 'es' ? 'mjs' : 'js'}`,
    },
    rollupOptions: {
      // 外部化：不打包进 dist，由消费者的构建工具自行处理
      external: [
        'vue',
        'vue-router',
        'pinia',
        'element-plus',
        '@element-plus/icons-vue',
        '@emotion/css',
        'lodash-es',
        // 内部依赖也外部化（因为它们是独立的 npm 包）
        '@free-code/types',
        '@free-code/utils',
        '@free-code/store',
      ],
      output: {
        globals: {
          vue: 'Vue',
          'element-plus': 'ElementPlus',
        },
      },
    },
    // 库模式下不需要 CSS 提取
    cssCodeSplit: false,
  },
});
```

**为什么 externalize 这些依赖？**

| 依赖                           | 原因                    |
| ------------------------------ | ----------------------- |
| `vue`                          | 消费者的项目已有        |
| `element-plus`                 | 消费者的项目已有        |
| `@emotion/css`                 | peerDependency          |
| `lodash`                       | 共享依赖，避免重复打包  |
| `@free-code/types/utils/store` | 独立的 npm 包，按需安装 |

**产物结构**：

```
packages/components/dist/
├── index.mjs    # ESM 格式
├── index.js     # CJS 格式
└── index.d.ts   # 类型声明（由 tsc 单独生成）
```

---

## 二、package.json 完整配置

### `packages/components/package.json`

```json
{
  "name": "@free-code/components",
  "version": "1.0.0",
  "description": "低代码页面搭建组件库",
  "private": false,
  "main": "./dist/index.js",
  "module": "./dist/index.mjs",
  "types": "./dist/index.d.ts",
  "exports": {
    ".": {
      "import": "./dist/index.mjs",
      "require": "./dist/index.js",
      "types": "./dist/index.d.ts"
    }
  },
  "files": ["dist"],
  "scripts": {
    "build": "vite build && tsc --declaration --emitDeclarationOnly --outDir dist",
    "typecheck": "vue-tsc --noEmit",
    "prepublishOnly": "pnpm run build"
  },
  "dependencies": {
    "@free-code/types": "workspace:*",
    "@free-code/utils": "workspace:*",
    "@free-code/store": "workspace:*",
    "lodash-es": "^4.17.21"
  },
  "peerDependencies": {
    "@emotion/css": "^11.0.0",
    "element-plus": "^2.8.0",
    "vue": "^3.4.0"
  },
  "publishConfig": {
    "access": "public",
    "registry": "https://registry.npmjs.org/"
  },
  "keywords": ["low-code", "vue", "components", "page-builder"],
  "license": "MIT"
}
```

关键点：

- `workspace:*` — pnpm 在发布时自动替换为当前包的实际版本号
- `prepublishOnly` — 每次发布前自动构建，确保 `dist/` 是最新的
- `peerDependencies` — 要求消费者的项目已安装 `vue`、`element-plus`、`@emotion/css`

---

## 三、GIT 标签

npm上的包的版本号，跟随分支名称

```bash
# 审查代码
git status

# 提交代码
git commit -m "feat: 打包components发布到npm"

# 打版本标签
git tag v1.0.0

# 推送代码和标签
git push origin master --tags
```

---

## 四、发布流程

### 首次发布

```bash
# 1. 确保所有包构建通过
pnpm run build

# 2. 按依赖顺序逐个发布
cd packages/types      && pnpm publish --access public
cd packages/utils      && pnpm publish --access public
cd packages/store      && pnpm publish --access public
cd packages/components && pnpm publish --access public
```

首次发布必须加 `--access public`，因为 `@free-code/*` 是 scoped package，默认 restricted。

### 后续更新

```bash
# 1. 升级版本号
cd packages/components
pnpm version patch   # 1.0.0 → 1.0.1

# 2. 构建
pnpm run build

# 3. 发布
pnpm publish
```

如果依赖包也有改动：

```bash
# 先升级并发布依赖
cd packages/types   && pnpm version patch && pnpm publish
cd packages/utils   && pnpm version patch && pnpm publish
cd packages/store   && pnpm version patch && pnpm publish

# 再升级并发布主包
cd packages/components
pnpm version patch
pnpm publish
```

### 本地验证

```bash
# 在发布前，模拟安装包
cd packages/components
pnpm pack
# 生成 free-code-components-1.0.0.tgz

# 在其他项目中测试
cd /path/to/test-project
npm install /path/to/free-code-components-1.0.0.tgz
```

---

## 五、消费者使用方式

### 安装

```bash
npm install @free-code/components
```

这条命令会自动安装 `@free-code/components` 及其依赖链：

```
@free-code/components
├── @free-code/types
├── @free-code/utils
│   ├── lodash
│   ├── axios
│   └── style-to-object
└── @free-code/store
    └── lodash
```

### 使用示例

#### 1. 渲染一个完整页面

```ts
import { createApp } from 'vue';
import { createPinia } from 'pinia';
import { Page } from '@free-code/components';
import { usePageStore } from '@free-code/store';

const app = createApp({
  setup() {
    const pageStore = usePageStore();
    pageStore.setPageData({
      pageId: '1',
      pageName: '测试页',
      elements: [
        { id: 'Flex_001', type: 'Flex', name: 'Flex容器', elements: [] },
        { id: 'Input_001', type: 'Input', name: '输入框', elements: [] },
      ],
      elementsMap: {
        Flex_001: {
          id: 'Flex_001', type: 'Flex', name: 'Flex容器',
          config: { props: { gap: 20 }, style: { padding: '20px' }, events: [], api: {}, source: '' },
          events: [], methods: [], api: {}, elements: [],
        },
        Input_001: {
          id: 'Input_001', type: 'Input', name: '输入框',
          config: { props: { formItem: { label: '姓名' } }, style: {}, events: [], api: {}, source: '' },
          events: [], methods: [], api: {}, elements: [],
        },
      },
    });
    return () => <Page />;
  },
});

app.use(createPinia());
app.mount('#app');
```

#### 2. 直接使用单个组件

```ts
import { Flex, Input, Form } from '@free-code/components';

// Flex 容器
<Flex
  id="flex1"
  type="Flex"
  name="Flex容器"
  config={{ props: { gap: 20, justify: 'center' }, style: { padding: '20px' } }}
/>

// 表单
<Form
  id="form1"
  type="Form"
  name="Form容器"
  config={{ props: { layout: 'horizontal' }, style: {} }}
/>
```

#### 3. 使用类型定义

```ts
import type { ComponentType, ComItemType, SchemaType, ConfigType } from '@free-code/types';

const myComponent: ComponentType = {
  id: 'xxx',
  type: 'Flex',
  name: '容器',
  config: { props: {}, style: {}, events: [], api: {}, source: '' },
  events: [],
  methods: [],
  api: {},
  elements: [],
};
```

---

## 六、CI/CD 自动化（可选）

```yaml
# .github/workflows/publish.yml
name: Publish to npm

on:
  push:
    tags:
      - 'v*'

jobs:
  publish:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v2
        with:
          version: 10
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          registry-url: 'https://registry.npmjs.org'
      - run: pnpm install
      - run: pnpm run build
      - run: |
          cd packages/types      && pnpm publish --access public --no-git-checks
          cd packages/utils      && pnpm publish --access public --no-git-checks
          cd packages/store      && pnpm publish --access public --no-git-checks
          cd packages/components && pnpm publish --access public --no-git-checks
        env:
          NODE_AUTH_TOKEN: ${{ secrets.NPM_TOKEN }}
```
