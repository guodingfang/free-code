import type { LogItem } from '@free-code/types';
import { genId, now, readTable, writeTable } from './db';

const MAX_LOGS = 500;

/** 写审计日志（内部调用，不抛错） */
export async function writeLog(data: Omit<LogItem, 'id' | 'createdAt'>): Promise<void> {
  try {
    const logs = await readTable<LogItem>('logs');
    logs.unshift({ ...data, id: genId('log'), createdAt: now() });
    if (logs.length > MAX_LOGS) logs.length = MAX_LOGS;
    await writeTable('logs', logs);
  } catch {
    // mock 场景忽略日志写入失败
  }
}
