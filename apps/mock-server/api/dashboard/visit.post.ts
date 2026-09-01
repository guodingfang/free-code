import { defineEventHandler } from 'h3';
import type { ApiResponse } from '@free-code/types';
import { readTable, writeTable } from '../../utils/db';
import { ok } from '../../utils/response';

/** POST /api/dashboard/visit 记录一次访问（renderer 预览时调用） */
export default defineEventHandler(async (event): Promise<ApiResponse<null>> => {
  const visits = await readTable<{ date: string; visits: number }>('visits');
  const d = new Date();
  const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const today = visits.find((v) => v.date === date);
  if (today) today.visits += 1;
  else visits.push({ date, visits: 1 });
  await writeTable('visits', visits);
  return ok<null>(null);
});
