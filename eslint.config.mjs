import js from '@eslint/js';
import tseslint from '@typescript-eslint/eslint-plugin';
import tsParser from '@typescript-eslint/parser';
import vue from 'eslint-plugin-vue';
import vueParser from 'vue-eslint-parser';
import prettierPlugin from 'eslint-plugin-prettier';
import prettierConfig from 'eslint-config-prettier';
import globals from 'globals';

export default [
  {
    ignores: [
      '**/dist/**',
      '**/node_modules/**',
      '**/*.d.ts',
      '**/*.tsbuildinfo',
      '**/coverage/**',
      // iconfont 由阿里图标库生成，不参与改写
      'apps/admin/src/assets/iconfont/**',
    ],
  },
  js.configs.recommended,
  // Vue 规则只作用于 .vue：业务组件用 TSX，vue/* 规则对 TSX 的判定（如 one-component-per-file）是噪声
  ...vue.configs['flat/recommended'].map((config) => ({ ...config, files: ['**/*.vue'] })),
  ...tseslint.configs['flat/recommended'],
  {
    files: ['**/*.{js,mjs,cjs,jsx,ts,tsx,vue}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: { ...globals.browser, ...globals.node },
      parserOptions: { ecmaVersion: 'latest', sourceType: 'module', ecmaFeatures: { jsx: true } },
    },
    plugins: { vue, '@typescript-eslint': tseslint, prettier: prettierPlugin },
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-this-alias': ['error', { allowedNames: ['that'] }],
      '@typescript-eslint/ban-ts-comment': 'error',
      '@typescript-eslint/no-non-null-assertion': 'off',
      '@typescript-eslint/no-unused-vars': 'off',
      // 允许 `cond && fn()` / `cond ? a() : b()` 这类短语句写法（存量代码大量使用）
      '@typescript-eslint/no-unused-expressions': [
        'error',
        { allowShortCircuit: true, allowTernary: true, allowTaggedTemplates: true },
      ],
      // 各 api 模块用 `export namespace XxxApi` 组织请求与类型，是既定风格
      '@typescript-eslint/no-namespace': 'off',
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      'no-debugger': 'warn',
      'prettier/prettier': 'error',
    },
  },
  {
    // .vue 的 <script lang="ts"> 交给 TS parser，vue-eslint-parser 负责模板与 SFC 结构
    files: ['**/*.vue'],
    languageOptions: {
      parser: vueParser,
      parserOptions: { parser: tsParser, extraFileExtensions: ['.vue'], ecmaFeatures: { jsx: true } },
    },
    rules: {
      'vue/multi-word-component-names': 'off',
      'vue/require-default-prop': 'off',
      // 存量 .vue 外壳沿用 pure-admin 的 camelCase 属性 / 事件名，重命名会动到模板行为
      'vue/attribute-hyphenation': 'off',
      'vue/v-on-event-hyphenation': 'off',
      'vue/no-template-shadow': 'off',
      // TS 由 vue-tsc 负责未定义检查，no-undef 在 <script setup lang="ts"> 里只会误报类型
      'no-undef': 'off',
    },
  },
  {
    // 构建 / 清理脚本是 CLI，输出日志是它的职责
    files: ['scripts/**/*.{js,mjs,cjs}'],
    rules: { 'no-console': 'off' },
  },
  prettierConfig,
];
