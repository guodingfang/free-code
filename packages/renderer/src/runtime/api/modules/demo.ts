import type { PageSchema } from '@free-code/types';
import { rendererRequestClient } from '../request';

export async function getDemoPageApi(): Promise<PageSchema | null> {
  return rendererRequestClient.get<PageSchema | null>('/demo');
}
