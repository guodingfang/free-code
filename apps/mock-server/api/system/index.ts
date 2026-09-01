import { defineEventHandler, readBody } from 'h3';
import type { ApiResponse, SystemSettings } from '@free-code/types';
import { readObject, writeObject } from '../../utils/db';
import { ok } from '../../utils/response';
import { writeLog } from '../../utils/log';

export default defineEventHandler(async (event): Promise<ApiResponse<unknown>> => {
  const method = event.method;

  // GET /api/system 系统设置
  if (method === 'GET') {
    return ok<SystemSettings>(await readObject<SystemSettings>('settings', { siteName: '', enableRegister: false, enableReview: false }));
  }

  // PUT /api/system 保存设置
  if (method === 'PUT') {
    const body = (await readBody(event)) as Partial<SystemSettings>;
    const settings = { ...(await readObject<SystemSettings>('settings', { siteName: '', enableRegister: false, enableReview: false })), ...body };
    await writeObject('settings', settings);
    await writeLog({ operator: 'system', action: 'UPDATE_SETTINGS', actionLabel: '更新系统设置', targetType: 'system', targetId: 'settings', detail: body.siteName || '' });
    return ok<SystemSettings>(settings);
  }

  return { code: 1, data: null, message: '不支持的请求方法' } as ApiResponse<null>;
});
