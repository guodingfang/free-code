import { createPlatformRequestClient } from '@free-code/utils';

export const rendererRequestClient = createPlatformRequestClient({ responseReturn: 'data' });

export const publicRendererRequestClient = createPlatformRequestClient({
  responseReturn: 'data',
  anonymous: true,
  notifyError: () => undefined,
});

export const authorizedPublicRendererRequestClient = createPlatformRequestClient({
  responseReturn: 'data',
  tokenOnly: true,
  notifyError: () => undefined,
});
