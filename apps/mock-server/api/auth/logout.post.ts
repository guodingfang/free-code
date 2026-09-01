import { defineEventHandler } from 'h3';
import type { ApiResponse } from '@free-code/types';
import { ok } from '../../utils/response';

export default defineEventHandler(async (): Promise<ApiResponse<null>> => {
  return ok(null);
});
