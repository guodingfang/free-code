#!/usr/bin/env node
/**
 * 首屏静态闭包分析（只读 dist，不参与构建）。
 *
 * 用法：
 *   node scripts/analyze-first-load.mjs editor
 *   node scripts/analyze-first-load.mjs editor --route editor-
 *   node scripts/analyze-first-load.mjs renderer --route demo- --budget-js 700 --budget-css 160
 *
 * 统计口径：index.html 的 modulepreload/入口 + 指定路由 chunk 出发，递归静态 import（from "./x"），
 * 不把动态 import() 计入首屏；CSS 只统计 index.html 直接引用的样式表。
 */

import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const app = args[0];
if (!app) {
  console.error(
    'usage: node scripts/analyze-first-load.mjs <app> [--route <chunk-substring>] [--budget-js KB] [--budget-css KB]',
  );
  process.exit(2);
}

function readFlag(name) {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
}

const routeArg = readFlag('--route');
const distArg = readFlag('--dist');
const budgetJs = Number(readFlag('--budget-js') || 0);
const budgetCss = Number(readFlag('--budget-css') || 0);

const distDir = path.resolve(distArg || `apps/${app}/dist`);
if (!fs.existsSync(distDir)) {
  console.error(`dist not found: ${distDir} (run the app build first)`);
  process.exit(2);
}

const html = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
const references = [
  ...html.matchAll(/<script[^>]+src="([^"]+\.js)"/g),
  ...html.matchAll(/<link[^>]+href="([^"]+\.js)"/g),
].map((match) => match[1]);
const cssFiles = [...html.matchAll(/<link[^>]+href="([^"]+\.css)"/g)].map((match) => match[1]);

const files = new Set();
const jsBytes = { value: 0 };

function visit(file) {
  if (!file || files.has(file) || !fs.existsSync(file)) return;
  files.add(file);
  jsBytes.value += fs.statSync(file).size;
  const source = fs.readFileSync(file, 'utf8');
  for (const match of source.matchAll(/from\s*"(\.\/[^"]+)"/g)) {
    visit(path.join(path.dirname(file), match[1]));
  }
}

for (const reference of references) visit(path.join(distDir, reference.replace(/^\//, '')));

if (routeArg) {
  const jsDir = path.join(distDir, 'static/js');
  const routeFile = fs.existsSync(jsDir)
    ? fs.readdirSync(jsDir).find((name) => name.includes(routeArg) && name.endsWith('.js'))
    : undefined;
  if (!routeFile) {
    console.error(`route chunk not found for substring: ${routeArg}`);
    process.exit(2);
  }
  visit(path.join(jsDir, routeFile));
}

const sorted = [...files]
  .map((file) => ({ file: path.relative(distDir, file), size: fs.statSync(file).size }))
  .sort((a, b) => b.size - a.size);

const cssBytes = cssFiles.reduce((sum, file) => {
  const full = path.join(distDir, file.replace(/^\//, ''));
  return sum + (fs.existsSync(full) ? fs.statSync(full).size : 0);
}, 0);

console.log(`app: ${app}`);
console.log(`files: ${files.size}  js: ${Math.round(jsBytes.value / 1024)}KB  css: ${Math.round(cssBytes / 1024)}KB`);
console.log('top chunks:');
for (const entry of sorted.slice(0, 15)) {
  console.log(`  ${String(Math.round(entry.size / 1024)).padStart(4)}KB  ${entry.file}`);
}

const suspicious = [
  'monaco',
  'echarts',
  'vxe-table',
  'vxe-pc-ui',
  'tablepro',
  'chartpro',
  'shiki',
  'mermaid',
  'contracteditor',
  'interceptoronion',
];
const hits = new Set();
for (const entry of files) {
  const name = path.basename(entry).toLowerCase();
  for (const token of suspicious) if (name.includes(token)) hits.add(token);
}
if (hits.size) {
  console.log(`forbidden chunks in first load: ${[...hits].join(', ')}`);
} else {
  console.log('forbidden chunks in first load: none');
}

const jsKb = jsBytes.value / 1024;
const cssKb = cssBytes / 1024;
let failed = false;
if (budgetJs && jsKb > budgetJs) {
  console.error(`JS budget exceeded: ${Math.round(jsKb)}KB > ${budgetJs}KB`);
  failed = true;
}
if (budgetCss && cssKb > budgetCss) {
  console.error(`CSS budget exceeded: ${Math.round(cssKb)}KB > ${budgetCss}KB`);
  failed = true;
}
process.exit(failed ? 1 : 0);
