import type {
  ApiResponse,
  AuthUserResult,
  ExchangeResult,
  LoginResult,
  TicketResult,
  TicketTarget,
} from '@free-code/types';
import { requestClient } from '@/api/request';

export function loginApi(username: string, password: string): Promise<ApiResponse<LoginResult>> {
  return requestClient.post<ApiResponse<LoginResult>>(
    '/auth/login',
    { username, password },
    { responseReturn: 'body' },
  );
}

export function currentUserApi(): Promise<ApiResponse<AuthUserResult>> {
  return requestClient.get<ApiResponse<AuthUserResult>>('/auth/user', { responseReturn: 'body' });
}

export async function requestTicketApi(target: TicketTarget): Promise<TicketResult | null> {
  return requestClient.post<TicketResult>('/auth/ticket', { target });
}

export function exchangeTicketApi(ticket: string): Promise<ExchangeResult | null> {
  return requestClient.post<ExchangeResult | null>('/auth/exchange', { ticket }, { timeout: 5000 });
}

export function logoutApi(payload: { token?: string; refreshToken?: string }): Promise<unknown> {
  const { token, refreshToken } = payload;
  return requestClient.post(
    '/auth/logout',
    { refreshToken },
    token ? { headers: { authorization: `Bearer ${token}` } } : undefined,
  );
}
