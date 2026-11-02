import { copyFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const source = resolve(scriptDirectory, '../micro/index.html');
const target = resolve(scriptDirectory, '../dist/index.html');

await mkdir(dirname(target), { recursive: true });
await copyFile(source, target);
console.log('[micro] 入口 HTML 已复制到 dist/index.html');
