import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

/** mock 数据目录（相对 mock-server 运行目录），可被环境变量覆盖 */
const DATA_DIR = process.env.MOCK_DATA_DIR || path.resolve(process.cwd(), '.data');

/** 仅在播种进行中缓存，完成后释放；每次读都查 marker，天然自愈 */
let seeding: Promise<void> | null = null;

/** 生成带前缀的唯一 ID（与 @free-code/utils createId 同风格） */
export function genId(prefix = 'id'): string {
  return (
    prefix +
    '_' +
    Number(Math.random().toString().substring(2, 12) + Date.now())
      .toString(36)
      .slice(0, 10)
  );
}

/** 补零到两位 */
const pad = (value: number) => String(value).padStart(2, '0');

/** 格式化为 'YYYY-MM-DD'（日期键，可排序） */
export function dateOf(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** 格式化为 'YYYY-MM-DD HH:mm:ss'（可排序） */
export function now(): string {
  const date = new Date();
  return `${dateOf(date)} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

async function file(table: string) {
  return path.join(DATA_DIR, `${table}.json`);
}

/** 读取表（JSON 数组）；不存在返回空数组。首读（或 .data 被外部删除后）触发幂等播种 */
export async function readTable<T>(table: string): Promise<T[]> {
  await seed();
  try {
    const raw = await readFile(await file(table), 'utf8');
    return JSON.parse(raw) as T[];
  } catch {
    return [];
  }
}

/** 覆盖写入表 */
export async function writeTable<T>(table: string, rows: T[]): Promise<void> {
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(await file(table), JSON.stringify(rows), 'utf8');
}

/** 读取单对象（settings 等）；不存在返回 fallback */
export async function readObject<T>(table: string, fallback: T): Promise<T> {
  await seed();
  try {
    const raw = await readFile(await file(table), 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/** 写入单对象 */
export async function writeObject<T>(table: string, value: T): Promise<void> {
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(await file(table), JSON.stringify(value), 'utf8');
}

/** 幂等播种（已存在 marker 则跳过；marker 缺失则重新播种）。每次读都调用，天然自愈 */
export async function seed(): Promise<void> {
  if (seeding) return seeding;
  const marker = await file('seeded');
  try {
    await readFile(marker, 'utf8'); // 已播种
    return;
  } catch {
    // 需要播种
  }
  seeding = (async () => {
    try {
      const { seedData } = await import('./seed-data');
      await seedData();
      await mkdir(DATA_DIR, { recursive: true });
      await writeFile(marker, '1', 'utf8');
    } finally {
      seeding = null; // 完成后释放，允许下次因 marker 缺失重新播种
    }
  })();
  return seeding;
}
