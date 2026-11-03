import { rendererRequestClient } from '../request';

export async function trackVisitApi(): Promise<void> {
  await rendererRequestClient.post('/dashboard/visit');
}
