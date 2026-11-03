import {
  ACCESS_TOKEN_KEY,
  configureAccessTokenProvider,
  configureAuthRefreshEnabled,
  configurePageApiBaseURL,
  configurePlatformBaseURL,
} from '@free-code/utils';
import { qiankunWindow } from 'vite-plugin-qiankun/dist/helper';
import type { MicroProps } from '@/types';

function resolveRoutePrefix(): string {
  const { pathname } = window.location;
  const withoutPageId = pathname.replace(/\/\d+\/?$/, '');
  if (withoutPageId === pathname) return '';
  return withoutPageId.replace(/\/+$/, '');
}

function resolveMicroBase(): string {
  const injected = qiankunWindow.__INJECTED_PUBLIC_PATH_BY_QIANKUN__ as string | undefined;
  if (injected) return injected;
  if (qiankunWindow.__POWERED_BY_QIANKUN__) return new URL('/', import.meta.url).href;
  return `${window.location.origin}${resolveRoutePrefix()}/`;
}

function readLocalAccessToken(): string {
  try {
    return window.localStorage.getItem(ACCESS_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function resolveMicroProps(props: MicroProps): MicroProps {
  const next: MicroProps = { ...props };
  if (!next.routerBase) next.routerBase = resolveRoutePrefix() || '/';
  if (!next.apiBaseURL) next.apiBaseURL = new URL('/api', resolveMicroBase()).href;
  if (!next.accessToken && !next.accessTokenProvider) next.accessTokenProvider = readLocalAccessToken;
  return next;
}

export function configureRuntime(props: MicroProps): void {
  configurePageApiBaseURL(props.apiBaseURL);
  configurePlatformBaseURL(props.apiBaseURL);
  const provider = props.accessTokenProvider;
  const token = props.accessToken;
  configureAccessTokenProvider(() => provider?.() || token || '');
  configureAuthRefreshEnabled(false);
}
